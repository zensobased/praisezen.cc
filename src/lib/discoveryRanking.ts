// AniList list counts measure established reach. Trending measures recent
// activity. Log scaling lets a breakout compete with a much older series.
type Audience = {
  popularity?: number | null;
  trending?: number | null;
};

function audienceScore(media: Audience): number {
  const reach = Math.log2(1 + Math.max(0, media.popularity ?? 0) / 1000);
  const activity = Math.log2(1 + Math.max(0, media.trending ?? 0) / 5);
  return 0.55 * reach + 0.45 * activity;
}

export function rankTrending<T extends Audience>(titles: readonly T[]): T[] {
  // Stable sort preserves the upstream order on ties and missing metrics.
  return [...titles].sort((a, b) => audienceScore(b) - audienceScore(a));
}

export const SCHEDULE_BATCH_SIZE = 50;
export const RECENT_WINDOW_SECONDS = 30 * 86400;

interface Broadcast {
  airingAt: number;
  episode: number;
  media: Audience & {
    id: number;
    title?: { english?: string | null; romaji?: string | null };
    isAdult?: boolean;
    genres?: string[] | null;
  };
}

interface SchedulePage {
  airingSchedules: Broadcast[];
  pageInfo?: { total?: number; hasNextPage?: boolean };
}

// One doubling of both audience signals buys roughly half a day. Age is
// measured from the same instant across pages, including on quiet weekdays.
function releaseScore(row: Broadcast, asOf: number) {
  const ageHours = (asOf - row.airingAt) / 3600;
  return audienceScore(row.media) - ageHours / 14;
}

export async function recentEpisodePage(
  page: number,
  perPage: number,
  asOf: number,
  fetchBatch: (batch: number) => Promise<SchedulePage>,
) {
  // Rank whole chronological batches before slicing. A change in the grid's
  // column count cannot change the order, and filtered rows leave no holes.
  const seen = new Set<number>();
  const ranked: Broadcast[] = [];
  let complete = false;
  // Bound work if an upstream server repeats a full page indefinitely.
  for (let batch = 1; batch <= 100; batch++) {
    const { airingSchedules, pageInfo } = await fetchBatch(batch);
    const latest = new Map<number, Broadcast>();
    for (const row of airingSchedules) {
      const media = row?.media;
      if (
        !media?.id ||
        seen.has(media.id) ||
        media.isAdult ||
        media.genres?.some((genre) => genre.toLowerCase() === 'hentai') ||
        !(media.title?.english || media.title?.romaji) ||
        !(
          row.episode > 0 &&
          row.airingAt <= asOf &&
          row.airingAt > asOf - RECENT_WINDOW_SECONDS
        )
      )
        continue;
      const prev = latest.get(media.id);
      if (
        !prev ||
        row.airingAt > prev.airingAt ||
        (row.airingAt === prev.airingAt && row.episode > prev.episode)
      ) {
        latest.set(media.id, row);
      }
    }
    for (const id of latest.keys()) seen.add(id);
    ranked.push(
      ...Array.from(latest.values()).sort(
        (a, b) =>
          releaseScore(b, asOf) - releaseScore(a, asOf) ||
          b.airingAt - a.airingAt ||
          b.episode - a.episode ||
          a.media.id - b.media.id,
      ),
    );

    // The mirror sometimes reports 5,000 results, even for empty ranges.
    // Only claim an exact count when we have seen the end of the feed.
    const exhausted =
      airingSchedules.length < SCHEDULE_BATCH_SIZE ||
      !pageInfo?.hasNextPage ||
      batch * SCHEDULE_BATCH_SIZE >= (pageInfo.total || Infinity);
    if (exhausted || ranked.length > page * perPage) {
      complete = exhausted;
      break;
    }
  }

  const totalPages = Math.max(1, Math.ceil(ranked.length / perPage));
  const currentPage = Math.min(page, totalPages);
  const offset = (currentPage - 1) * perPage;
  return {
    results: ranked.slice(offset, offset + perPage),
    currentPage,
    totalPages,
    totalResults: ranked.length,
    isTotalExact: complete,
    hasNextPage: currentPage < totalPages,
  };
}
