import { FaClapperboard } from 'react-icons/fa6';
import { useState, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  FiChevronDown,
  FiChevronUp,
  FiCheck,
  FiX,
  FiHeart,
  FiRefreshCcw,
  FiUsers,
  FiUser,
} from 'react-icons/fi';
import {
  genreOptionsList,
  tagOptionsList,
  statusOptionsList,
  formatOptionsList,
  seasonOptionsList,
  sourceOptionsList,
  countryNameMap,
} from '../components/Navigation/SearchFilters';
import { PageArt, PageControls } from '../components/ExploreShared';
import CardItem from '../components/Cards/CardItem';
import {
  creditType,
  studioMatches,
  searchCatalog,
  type Results,
} from '../lib/catalogSearch';
import { useSeo, breadcrumbLd } from '../utils/seo';
import '../styles/search.css';

const modes = {
  anime: ['Anime', FaClapperboard],
  staff: ['Staff', FiUsers],
  character: ['Characters', FiUser],
} as const;
const labels: Record<string, string> = {
  ...countryNameMap,
  POPULARITY_DESC: 'Most Popular',
  TRENDING_DESC: 'Trending',
  START_DATE_DESC: 'Newest',
  SCORE_DESC: 'Score',
  EPISODES_DESC: 'Episode count',
  FAVOURITES_DESC: 'Favourites',
  TITLE_ROMAJI: 'Title',
  TV: 'TV Series',
  TV_SHORT: 'TV Short',
  OVA: 'OVA',
  ONA: 'ONA',
  RELEASING: 'Releasing',
  NOT_YET_RELEASED: 'Upcoming',
  sub: 'Subbed',
  dub: 'Dubbed',
};
type Filter = [string, string, string[]?];
const primary: Filter[] = [
  [
    'genres',
    'Genres',
    genreOptionsList.filter((g) => g !== 'Hentai' && g !== 'Ecchi'),
  ],
  ['tags', 'Tags', tagOptionsList],
  ['format', 'Formats', formatOptionsList],
  ['status', 'Statuses', statusOptionsList],
  ['startDate_like', 'Year'],
  [
    'sort',
    'Sort',
    [
      'POPULARITY_DESC',
      'TRENDING_DESC',
      'SCORE_DESC',
      'START_DATE_DESC',
      'FAVOURITES_DESC',
      'EPISODES_DESC',
      'TITLE_ROMAJI',
    ],
  ],
];
const more: Filter[] = [
  ['studios', 'Studios'],
  ['audio', 'Audio', ['sub', 'dub']],
  ['source', 'Source', sourceOptionsList],
  ['countryOfOrigin', 'Country', Object.keys(countryNameMap)],
  ['averageScoreMin', 'Score'],
  ['season', 'Season', seasonOptionsList],
];
const years = Array.from({ length: new Date().getFullYear() - 1936 }, (_, i) =>
  String(new Date().getFullYear() + 2 - i),
);
const label = (value: string) =>
  labels[value] ||
  (/^[A-Z_]+$/.test(value)
    ? value
        .replaceAll('_', ' ')
        .toLowerCase()
        .replace(/^./, (c) => c.toUpperCase())
    : value);

