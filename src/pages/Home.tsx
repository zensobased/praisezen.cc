import { useState, useEffect, useCallback, useMemo } from 'react';
import styled from 'styled-components';
import { IoChevronForward } from 'react-icons/io5';
import {
  fetchTopAiringAnime,
  fetchUpcomingSeasons,
  fetchRecentEpisodes,
  type Anime,
} from '../index';
import { HomeCarousel } from '../components/Home/HomeCarousel';
import { SkeletonSlide, SkeletonCard } from '../components/Skeletons/Skeletons';
import { HomeTabs, type LatestFilter } from '../components/Home/HomeTabs';
import { LatestEpisodesGrid } from '../components/Home/LatestEpisodesGrid';
import { SidePanel } from '../components/Home/SidePanels';
import { getUpcomingSeason } from '../lib/upcomingSeason';
import { useSeo } from '../utils/seo';
import { filterAdult, useNsfw } from '../hooks/useNsfw';
import {
  ensureTrackCounts,
  getTrackCounts,
  subscribeToTrackCounts,
} from '../lib/audioTracks';

// Miruro-style home: full-bleed hero, Latest Episodes (All / Sub / Dub),
// Top Airing and Upcoming rails.

const SimpleLayout = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--section-gap);
  width: 100%;
  margin: 0 auto;

  @media (max-width: 500px) {
    gap: 2rem;
  }
`;

const VisuallyHidden = styled.h1`
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
`;

const TabsRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
`;

const TabsHeader = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem 1.5rem;
  align-items: center;
  justify-content: space-between;

  @media (max-width: 720px) {
    align-items: flex-start;
  }
`;

const SectionHeading = styled.h2`
  display: inline-flex;
  gap: 0.35rem;
  align-items: center;
  margin: 0;
  font-size: clamp(1.2rem, 1.8vw, 1.4rem);
  font-weight: 700;
  letter-spacing: -0.03em;
  color: var(--global-text);

  svg {
    margin-top: 0.12em;
    font-size: 1.05rem;
    color: var(--global-text-muted);
  }
`;

const GridSection = styled.section`
  padding: 0;
`;

const LatestSkeletonGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 1.25rem 0.85rem;
  width: 100%;

  @media (max-width: 1400px) {
    grid-template-columns: repeat(5, minmax(0, 1fr));
  }
  @media (max-width: 1100px) {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  @media (max-width: 760px) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 1rem 0.6rem;
  }
`;

const EmptyLatest = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  align-items: center;
  justify-content: center;
  min-height: 12rem;
  padding: 1.5rem;
  text-align: center;
  background: var(--surface-1);
  border: 1px solid var(--line-soft);
  border-radius: 1rem;

  h3 {
    margin: 0;
    color: var(--global-text);
    font-size: 1rem;
  }
  p {
    margin: 0;
    color: var(--global-text-muted);
    font-size: 0.85rem;
  }
