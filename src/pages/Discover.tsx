import { useSettings } from '../providers/SettingsProvider';
import { stripHtml } from '../lib/stripHtml';
import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  FiChevronLeft,
  FiChevronRight,
  FiRefreshCw,
  FiInfo,
  FiFilm,
} from 'react-icons/fi';
import { FaPlay } from 'react-icons/fa6';
import { PiSparkle } from 'react-icons/pi';
import { fetchAdvancedSearch, fetchAnimeData } from '../hooks/useApi';
import { useBookmarks } from '../hooks/useBookmarks';
import { useWatchHistory } from '../hooks/useWatchHistory';
import { isNsfw } from '../hooks/useNsfw';
import type { Anime } from '../hooks/animeInterface';
import { infoPathFor, watchPathFor } from '../utils/animePaths';
import { resolveDisplayTitle } from '../lib/displayLanguage';
import { ListButton } from '../components/Cards/ListButton';
import { PageArt } from '../components/ExploreShared';
import { useSeo } from '../utils/seo';

const themes = [
  'Adventure',
  'Sports',
  'Fantasy',
  'Romance',
  'Action',
  'Comedy',
  'Slice of Life',
  'Drama',
  'Supernatural',
  'Mystery',
  'Sci-Fi',
  'Thriller',
];
export default function Discover() {
  useSeo({
    title: 'Discover — Zen',
    description:
      'Explore anime by theme or get recommendations from your list.',
    canonicalPath: '/discover',
  });
  const { settings } = useSettings();
  const { bookmarks } = useBookmarks();
  const { entries } = useWatchHistory();
  const seed = bookmarks.at(-1)?.id || entries[0]?.animeId;
  const [theme, setTheme] = useState(
    () => settings.personalized && seed ? 'For You' : themes[Math.floor(Math.random() * themes.length)],
  );
  const basis = theme === 'For You' ? seed : null;
  const [items, setItems] = useState<Anime[]>([]);
  const [index, setIndex] = useState(0);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [preview, setPreview] = useState(false);
  const start = useRef<number | null>(null);
  const rail = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let live = true;
    setItems([]);
    setError(false);
    setIndex(0);
    setPreview(false);
    async function load() {
      const favorite = basis ? await fetchAnimeData(String(basis)) : null;
      const genre =
        favorite?.genres?.find((g: string) => themes.includes(g)) || themes[0];
      const response = await fetchAdvancedSearch('', 1, 28, {
        genres: [theme === 'For You' ? genre : theme],
        isAdult: false,
        sort: ['POPULARITY_DESC'],
      });
      if (!live) return;
      const results: Anime[] = response.results.filter(
        (a: Anime) =>
          !isNsfw(a) &&
          !a.isAdult &&
          a.status !== 'Not yet aired' &&
          String(a.id) !== String(basis),
      );
      if (!results.length) throw new Error();
      for (let i = results.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [results[i], results[j]] = [results[j], results[i]];
      }
      setItems(results.slice(0, 12));
    }
    void load().catch(() => {
      if (live) setError(true);
    });
    return () => {
      live = false;
    };
  }, [theme, basis, retry]);
  const anime = items[index];
  const title = anime ? resolveDisplayTitle(anime.title, settings.titleLanguage) : '';
  const trailer =
    anime?.trailer?.site?.toLowerCase() === 'youtube' &&
    /^[\w-]{11}$/.test(anime.trailer.id)
      ? anime.trailer.id
      : null;
  const choose = (i: number) => {
    setIndex((i + items.length) % items.length);
    setPreview(false);
  };
  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    const current = el.children[index] as HTMLElement;
    if (!current) return;
    const align = (immediate = false) =>
      el.scrollTo({
        left:
          current.offsetLeft - (el.firstElementChild as HTMLElement).offsetLeft,
        behavior:
          immediate || matchMedia('(prefers-reduced-motion: reduce)').matches
            ? 'instant'
            : 'smooth',
      });
    align();
    const resize = () => align(true);
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [index, items]);
  return (
    <main className='exploreUI discoverView'>
      <PageArt src={anime?.cover || anime?.image} />
      <header className='discoverHeader'>
        <div>
          <h1>Discover</h1>
          <p>{theme}</p>
        </div>
        <div className='discoverChoices'>
          <button
            disabled={!seed}
            title={
              seed
                ? 'Based on your watchlist or history'
                : 'Save or watch a title first'
            }
            className='softBtn'
            onClick={() => {
              setTheme('For You');
              setRetry((n) => n + 1);
            }}
          >
            <PiSparkle />
            For You
          </button>
          <button
            className='softBtn'
            onClick={() => {
              const choices = themes.filter((s) => s !== theme);
              setTheme(choices[Math.floor(Math.random() * choices.length)]);
            }}
          >
            <FiRefreshCw />
            Surprise me
          </button>
        </div>
      </header>
      {error ? (
        <div className='catalogEmpty'>
          Couldn’t load this selection.
          <button className='softBtn' onClick={() => setRetry((n) => n + 1)}>
            Try again
          </button>
        </div>
      ) : !anime ? (
        <div
          className='discoveryLoading loadingTile'
          role='status'
          aria-label='Loading titles'
        />
      ) : (
        <section
          className='discoverSpot'
          aria-label='Anime spotlight'
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') choose(index + 1);
            if (e.key === 'ArrowLeft') choose(index - 1);
          }}
        >
          <div
            className='discoverStage'
            onTouchStart={(e) => {
              start.current = e.touches[0].clientX;
            }}
            onTouchEnd={(e) => {
              if (start.current === null) return;
              const delta = start.current - e.changedTouches[0].clientX;
              if (Math.abs(delta) > 60) choose(index + (delta > 0 ? 1 : -1));
              start.current = null;
            }}
          >
            <div
              className='discoverRail'
              role='group'
              aria-label='Spotlight titles'
              ref={rail}
            >
              {items.map((a, i) => (
                <button
                  key={a.id}
                  aria-label={resolveDisplayTitle(a.title)}
                  aria-pressed={i === index}
                  onClick={() => {
                    if (i !== index) choose(i);
                    else if (trailer) setPreview(true);
                    else choose(i + 1);
                  }}
                >
                  <img
                    src={i === index ? a.cover || a.image : a.image}
                    alt=''
                  />
                  {i === index && trailer && (
                    <span className='previewPlay'>
                      <FaPlay />
                    </span>
                  )}
                </button>
              ))}
            </div>
            {preview && trailer && (
              <iframe
                className='discoverTrailer'
                title={title + ' trailer'}
                allow='autoplay; fullscreen'
                allowFullScreen
                src={
                  'https://www.youtube-nocookie.com/embed/' +
                  trailer +
                  '?autoplay=1&rel=0'
                }
              />
            )}
            <button
              className='discoveryPrev roundBtn'
              aria-label='Previous title'
              onClick={() => choose(index - 1)}
            >
              <FiChevronLeft />
            </button>
            <button
              className='discoveryNext roundBtn'
              aria-label='Next title'
              onClick={() => choose(index + 1)}
            >
              <FiChevronRight />
            </button>
          </div>
          <div className='discoveryInfo' aria-live='polite'>
            <h2>{title}</h2>
            <div>
              {[
                anime.type,
                anime.releaseDate,
                ...(anime.genres || []).slice(0, 3),
              ]
                .filter(Boolean)
                .join(' · ')}
            </div>
            <p>{stripHtml(anime.description)}</p>
            <div className='discoveryActions'>
              <Link className='softBtn bright' to={watchPathFor(anime)}>
                <FaPlay />
                Play
              </Link>
              <Link className='softBtn' to={infoPathFor(anime)}>
                <FiInfo />
                Details
              </Link>
              <ListButton
                entry={{ id: anime.id, title, image: anime.image }}
                total={anime.totalEpisodes}
                labelled
              />
              {trailer && (
                <button
                  className='softBtn previewToggle'
                  onClick={() => setPreview((v) => !v)}
                >
                  <FiFilm />
                  {preview ? 'Hide trailer' : 'Trailer'}
                </button>
              )}
            </div>
          </div>
          <div className='discoverThumbs'>
            {items.map((a, i) => (
              <button
                key={a.id}
                aria-label={'Select ' + resolveDisplayTitle(a.title)}
                aria-pressed={i === index}
                onClick={() => choose(i)}
              >
                <img src={a.image} alt='' />
              </button>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