function StudioPicker({ pick }: { pick: (id: string) => void }) {
  const [term, setTerm] = useState('');
  const [items, setItems] = useState<{ id: number; name: string }[]>();
  const [error, setError] = useState(false);
  useEffect(() => {
    let live = true;
    setError(false);
    const timer = setTimeout(() => {
      studioMatches(term)
        .then((result) => {
          if (live) setItems(result);
        })
        .catch(() => {
          if (live) setError(true);
        });
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [term]);
  return (
    <>
      <input
        type='search'
        placeholder='Search studios'
        aria-label='Search studios'
        value={term}
        onChange={(e) => setTerm(e.target.value)}
      />
      {error
        ? 'Studios unavailable'
        : !items
          ? 'Loading…'
          : items.length
            ? items.map((s) => (
                <button key={s.id} onClick={() => pick(String(s.id))}>
                  {s.name}
                </button>
              ))
            : 'No studios found'}
    </>
  );
}

export default function Search() {
  const [params, setParams] = useSearchParams();
  const raw = params.get('mode');
  const mode = raw === 'staff' || raw === 'character' ? raw : 'anime';
  const page = Math.max(1, parseInt(params.get('page') || '') || 1);
  const [expanded, setExpanded] = useState(false);
  const [open, setOpen] = useState('');
  const [find, setFind] = useState('');
  const [data, setData] = useState<Results>();
  const [failure, setFailure] = useState(false);
  const [retry, setRetry] = useState(0);
  const filters = useRef<HTMLDivElement>(null);
  const subject = creditType(params);
  const term = params.get('query');
  useSeo({
    title: (term || 'Search') + ' — Zen',
    description: 'Explore anime, characters and staff on Zen.',
    canonicalPath: '/search',
    noindex: !!term,
    jsonLd: breadcrumbLd('Search', '/search'),
  });
  useEffect(() => {
    const close = (e: PointerEvent) => {
      if (!filters.current?.contains(e.target as Node)) setOpen('');
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);
  useEffect(() => {
    let live = true;
    setData(undefined);
    setFailure(false);
    void searchCatalog(params, page)
      .then((results) => {
        if (live) setData(results);
      })
      .catch(() => {
        if (live) setFailure(true);
      });
    return () => {
      live = false;
    };
  }, [params, page, retry]);
  function apply(p: URLSearchParams) {
    p.delete('page');
    setParams(p);
    setOpen('');
  }
  function update(key: string, value: string, multi = false) {
    const p = new URLSearchParams(params);
    if (key === 'studios') {
      p.delete('characters');
      p.delete('staff');
    }
    if (key === 'startDate_like') {
      p.delete('yearEnd');
      p.delete('year');
    }
    if (key === 'averageScoreMin') p.delete('averageScoreMax');
    const selected = p.get(key)?.split(',') || [];
    const next = multi
      ? (selected.includes(value)
          ? selected.filter((v) => v !== value)
          : [...selected, value]
        ).join(',')
      : value;
    if (next) p.set(key, next);
    else p.delete(key);
    apply(p);
  }
  function reset() {
    const p = new URLSearchParams();
    if (term) p.set('query', term);
    apply(p);
  }
  function change(n: number) {
    const p = new URLSearchParams(params);
    p.set('page', String(n));
    setParams(p);
    window.scrollTo(0, 0);
  }
  function range(year: boolean) {
    const low = year ? 'startDate_like' : 'averageScoreMin';
    const high = year ? 'yearEnd' : 'averageScoreMax';
    return (
      <form
        className='stackForm'
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          const a = Number(form.get(low)),
            b = Number(form.get(high));
          const p = new URLSearchParams(params);
          p.delete('year');
          p.set(low, String(Math.min(a, b || a)));
          p.set(high, String(Math.max(a, b)));
          apply(p);
        }}
      >
        {year ? (
          <>
            <label>
              From
              <select name={low} defaultValue={params.get(low) || years[2]}>
                {years.map((y) => (
                  <option key={y}>{y}</option>
                ))}
              </select>
            </label>
            <label>
              To
              <select name={high} defaultValue={params.get(high) || ''}>
                <option value=''>Same year</option>
                {years.map((y) => (
                  <option key={y}>{y}</option>
                ))}
              </select>
            </label>
          </>
        ) : (
          <>
            <label>
              Minimum
              <input
                type='number'
                name={low}
                min={0}
                max={100}
                defaultValue={params.get(low) || 0}
              />
            </label>
            <label>
              Maximum
              <input
                type='number'
                name={high}
                min={0}
                max={100}
                defaultValue={params.get(high) || 100}
              />
            </label>
          </>
        )}
        <button className='softBtn bright'>Apply</button>
      </form>
    );
  }
  function filter([key, title, values]: Filter) {
    const selected = params.get(key)?.split(',') || [];
    const multi = key === 'genres' || key === 'tags';
    return (
      <div
        className={'filterCell ' + (key === 'sort' ? 'sortCell' : '')}
        key={key}
      >
        <button
          className='softBtn'
          aria-label={title}
          aria-expanded={open === key}
          onClick={() => {
            setFind('');
            setOpen(open === key ? '' : key);
          }}
        >
          <span className='filterValue'>
            {selected.length === 1 && key !== 'studios'
              ? label(selected[0].replace('%', ''))
              : key === 'sort'
                ? 'Most Popular'
                : title}
          </span>
          {selected.length > 1 && <span>{selected.length}</span>}
          <FiChevronDown />
        </button>
        {open === key && (
          <div className='filterMenu'>
            {values ? (
              <>
                {values.length > 10 && (
                  <input
                    aria-label={'Filter ' + title}
                    placeholder={'Find ' + title.toLowerCase()}
                    value={find}
                    onChange={(e) => setFind(e.target.value)}
                  />
                )}
                {values
                  .filter((v) =>
                    label(v).toLowerCase().includes(find.toLowerCase()),
                  )
                  .map((v) => (
                    <button
                      key={v}
                      aria-pressed={selected.includes(v)}
                      onClick={() =>
                        update(
                          key,
                          !multi && selected.includes(v) ? '' : v,
                          multi,
                        )
                      }
                    >
                      {label(v)}
                      {selected.includes(v) && <FiCheck />}
                    </button>
                  ))}
              </>
            ) : key === 'studios' ? (
              <StudioPicker pick={(id) => update(key, id)} />
            ) : (
              range(key === 'startDate_like')
            )}
          </div>
        )}
      </div>
    );
  }
  const chips = [...primary, ...more].flatMap(([key]) =>
    key === 'studios'
      ? []
      : (params.get(key)?.split(',') || []).map((value) => ({ key, value })),
  );
  if (params.has('averageScoreMax') && !params.has('averageScoreMin'))
    chips.push({
      key: 'averageScoreMax',
      value: 'Up to ' + params.get('averageScoreMax'),
    });
  const pages = (
    <PageControls
      mode={modes[mode][0]}
      page={page}
      next={!!data?.next}
      change={change}
    />
  );
  const people = mode !== 'anime';
  return (
    <main className='exploreUI searchView'>
      <PageArt
        src={data?.titles?.[0]?.image || data?.people?.[0]?.image.large}
      />
      <header>
        <h1>Search</h1>
        <nav className='segments' aria-label='Search category'>
          {Object.entries(modes).map(([k, [title, Icon]]) => (
            <button
              key={k}
              aria-pressed={k === mode}
              onClick={() => {
                const p = new URLSearchParams({ mode: k });
                if (term) p.set('query', term);
                apply(p);
              }}
            >
              <Icon />
              {title}
            </button>
          ))}
        </nav>
      </header>
      {!people && (
        <div
          className={'filterGrid' + (expanded ? ' open' : '')}
          ref={filters}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setOpen('');
          }}
        >
          {primary.map(filter)}
          <div className='resetFilters'>
            <button
              className='softBtn'
              title='Reset'
              aria-label='Reset'
              onClick={reset}
            >
              <FiRefreshCcw />
            </button>
            <button
              className='roundBtn'
              aria-label='More filters'
              aria-expanded={expanded}
              onClick={() => {
                setOpen('');
                setExpanded(!expanded);
              }}
            >
              {expanded ? <FiChevronUp /> : <FiChevronDown />}
            </button>
          </div>
          {expanded && more.map(filter)}
        </div>
      )}
      <div className='filterChips'>
        {term && (
          <button className='softBtn' onClick={() => update('query', '')}>
            {term}
            <FiX />
          </button>
        )}
        {!people && subject && (
          <button className='softBtn' onClick={() => update(subject, '')}>
            {data?.credit || params.get(subject)}
            <FiX />
          </button>
        )}
        {!people &&
          chips.map(({ key, value }) => (
            <button
              className='softBtn'
              key={key + value}
              onClick={() =>
                update(
                  key,
                  key === 'averageScoreMax' ? '' : value,
                  key !== 'averageScoreMax',
                )
              }
            >
              {key === 'status'
                ? 'Status: '
                : key === 'format'
                  ? 'Format: '
                  : key === 'season'
                    ? 'Season: '
                    : key === 'countryOfOrigin'
                      ? 'Country: '
                      : key === 'source'
                        ? 'Source: '
                        : key === 'sort'
                          ? 'Sort: '
                          : ''}
              {key === 'averageScoreMin'
                ? 'Score ' +
                  value +
                  '–' +
                  (params.get('averageScoreMax') || 100)
                : key === 'startDate_like' &&
                    params.has('yearEnd') &&
                    params.get('yearEnd') !== value
                  ? value + '–' + params.get('yearEnd')
                  : label(value.replace('%', ''))}
              <FiX />
            </button>
          ))}
      </div>
      {pages}
      {failure ? (
        <div className='catalogEmpty'>
          Couldn’t load search results.
          <button className='softBtn' onClick={() => setRetry((n) => n + 1)}>
            Retry
          </button>
        </div>
      ) : data && !(data.people?.length || data.titles?.length) ? (
        <div className='catalogEmpty'>
          No matches on this page.
          <button
            className='softBtn'
            onClick={() => apply(new URLSearchParams({ mode }))}
          >
            Clear search
          </button>
        </div>
      ) : (
        <div
          className={people ? 'peopleResults' : 'animeResults'}
          aria-busy={!data}
        >
          {!data
            ? Array.from({ length: 12 }, (_, i) => (
                <div key={i} className='loadingTile' />
              ))
            : data.people?.map((p) => (
                <Link
                  key={p.id}
                  to={
                    '/search?mode=anime&' +
                    (mode === 'staff' ? 'staff' : 'characters') +
                    '=' +
                    p.id
                  }
                >
                  <img src={p.image.large} alt='' />
                  <div>
                    <strong>{p.name.full}</strong>
                    <span>{p.name.native}</span>
                    <span>
                      <FiHeart />
                      {p.favourites?.toLocaleString()}
                    </span>
                  </div>
                </Link>
              )) ||
              data.titles?.map((a) => (
                <CardItem key={a.id} anime={a} posterOnly />
              ))}
        </div>
      )}
      {data && (data.next || page > 1) && pages}
    </main>
  );
}
