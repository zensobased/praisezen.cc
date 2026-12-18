// Extra third-party server pools.
//
// The Aniraku backend fans out to its own providers. This module adds two
// browser-safe embed sources on top of that list:
//   - XXIKU (player.xxiku.com): returns many ready embed servers by AniList id.
//     Its `/dub` response mirrors much of the sub list (including generic video
//     embeds), so rows whose URL already appears in the sub response are
//     dropped from the dub candidates.
//   - ani.pm: one verified embed per language, when its catalogue says the
//     episode has that audio track.
//
// All calls have a short timeout, accept an external abort signal, and fail
// soft to empty lists. Callers merge the result after their own pools settle,
// so these requests never delay normal playback.

const XXIKU_SOURCES = 'https://player.xxiku.com/api/sources/anime';
const ANIPM_SERIES = 'https://ani.pm/api/partner/v1/series';
const XXIKU_TIMEOUT_MS = 8000;
const ANIPM_TIMEOUT_MS = 6000;

interface XxikuSource {
  name?: string;
  url?: string;
  kind?: string;
  status?: string;
}

interface XxikuResponse {
  ok?: boolean;
  sources?: XxikuSource[];
}

interface AniPmEpisode {
  number?: number | string;
  available?: Record<string, boolean>;
  embed?: Record<string, string>;
}

interface AniPmSeriesResponse {
  data?: {
    episodeList?: AniPmEpisode[];
  };
}

export interface ExtraServerPools {
  /** Verified/regular sub embeds. */
  sub: any[];
  /** Verified dub embeds (ani.pm only). */
  dub: any[];
  /** XXIKU dub candidates; include only when the episode is known to have dub. */
  xxikuDub: any[];
}

export const emptyExtraPools = (): ExtraServerPools => ({
  sub: [],
  dub: [],
  xxikuDub: [],
});

const embedRow = (
  name: string,
  url: string,
  lang: 'sub' | 'dub',
  provider: string,
) => ({
  name,
  provider,
  lang,
  sourceType: 'embed',
  sources: [{ url, type: 'embed', quality: '', subtitles: [] }],
});

async function fetchJson<T>(
  url: string,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<T | null> {
  if (signal?.aborted) return null;
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

/**
 * Map an XXIKU `/api/sources/anime/...` response into embed server rows.
 * URLs in `excludeUrls` are skipped (used to drop sub duplicates from dub).
 */
export function mapXxikuSources(
  payload: unknown,
  lang: 'sub' | 'dub',
  excludeUrls?: ReadonlySet<string>,
): any[] {
  const data = payload as XxikuResponse | null;
  if (!data?.ok || !Array.isArray(data.sources)) return [];
  const rows: any[] = [];
  const seenUrls = new Set<string>();
  let animeIndex = 0;
  let videoIndex = 0;
  for (const source of data.sources) {
    const url = typeof source?.url === 'string' ? source.url.trim() : '';
    if (!/^https:\/\//i.test(url)) continue;
    if (String(source?.status || '').toLowerCase() === 'down') continue;
    if (seenUrls.has(url) || excludeUrls?.has(url)) continue;
    seenUrls.add(url);
    const isAnime = source?.kind === 'anime';
    const name = isAnime
      ? `XXIKU Anime ${++animeIndex}`
      : `XXIKU Video ${++videoIndex}`;
    rows.push(embedRow(name, url, lang, 'xxiku'));
  }
  return rows;
}

/**
 * Map an ani.pm `/series/{anilistId}` response into verified embed rows for
 * one episode. Only languages the catalogue marks available are returned.
 */
export function mapAniPmSeries(
  payload: unknown,
  animeId: number,
  episode: number,
): { sub: any[]; dub: any[] } {
  const data = payload as AniPmSeriesResponse | null;
  const list = data?.data?.episodeList;
  if (!Array.isArray(list)) return { sub: [], dub: [] };
  const match = list.find(
    (item) => Number(item?.number) === Number(episode),
  );
  if (!match) return { sub: [], dub: [] };
  const result: { sub: any[]; dub: any[] } = { sub: [], dub: [] };
  for (const lang of ['sub', 'dub'] as const) {
    const available =
      match.available?.[lang] === true ||
      typeof match.embed?.[lang] === 'string';
    if (!available) continue;
    const url =
      match.embed?.[lang] ||
      `https://ani.pm/embed/ani/${animeId}/${episode}/${lang}`;
    if (!/^https:\/\//i.test(url)) continue;
    result[lang].push(embedRow('ani.pm', url, lang, 'anipm'));
  }
  return result;
}

/** Append extra rows after base rows, dropping duplicate names. */
export function mergeExtraServers(base: any[], extra: any[]): any[] {
  const seen = new Set<string>();
  const rows: any[] = [];
  for (const row of [
    ...(Array.isArray(base) ? base : []),
    ...(Array.isArray(extra) ? extra : []),
  ]) {
    const name = row?.name;
    if (!name || seen.has(name)) continue;
    seen.add(name);
    rows.push(row);
  }
  return rows;
}

/**
 * Merge extra pools into the base pools. XXIKU dub candidates are appended
 * only when the episode is known to have a dub (backend dub exists or ani.pm
 * verified a dub embed).
 */
export function combineServerPools(
  baseSub: any[],
  baseDub: any[],
  extras: ExtraServerPools,
): { sub: any[]; dub: any[] } {
  const sub = mergeExtraServers(baseSub, extras.sub);
  const hasVerifiedDub =
    (Array.isArray(baseDub) && baseDub.length > 0) ||
    (Array.isArray(extras.dub) && extras.dub.length > 0);
  const dubExtras = hasVerifiedDub
    ? [...extras.dub, ...extras.xxikuDub]
    : extras.dub;
  return { sub, dub: mergeExtraServers(baseDub, dubExtras) };
}

/** Fetch all extra embed pools for one episode. Never throws. */
export async function fetchExtraServers(
  animeId: number,
  episode: number,
  signal?: AbortSignal,
): Promise<ExtraServerPools> {
  if (
    !Number.isFinite(animeId) ||
    animeId <= 0 ||
    !Number.isFinite(episode) ||
    episode <= 0
  ) {
    return emptyExtraPools();
  }
  const [xxikuSub, xxikuDub, anipm] = await Promise.all([
    fetchJson<XxikuResponse>(
      `${XXIKU_SOURCES}/${animeId}/${episode}/sub`,
      XXIKU_TIMEOUT_MS,
      signal,
    ),
    fetchJson<XxikuResponse>(
      `${XXIKU_SOURCES}/${animeId}/${episode}/dub`,
      XXIKU_TIMEOUT_MS,
      signal,
    ),
    fetchJson<AniPmSeriesResponse>(
      `${ANIPM_SERIES}/${animeId}`,
      ANIPM_TIMEOUT_MS,
      signal,
    ),
  ]);
  const xxikuSubRows = mapXxikuSources(xxikuSub, 'sub');
  const subUrls = new Set<string>(
    xxikuSubRows.map((row) => String(row?.sources?.[0]?.url ?? '')),
  );
  const anipmPools = mapAniPmSeries(anipm, animeId, episode);
  return {
    sub: [...xxikuSubRows, ...anipmPools.sub],
    dub: anipmPools.dub,
    // Drop rows that point at the same URL as the sub list (many XXIKU
    // "dub" rows are just mirrored sub/video embeds).
    xxikuDub: mapXxikuSources(xxikuDub, 'dub', subUrls),
  };
}
