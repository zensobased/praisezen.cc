import { useSettings } from '../providers/SettingsProvider';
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
import { Link } from 'react-router-dom';
import { HomeTabs, type LatestFilter } from '../components/Home/HomeTabs';
import { LatestEpisodesGrid } from '../components/Home/LatestEpisodesGrid';
import { SidePanel } from '../components/Home/SidePanels';
import { ContinueWatching } from '../components/Home/ContinueWatching';
import { useWatchHistory } from '../hooks/useWatchHistory';
import { useSeo } from '../utils/seo';
import { filterAdult, useNsfw } from '../hooks/useNsfw';
import {
  ensureTrackCounts,
  getTrackCounts,
  subscribeToTrackCounts,
} from '../lib/audioTracks';

const HomeNotice = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem 1rem;
  align-items: center;
  justify-content: space-between;
  padding: 1rem 1.15rem;
  background: var(--glass-bg, rgba(17, 22, 30, 0.62));
  border: 1px solid var(--glass-border, rgba(255, 255, 255, 0.11));
  border-radius: 1rem;

  strong {
    display: block;
    font-size: 0.92rem;
  }
  span {
    color: var(--global-text-muted);
    font-size: 0.82rem;
  }
  button {
    padding: 0.55rem 1.05rem;
    color: var(--primary-accent-contrast);
    font-family: inherit;
    font-size: 0.82rem;
    font-weight: 700;
    cursor: pointer;
    background: var(--primary-accent);
    border: 0;
    border-radius: 999px;
  }
`;

const RetryButton = styled.button`
  margin-top: 0.4rem;
  padding: 0.55rem 1.1rem;
  color: var(--primary-accent-contrast);
  font-family: inherit;
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
  background: var(--primary-accent);
  border: 0;
  border-radius: 999px;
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
  const { settings } = useSettings();
  // Match the grid breakpoints so full pages end on a complete row.
  const pageSize = () => {
    const w = window.innerWidth;
    if (w >= 1810) return 14;
    if (w >= 1510) return 12;
    if (w >= 1140) return 10;
    if (w > 800) return 8;
    return w >= 757 ? 15 : 12;
  };
  const [perPage, setPerPage] = useState(pageSize);
  const [totalPages, setTotalPages] = useState<number | null>(null);
  useEffect(() => {
    const resize = () => setPerPage(pageSize());
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  const upcomingPath = '/search?status=NOT_YET_RELEASED&sort=POPULARITY_DESC';

  const { nsfwEnabled } = useNsfw();
  const { entries: historyEntries, historyPaused } = useWatchHistory();
  const [reloadHero, setReloadHero] = useState(0);
  const [reloadUpcoming, setReloadUpcoming] = useState(0);
  const [reloadLatest, setReloadLatest] = useState(0);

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
    setTopAiringLoading(true);
    setTopAiringError(false);
    (async () => {
      try {
        const data = await fetchTopAiringAnime(1, 16);
        if (!cancelled) setTopAiring(data.results);
      } catch {
        if (!cancelled) {
          setTopAiringError(true);
          setTopAiring([]);
        }
      } finally {
        if (!cancelled) setTopAiringLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reloadHero]);

  useEffect(() => {
    let cancelled = false;
    setUpcomingLoading(true);
    setUpcomingError(false);
    const cancelDeferred = deferNonCritical(() => {
      (async () => {
        try {
          const data = await fetchUpcomingSeasons(1, 12);
          if (!cancelled) setUpcoming(data.results);
        } catch {
          if (!cancelled) {
            setUpcomingError(true);
            setUpcoming([]);
          }
        } finally {
          if (!cancelled) setUpcomingLoading(false);
        }
      })();
    });
    return () => {
      cancelled = true;
      cancelDeferred();
    };
  }, [reloadUpcoming]);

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
        setTotalPages(data.isTotalExact ? data.totalPages : null);
        if (data.currentPage !== page) setPage(data.currentPage);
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
  }, [page, perPage, reloadLatest]);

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
      console.error(
        'Failed to load top airing anime',
        'Please try again later.',
      );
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
      (anime) => (getTrackCounts(String(anime.id))?.[latestFilter] ?? 0) > 0,
    );
    // trackTick re-runs the filter as the cached track counts arrive.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabAnime, nsfwEnabled, latestFilter, trackTick]);

  const latestLoading =
    tabLoading ||
    (latestFilter !== 'all' && !tracksChecked && tabAnime.length > 0);

  return (
    <>
      <main className='homeFeed'>
        <HomeCarousel data={heroList} />
        {topAiringError && !heroList.length && (
          <HomeNotice role='alert'>
            <div>
              <strong>Top airing titles could not load.</strong>
              <span>
                The catalog source did not answer. Check your connection and try
                again.
              </span>
            </div>
            <button type='button' onClick={() => setReloadHero((n) => n + 1)}>
              Try again
            </button>
          </HomeNotice>
        )}
        {settings.showHistory && !historyPaused && historyEntries.length > 0 && (
          <ContinueWatching entries={historyEntries} />
        )}

        <section aria-label='Latest Episodes'>
          <div className='sectionRow'>
            <Link to='/schedule' className='sectionLink'>
              <h2>Latest Episodes</h2>
              <IoChevronForward />
            </Link>
            <HomeTabs
              activeTab={latestFilter}
              onTabChange={handleTabChange}
              page={page}
              onPageChange={setPage}
              hasNextPage={hasNextPage}
              totalPages={totalPages}
            />
          </div>
          {latestLoading ? (
            <div className='posterGrid' aria-label='Loading latest episodes'>
              {Array.from({ length: perPage }, (_, index) => (
                <div key={index} className='posterPlaceholder' />
              ))}
            </div>
          ) : tabList.length > 0 ? (
            <LatestEpisodesGrid animeData={tabList} filter={latestFilter} />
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
                  : tabError
                    ? 'The episode feed could not be reached right now.'
                    : 'Please try again in a moment.'}
              </p>
              {tabError && (
                <RetryButton
                  type='button'
                  onClick={() => setReloadLatest((n) => n + 1)}
                >
                  Try again
                </RetryButton>
              )}
            </EmptyLatest>
          )}
        </section>

        <SidePanel
          title='Top Airing'
          animeData={heroList}
          loading={topAiringLoading}
          ranked
          listPath='/search?status=RELEASING&sort=POPULARITY_DESC'
        />

        {upcomingError && !upcomingLoading && upcomingList.length === 0 ? (
          <HomeNotice role='alert'>
            <div>
              <strong>Upcoming titles could not load.</strong>
              <span>The release feed is temporarily unavailable.</span>
            </div>
            <button
              type='button'
              onClick={() => setReloadUpcoming((n) => n + 1)}
            >
              Try again
            </button>
          </HomeNotice>
        ) : (
          <SidePanel
            title='Upcoming'
            animeData={upcomingList}
            loading={upcomingLoading}
            listPath={upcomingPath}
          />
        )}
      </main>
    </>
  );
};

export default Home;
