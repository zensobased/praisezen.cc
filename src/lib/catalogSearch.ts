import {
  anilistQuery,
  fetchAdvancedSearch,
  MEDIA_LIST_FIELDS,
  mapAnilistMediaToAnime,
} from '../hooks/useApi';
import { parseFilterValues } from '../components/Navigation/SearchFilters';
import { ensureTrackCounts } from './audioTracks';
import { isNsfw } from '../hooks/useNsfw';
import { resolveDisplayTitle } from './displayLanguage';
import type { Anime } from '../hooks/animeInterface';
export interface Person {
  id: number;
  name: { full: string; native: string };
  image: { large: string };
  favourites: number;
}
export interface Results {
  people?: Person[];
  titles?: Anime[];
  credit?: string;
  next: boolean;
}
const creditTypes = {
  characters: ['Character', 'media'],
  staff: ['Staff', 'staffMedia'],
  studios: ['Studio', 'media'],
} as const;
export function creditType(params: URLSearchParams) {
  return (Object.keys(creditTypes) as (keyof typeof creditTypes)[]).find(
    (k) => Number(params.get(k)) > 0,
  );
}

export async function studioMatches(
  term: string,
): Promise<{ id: number; name: string }[]> {
  const data = await anilistQuery(
    'query($name:String){Page(perPage:15){studios(search:$name,sort:FAVOURITES_DESC){id name}}}',
    { name: term || undefined },
    'high',
    true,
  );
  return data.Page.studios;
}

export async function searchCatalog(
  params: URLSearchParams,
  page: number,
): Promise<Results> {
  const query = params.get('query') || '';
  const mode = params.get('mode');
  const kind = creditType(params);
  const f = parseFilterValues(params);
  if (mode === 'staff' || mode === 'character') {
    const field = mode === 'staff' ? 'staff' : 'characters';
    const data = await anilistQuery(
      `query($term:String,$page:Int){Page(page:$page,perPage:32){pageInfo{hasNextPage} ${field}(search:$term,sort:FAVOURITES_DESC){id name{full native} image{large} favourites}}}`,
      { page, term: query || undefined },
      'high',
      true,
    );
    return { people: data.Page[field], next: !!data.Page.pageInfo.hasNextPage };
  }
  const start =
    f.startDate_like?.slice(0, 4) || params.get('year') || undefined;
  const end = params.get('yearEnd') || undefined;
  const options = {
    genres: f.genres,
    tags: f.tags,
    sort: f.sort,
    year: start,
    yearEnd: end,
    format: f.format,
    status: f.status,
    season: f.season,
    countryOfOrigin: f.countryOfOrigin,
    source: f.source,
    isAdult: false,
    averageScoreMin: f.averageScore.min,
    averageScoreMax: f.averageScore.max,
  };
  let titles: Anime[];
  let next: boolean;
  let credit: string | undefined;
  if (kind) {
    const [entity, field] = creditTypes[kind];
    const name = kind === 'studios' ? 'name' : 'name{full}';
    const mediaArgs = kind === 'studios' ? '' : 'type:ANIME,';
    const allowedSort = [
      'POPULARITY_DESC',
      'TRENDING_DESC',
      'SCORE_DESC',
      'START_DATE_DESC',
      'FAVOURITES_DESC',
      'EPISODES_DESC',
      'TITLE_ROMAJI',
    ];
    const sort = allowedSort.includes(f.sort[0])
      ? f.sort[0]
      : 'POPULARITY_DESC';
    const details = `{pageInfo{hasNextPage} nodes{${MEDIA_LIST_FIELDS} type source tags{name} countryOfOrigin}}`;
    const voice =
      kind === 'staff'
        ? `characterMedia(page:$page,perPage:24,sort:$sort)${details}`
        : '';
    const data = await anilistQuery(
      `query($id:Int,$page:Int,$sort:[MediaSort]){${entity}(id:$id){${name} ${field}(${mediaArgs}page:$page,perPage:24,sort:$sort)${details} ${voice}}}`,
      { id: Number(params.get(kind)), page, sort: [sort] },
      'high',
      true,
    );
    const subject = data[entity];
    credit = kind === 'studios' ? subject.name : subject.name.full;
    const results = subject[field];
    next =
      !!results.pageInfo.hasNextPage ||
      !!subject.characterMedia?.pageInfo.hasNextPage;
    const credits = [
      ...(subject.characterMedia?.nodes || []),
      ...results.nodes,
    ];
    titles = credits
      .filter(
        (m: {
          type: string;
          format: string;
          title: Anime['title'];
          status: string;
          season: string;
          seasonYear: number;
          genres: string[];
          tags: { name: string }[];
          source: string;
          countryOfOrigin: string;
          averageScore: number;
        }) =>
          m?.type === 'ANIME' &&
          (!query ||
            resolveDisplayTitle(m.title)
              .toLowerCase()
              .includes(query.toLowerCase())) &&
          (!f.format || m.format === f.format) &&
          (!f.status || m.status === f.status) &&
          (!start ||
            (m.seasonYear >= Number(start) &&
              m.seasonYear <= Number(end || start))) &&
          (!f.season || m.season === f.season) &&
          (!f.source || m.source === f.source) &&
          (!f.countryOfOrigin || m.countryOfOrigin === f.countryOfOrigin) &&
          (!f.genres.length || f.genres.some((g) => m.genres.includes(g))) &&
          (!f.tags.length ||
            f.tags.some((t) => m.tags.some((x) => x.name === t))) &&
          (!f.averageScore.min || m.averageScore >= f.averageScore.min) &&
          (f.averageScore.max === 100 || m.averageScore <= f.averageScore.max),
      )
      .map(mapAnilistMediaToAnime);
  } else {
    const results = await fetchAdvancedSearch(query, page, 24, options);
    titles = results.results as Anime[];
    next = results.hasNextPage;
  }
  titles = Array.from(
    new Map(
      titles.filter((a) => !a.isAdult && !isNsfw(a)).map((a) => [a.id, a]),
    ).values(),
  );
  const audio =
    params.get('audio') || (f.dubLanguage === 'English' ? 'dub' : '');
  if (audio === 'sub' || audio === 'dub') {
    const counts = await Promise.all(
      titles.map((a) => ensureTrackCounts(a.id)),
    );
    titles = titles.filter((_, i) => (counts[i]?.[audio] || 0) > 0);
  }
  return { titles, next, credit };
}
