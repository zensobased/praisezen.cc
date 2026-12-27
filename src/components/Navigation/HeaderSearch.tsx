import { useEffect, useRef, useState, type RefObject } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FiSearch, FiX } from 'react-icons/fi';
import { FaClosedCaptioning, FaMicrophone } from 'react-icons/fa6';
import { fetchAdvancedSearch } from '../../hooks/useApi';
import { isNsfw } from '../../hooks/useNsfw';
import { useTrackCounts } from '../../lib/audioTracks';
import { resolveDisplayTitle } from '../../lib/displayLanguage';
import { useCardPath } from '../../hooks/useCardPath';

type Match = Awaited<ReturnType<typeof fetchAdvancedSearch>>['results'][number];

function Preview({ anime }: { anime: Match }) {
  const tracks = useTrackCounts(anime.id);
  const sub = tracks && !tracks.missing ? tracks.sub : anime.currentEpisode;
  return (
    <>
      <img src={anime.thumbnail || anime.image} alt='' />
      <span>
        <strong>{resolveDisplayTitle(anime.title)}</strong>
        <small>
          {anime.type} {!!anime.releaseDate && <span>{anime.releaseDate}</span>}
          {!!anime.totalEpisodes && <span>{anime.totalEpisodes} ep</span>}
          {sub > 0 && (
            <span>
              <FaClosedCaptioning /> {sub}
            </span>
          )}
          {!!tracks?.dub && (
            <span>
              <FaMicrophone /> {tracks.dub}
            </span>
          )}
          {anime.status === 'Completed'
            ? 'Finished'
            : anime.status === 'Ongoing'
              ? 'Airing'
              : anime.status}
        </small>
      </span>
    </>
  );
}

export default function HeaderSearch({
  input,
  open,
  setOpen,
}: {
  input: RefObject<HTMLInputElement | null>;
  open: boolean;
  setOpen: (value: boolean) => void;
}) {
  const navigate = useNavigate();
  const cardPath = useCardPath();
  const { pathname, search } = useLocation();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Match[] | null>(null);
  const [error, setError] = useState(false);
  const suggestions = useRef<HTMLDivElement>(null);
  const term = query.trim();
  const filters = new URLSearchParams(pathname === '/search' ? search : '');
  const mode = filters.get('mode');
  const kind =
    mode === 'staff' ? 'staff' : mode === 'character' ? 'characters' : 'anime';
  const show = open && term.length > 0 && kind === 'anime';
  filters.delete('page');
  if (term) filters.set('query', term);
  else filters.delete('query');
  const searchPath = '/search' + (filters.size ? '?' + filters.toString() : '');

  useEffect(() => {
    setQuery(
      pathname === '/search'
        ? new URLSearchParams(search).get('query') || ''
        : '',
    );
  }, [pathname, search]);

  useEffect(() => {
    setResults(null);
    setError(false);
    if (!show) return;
    let current = true;
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetchAdvancedSearch(term, 1, 6, {
          isAdult: false,
        });
        if (current)
          setResults(
            response.results.filter((item) => !item.isAdult && !isNsfw(item)),
          );
      } catch {
        if (current) setError(true);
      }
    }, 200);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [show, term]);

  function close() {
    setOpen(false);
    input.current?.blur();
  }

  return (
    <form
      className={'headerSearch glass' + (open ? ' expanded' : '')}
      role='search'
      onFocus={() => setOpen(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          close();
          return;
        }
        if (!show || !['ArrowDown', 'ArrowUp'].includes(e.key)) return;
        e.preventDefault();
        const items = [
          input.current,
          ...(suggestions.current?.querySelectorAll('a') ?? []),
        ];
        const index = items.findIndex((item) => item === e.target);
        items[
          (index + (e.key === 'ArrowDown' ? 1 : -1) + items.length) %
            items.length
        ]?.focus();
      }}
      onSubmit={(e) => {
        e.preventDefault();
        close();
        navigate(searchPath);
      }}
    >
      <input
        type='search'
        ref={input}
        placeholder={'Search ' + kind + '...'}
        aria-label={'Search ' + kind}
        autoComplete='off'
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {query && (
        <button
          type='button'
          className='clearSearch'
          aria-label='Clear search'
          onClick={() => {
            setQuery('');
            input.current?.focus();
          }}
        >
          <FiX />
        </button>
      )}
      <button aria-label='Search'>
        <FiSearch />
      </button>
      <button
        type='button'
        className='closeSearch'
        aria-label='Close search'
        onClick={close}
      >
        <FiX />
      </button>
      {show && (
        <div
          className='headerSuggestions'
          aria-label='Search suggestions'
          ref={suggestions}
          onClick={close}
        >
          {results?.length ? (
            results.map((anime) => (
              <Link key={anime.id} to={cardPath(anime)}>
                <Preview anime={anime} />
              </Link>
            ))
          ) : (
            <p role='status'>
              {error
                ? 'Search unavailable'
                : results
                  ? 'No results found'
                  : 'Searching…'}
            </p>
          )}
          <Link className='allResults' to={searchPath}>
            See all results for “{term}”
          </Link>
        </div>
      )}
    </form>
  );
}