`;

function deferNonCritical(work: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const ric = (
    window as unknown as {
      requestIdleCallback?: (
        cb: () => void,
        opts?: { timeout: number },
      ) => number;
    }
  ).requestIdleCallback;
  if (ric) {
    const id = ric(work, { timeout: 2500 });
    return () => {
      try {
        (
          window as unknown as {
            clearIdleCallback?: (id: number) => void;
          }
        ).clearIdleCallback?.(id);
      } catch {
        // scheduler unavailable — nothing to cancel
      }
    };
  }
  const id = window.setTimeout(work, 600);
  return () => window.clearTimeout(id);
}

const Home = () => {
  const perPage = window.innerWidth > 1200 ? 18 : 12;

  const upcomingSeason = useMemo(() => {
    const next = getUpcomingSeason();
    return { season: next.season, year: String(next.year) };
  }, []);
  const upcomingPath =
    `/search?season=${upcomingSeason.season}` +
    `&startDate_like=${upcomingSeason.year}%25` +
    `&status=NOT_YET_RELEASED&sort=START_DATE`;

  const { nsfwEnabled } = useNsfw();

  const [latestFilter, setLatestFilter] = useState<LatestFilter>('all');
  const [page, setPage] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [tabAnime, setTabAnime] = useState<Anime[]>([]);
  const [tabLoading, setTabLoading] = useState(true);
  const [tabError, setTabError] = useState(false);
  const [tracksChecked, setTracksChecked] = useState(false);
  const [trackTick, setTrackTick] = useState(0);

  const [topAiring, setTopAiring] = useState<Anime[]>([]);
  const [topAiringLoading, setTopAiringLoading] = useState(true);
  const [topAiringError, setTopAiringError] = useState(false);
  const [upcoming, setUpcoming] = useState<Anime[]>([]);
  const [upcomingLoading, setUpcomingLoading] = useState(true);
  const [upcomingError, setUpcomingError] = useState(false);

  useEffect(() => subscribeToTrackCounts(() => setTrackTick((n) => n + 1)), []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await fetchTopAiringAnime(1, 12);
        if (!cancelled) setTopAiring(data.results);
      } catch {
        if (!cancelled) setTopAiringError(true);
      } finally {
        if (!cancelled) setTopAiringLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const cancelDeferred = deferNonCritical(() => {
      (async () => {
        try {
          const data = await fetchUpcomingSeasons(1, 12);
          if (!cancelled) setUpcoming(data.results);
        } catch {
          if (!cancelled) setUpcomingError(true);
        } finally {
          if (!cancelled) setUpcomingLoading(false);
        }
      })();
    });
    return () => {
      cancelled = true;
      cancelDeferred();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setTabLoading(true);
    setTabError(false);
    (async () => {
      try {
        const data = await fetchRecentEpisodes(page, perPage);
        if (cancelled) return;
        setTabAnime(data.results);
        setHasNextPage(data.hasNextPage);
      } catch {
        if (!cancelled) {
          setTabAnime([]);
          setTabError(true);
        }
      } finally {
        if (!cancelled) setTabLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [page, perPage]);

  useEffect(() => {
    if (latestFilter === 'all' || tabAnime.length === 0) {
      setTracksChecked(true);
      return;
    }
    let cancelled = false;
    setTracksChecked(false);
    Promise.all(
      tabAnime.map((anime) =>
        ensureTrackCounts(String(anime.id)).catch(() => null),
      ),
    ).finally(() => {
      if (!cancelled) setTracksChecked(true);
    });
    return () => {
      cancelled = true;
    };
  }, [latestFilter, tabAnime]);

  useSeo({
    title: 'Zen — Free Anime Streaming | Watch Sub & Dub Online',
    description:
      'Watch anime online for free on Zen. Stream the latest anime episodes in HD with subtitles and dubs. Browse top airing, most popular, and trending anime series and movies.',
    canonicalPath: '/',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: 'Zen — Free Anime Streaming | Watch Sub & Dub Online',
      url: 'https://praisezen.cc/',
      inLanguage: 'en-US',
      isPartOf: {
        '@type': 'WebSite',
        name: 'Zen',
        url: 'https://praisezen.cc',
      },
    },
  });

  useEffect(() => {
    if (topAiringError)
      console.error('Failed to load top airing anime', 'Please try again later.');
  }, [topAiringError]);
  useEffect(() => {
    if (upcomingError)
      console.error('Failed to load upcoming anime', 'Please try again later.');
  }, [upcomingError]);
  useEffect(() => {
    if (tabError)
      console.error('Failed to load anime list', 'Please try again later.');
  }, [tabError]);

  const handleTabChange = useCallback((tab: LatestFilter) => {
    setLatestFilter(tab);
    setPage(1);
  }, []);

  const heroList = useMemo(
    () => filterAdult(topAiring, nsfwEnabled),
    [topAiring, nsfwEnabled],
  );
  const upcomingList = useMemo(
    () => filterAdult(upcoming, nsfwEnabled),
    [upcoming, nsfwEnabled],
  );
  const tabList = useMemo(() => {
    const base = filterAdult(tabAnime, nsfwEnabled);
    if (latestFilter === 'all') return base;
    return base.filter(
      (anime) =>
        (getTrackCounts(String(anime.id))?.[latestFilter] ?? 0) > 0,
    );
    // trackTick re-runs the filter as the cached track counts arrive.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabAnime, nsfwEnabled, latestFilter, trackTick]);

  const latestLoading =
    tabLoading ||
    (latestFilter !== 'all' && !tracksChecked && tabAnime.length > 0);

  return (
    <>
      <VisuallyHidden>Zen - Watch Anime Online Free</VisuallyHidden>
      <SimpleLayout className='animFadeIn'>
        {topAiringLoading ? (
          <SkeletonSlide />
        ) : (
          <HomeCarousel data={heroList} loading={topAiringLoading} />
        )}

        <TabsRoot>
          <TabsHeader>
            <SectionHeading>
              Latest Episodes
              <IoChevronForward aria-hidden='true' />
            </SectionHeading>
            <HomeTabs
              activeTab={latestFilter}
              onTabChange={handleTabChange}
              page={page}
              onPageChange={setPage}
              hasNextPage={hasNextPage}
            />
          </TabsHeader>
          <GridSection>
            {latestLoading ? (
              <LatestSkeletonGrid>
                {Array.from({ length: perPage }, (_, index) => (
                  <SkeletonCard key={index} />
                ))}
              </LatestSkeletonGrid>
            ) : tabList.length > 0 ? (
              <LatestEpisodesGrid animeData={tabList} />
            ) : (
              <EmptyLatest>
                <h3>
                  {latestFilter === 'dub'
                    ? 'No dubbed episodes on this page'
                    : latestFilter === 'sub'
                      ? 'No subtitled episodes on this page'
                      : 'No episodes found'}
                </h3>
                <p>
                  {latestFilter !== 'all'
                    ? 'Try the All tab or move to another page.'
                    : 'Please try again in a moment.'}
                </p>
              </EmptyLatest>
            )}
          </GridSection>
        </TabsRoot>

        <SidePanel
          title='Top Airing'
          animeData={heroList}
          loading={topAiringLoading}
          ranked
          listPath='/search?status=RELEASING&sort=POPULARITY_DESC'
        />

        <SidePanel
          title='Upcoming'
          animeData={upcomingList}
          loading={upcomingLoading}
          listPath={upcomingPath}
        />
      </SimpleLayout>
    </>
  );
};

export default Home;
