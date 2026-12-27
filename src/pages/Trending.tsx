import { useSettings } from '../providers/SettingsProvider';
import { stripHtml } from '../lib/stripHtml';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FiCalendar, FiUsers } from 'react-icons/fi';
import { FaClosedCaptioning, FaMicrophone, FaStar } from 'react-icons/fa6';
import { fetchTrendingAnime } from '../hooks/useApi';
import { isNsfw } from '../hooks/useNsfw';
import type { Anime } from '../hooks/animeInterface';
import { ensureTrackCounts, useTrackCounts } from '../lib/audioTracks';
import { resolveDisplayTitle } from '../lib/displayLanguage';
import { useCardPath } from '../hooks/useCardPath';
import { useSeo, breadcrumbLd } from '../utils/seo';
import { ListButton } from '../components/Cards/ListButton';
import { PageArt, PageControls } from '../components/ExploreShared';

const seasons = ['Winter', 'Spring', 'Summer', 'Fall'];
const now = new Date();
const yearNow = now.getFullYear();
const current = seasons[Math.floor(now.getMonth() / 3)];
const compact = new Intl.NumberFormat('en', {
  notation: 'compact',
  maximumFractionDigits: 0,
});

function ChartRow({ item }: { item: Anime }) {
  const cardPath = useCardPath();
  const { settings } = useSettings();
  const name = resolveDisplayTitle(item.title, settings.titleLanguage);
  const counts = useTrackCounts(item.id);
  useEffect(() => {
    void ensureTrackCounts(item.id);
  }, [item.id]);
  const sub = counts && !counts.missing ? counts.sub : item.currentEpisode;
  const dub = counts?.dub || 0;
  const airing = /ongoing|releasing/i.test(item.status);
  return (
    <article className='chartRow' role='listitem'>
      <Link to={cardPath(item)}>
        <img src={item.image} alt='' loading='lazy' />
        <div>
          <h2>{name}</h2>
          <div className='tileMeta'>
            <i
              aria-label={item.status}
              className={'statusPoint ' + (airing ? 'airing' : '')}
            />
            {item.type && <span>{item.type}</span>}
            {!!item.releaseDate && <span>{item.releaseDate}</span>}
            {!!(sub || dub) && (
              <span>
                {sub > 0 && (
                  <>
                    <FaClosedCaptioning aria-label='Sub' />
                    {dub !== sub && sub}
                  </>
                )}
                {dub > 0 && (
                  <>
                    <FaMicrophone aria-label='Dub' />
                    {dub}
                  </>
                )}
              </span>
            )}
            {!!item.rating && (
              <span>
                <FaStar />
                {item.rating}
              </span>
            )}
            {!!item.popularity && (
              <span title={item.popularity.toLocaleString()}>
                <FiUsers />
                {compact.format(item.popularity)}
              </span>
            )}
          </div>
          <p>{stripHtml(item.description)}</p>
        </div>
      </Link>
      <ListButton
        entry={{ id: item.id, title: name, image: item.image }}
        total={item.totalEpisodes}
      />
    </article>
  );
}
export default function Trending() {
  const [params, setParams] = useSearchParams();
  const season =
    seasons.find(
      (s) => s.toUpperCase() === params.get('season')?.toUpperCase(),
    ) || current;
  const year = Math.min(
    yearNow,
    Math.max(1940, parseInt(params.get('year') || '') || yearNow),
  );
  const page = Math.max(1, parseInt(params.get('page') || '') || 1);
  const [data, setData] = useState<{
    items: Anime[];
    total: number;
    next: boolean;
  }>({ items: [], total: 1, next: false });
  const [state, setState] = useState('loading');
  const [retry, setRetry] = useState(0);
  useSeo({
    title: 'Trending Anime — Zen',
    description: 'Browse the most popular anime by season and year.',
    canonicalPath: '/trending',
    jsonLd: breadcrumbLd('Trending', '/trending'),
  });
  useEffect(() => {
    let active = true;
    setState('loading');
    fetchTrendingAnime(page, 20, {
      year: String(year),
      season: season.toUpperCase(),
    })
      .then((result) => {
        if (!active) return;
        setData({
          items: result.results.filter((a: Anime) => !a.isAdult && !isNsfw(a)),
          total: result.totalPages,
          next: result.hasNextPage,
        });
        setState('ready');
      })
      .catch(() => {
        if (active) setState('error');
      });
    return () => {
      active = false;
    };
  }, [page, year, season, retry]);
  function update(s = season, y = year, p = 1) {
    setParams({
      season: s.toUpperCase(),
      year: String(y),
      ...(p > 1 ? { page: String(p) } : {}),
    });
    window.scrollTo(0, 0);
  }
  return (
    <main className='exploreUI trendView'>
      <PageArt src={data.items[0]?.image} />
      <header className='trendHeader'>
        <h1>Trending</h1>
        <div role='tablist' className='segments' aria-label='Season'>
          {seasons.map((s, i) => (
            <button
              key={s}
              role='tab'
              aria-selected={s === season}
              tabIndex={s === season ? 0 : -1}
              onKeyDown={(e) => {
                if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
                const j = (i + (e.key === 'ArrowRight' ? 1 : 3)) % 4;
                (
                  e.currentTarget.parentElement?.children[j] as HTMLElement
                )?.focus();
                update(seasons[j]);
              }}
              onClick={() => update(s)}
            >
              {s}
            </button>
          ))}
        </div>
        <label className='yearPicker softBtn'>
          <FiCalendar />
          {year}
          <select
            aria-label='Select trending year'
            value={year}
            onChange={(e) => update(season, Number(e.target.value))}
          >
            {Array.from({ length: yearNow - 1939 }, (_, i) => (
              <option key={i}>{yearNow - i}</option>
            ))}
          </select>
        </label>
      </header>
      {state === 'error' ? (
        <div className='catalogEmpty'>
          Couldn’t load rankings.
          <button className='softBtn' onClick={() => setRetry((n) => n + 1)}>
            Retry
          </button>
        </div>
      ) : state === 'ready' && !data.items.length ? (
        <div className='catalogEmpty'>No titles for this season.</div>
      ) : (
        <div
          role='list'
          aria-label='Anime rankings'
          aria-busy={state === 'loading'}
          className='chartList'
        >
          {state === 'loading'
            ? Array.from({ length: 6 }, (_, i) => (
                <div className='chartRow loadingTile' key={i} />
              ))
            : data.items.map((a) => <ChartRow item={a} key={a.id} />)}
        </div>
      )}
      {state === 'ready' && (
        <PageControls
          page={page}
          total={data.total}
          next={data.next}
          change={(p) => update(season, year, p)}
        />
      )}
    </main>
  );
}
