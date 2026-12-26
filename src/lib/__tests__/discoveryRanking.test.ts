import { describe, expect, it, vi } from 'vitest';
import {
  rankTrending,
  recentEpisodePage,
  SCHEDULE_BATCH_SIZE,
} from '../discoveryRanking';
import {
  fetchAdvancedSearch,
  fetchRecentEpisodes,
  fetchTrendingAnime,
} from '../../hooks/useApi';

const post = vi.hoisted(() => {
  vi.stubGlobal('sessionStorage', { getItem: () => null, setItem: () => {} });
  return vi.fn();
});
vi.mock('axios', () => ({ default: { create: () => ({ post }) } }));

const now = Math.floor(Date.now() / 300_000) * 300;
const title = (id: number, popularity = 1000, trending = 5) => ({
  id,
  title: { english: 'Title ' + id },
  popularity,
  trending,
});
const release = (
  id: number,
  hours: number,
  popularity = 1000,
  trending = 5,
  episode = 1,
) => ({
  media: title(id, popularity, trending),
  airingAt: now - hours * 3600,
  episode,
});

describe('trending anime', () => {
  it('balances broad appeal with current interest without changing the source list', () => {
    const titles = [
      title(1, 800, 120),
      title(2, 50000, 90),
      title(3, 100000, 1),
    ];
    expect(rankTrending(titles).map((t) => t.id)).toEqual([2, 3, 1]);
    expect(titles.map((t) => t.id)).toEqual([1, 2, 3]);
    expect(rankTrending([title(1, 50000, 0), title(2, 30000, 250)])[0].id).toBe(
      2,
    );
  });

  it('preserves the original order when both metrics are missing', () => {
    const unknown = [
      { popularity: null, id: 2 },
      { trending: null, id: 1 },
    ];
    expect(rankTrending(unknown)).toEqual(unknown);
  });

  it('shares a ranked batch between pages and respects season and year', async () => {
    const media = Array.from({ length: 42 }, (_, i) => title(i + 1, 1000, 15));
    media[32] = title(33, 85000, 14);
    post.mockResolvedValueOnce({
      data: {
        data: {
          Page: {
            media,
            pageInfo: { total: 42, currentPage: 1, hasNextPage: false },
          },
        },
      },
    });
    const filters = { season: 'FALL', year: '2026' };
    const first = await fetchTrendingAnime(1, 21, filters);
    const second = await fetchTrendingAnime(2, 21, filters);
    expect(post).toHaveBeenCalledTimes(1);
    const { query, variables } = post.mock.calls[0][1];
    expect(query).toContain('trending');
    expect(variables).toMatchObject({
      season: 'FALL',
      seasonYear: 2026,
      isAdult: false,
      perPage: 42,
      page: 1,
      sort: ['TRENDING_DESC', 'POPULARITY_DESC'],
    });
    expect(first.results[0].id).toBe('33');
    expect(first.hasNextPage).toBe(true);
    expect(second).toMatchObject({
      currentPage: 2,
      hasNextPage: false,
      totalPages: 2,
    });
    expect(
      new Set([...first.results, ...second.results].map((t) => t.id)).size,
    ).toBe(42);
  });

  it('leaves explicit non-trending search sorts alone', async () => {
    const media = [title(1), title(2, 100000, 100)];
    post.mockResolvedValueOnce({
      data: {
        data: {
          Page: { media, pageInfo: { total: 4, currentPage: 2, lastPage: 2 } },
        },
      },
    });
    const result = await fetchAdvancedSearch('', 2, 2, {
      sort: ['SCORE_DESC'],
    });
    expect(post.mock.calls.at(-1)?.[1].variables).toMatchObject({
      perPage: 2,
      page: 2,
      sort: ['SCORE_DESC'],
    });
    expect(result.results[0].id).toBe('1');
  });
});

describe('latest episodes', () => {
  it('promotes recent hits while letting fresh releases outrank week-old hits', async () => {
    const airingSchedules = [
      release(1, 1),
      release(2, 14, 55000, 180),
      release(3, 168, 100000, 180),
    ];
    post.mockResolvedValueOnce({
      data: {
        data: {
          Page: {
            airingSchedules,
            pageInfo: { total: 5000, hasNextPage: true },
          },
        },
      },
    });
    const result = await fetchRecentEpisodes(1, 10);
    expect(result.results.map((t) => t.id)).toEqual(['2', '1', '3']);
    expect(result.results[0]).toMatchObject({
      latestEpisode: 1,
      latestAiredAt: airingSchedules[1].airingAt,
    });
    expect(result).toMatchObject({
      totalPages: 1,
      hasNextPage: false,
      totalResults: 3,
      isTotalExact: true,
    });
    expect(post.mock.calls.at(-1)?.[1].query).toContain('popularity trending');
  });

  it('keeps only the newest episode per title, skipping unavailable and future entries', async () => {
    const rows = [
      release(1, 12, 100, 3, 1),
      release(1, 2, 100, 3, 2),
      release(1, 2, 100, 3, 3),
      release(2, -1),
      release(3, 800),
      release(4, 1, 0, 0, 0),
      { ...release(5, 2), media: { ...title(5), isAdult: true } },
      { ...release(6, 2), media: { ...title(6), title: { english: '' } } },
    ];
    const result = await recentEpisodePage(1, 10, now, async () => ({
      airingSchedules: rows,
    }));
    expect(result.results).toEqual([rows[2]]);
  });

  it('fills pages across batch boundaries without skipping or repeating titles', async () => {
    const rows = Array.from({ length: SCHEDULE_BATCH_SIZE }, (_, i) =>
      release(i + 1, i + 1),
    );
    const fetchBatch = vi.fn(async (batch: number) => ({
      airingSchedules:
        batch === 1 ? rows : [release(1, 51), release(51, 52), release(52, 53)],
      pageInfo: { hasNextPage: true, total: 5000 },
    }));
    const first = await recentEpisodePage(1, 12, now, fetchBatch);
    expect(fetchBatch).toHaveBeenCalledTimes(1);
    expect(first.hasNextPage).toBe(true);
    expect(first.isTotalExact).toBe(false);
    const last = await recentEpisodePage(5, 12, now, fetchBatch);
    expect(last.results.map((r) => r.media.id)).toEqual([49, 50, 51, 52]);
    expect(last).toMatchObject({
      totalPages: 5,
      hasNextPage: false,
      totalResults: 52,
    });
    const beyond = await recentEpisodePage(20, 12, now, fetchBatch);
    expect(beyond.currentPage).toBe(5);
  });
});
