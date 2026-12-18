import { describe, expect, it } from 'vitest';
import {
  combineServerPools,
  mapAniPmSeries,
  mapXxikuSources,
  mergeExtraServers,
} from '../extraServers';

const urls = (rows: any[]) => rows.map((row) => row.sources[0].url);

describe('mapXxikuSources', () => {
  it('maps online anime and video embeds, skipping down and duplicate URLs', () => {
    const rows = mapXxikuSources(
      {
        ok: true,
        sources: [
          { name: 'MAIN 1', kind: 'anime', status: 'slow', url: 'https://a.example/e' },
          { name: 'MAIN 2', kind: 'anime', status: 'down', url: 'https://dead.example/e' },
          { name: 'MAIN 3', kind: 'anime', status: 'online', url: 'https://a.example/e' },
          { name: 'Server 1', kind: 'video', status: 'slow', url: 'https://v.example/e' },
          { name: 'Server 2', kind: 'video', status: 'slow', url: 'http://insecure.example/e' },
        ],
      },
      'sub',
    );
    expect(rows.map((row) => row.name)).toEqual([
      'XXIKU Anime 1',
      'XXIKU Video 1',
    ]);
    expect(rows[0]).toMatchObject({
      provider: 'xxiku',
      lang: 'sub',
      sourceType: 'embed',
      sources: [{ url: 'https://a.example/e', type: 'embed' }],
    });
  });

  it('skips URLs excluded from the sub response', () => {
    const rows = mapXxikuSources(
      {
        ok: true,
        sources: [
          { name: 'MAIN 1', kind: 'anime', status: 'slow', url: 'https://same.example/e' },
          { name: 'MAIN 2', kind: 'anime', status: 'slow', url: 'https://dub.example/e' },
          { name: 'MAIN 3', kind: 'anime', status: 'slow', url: 'https://same.example/e' },
        ],
      },
      'dub',
      new Set(['https://same.example/e']),
    );
    expect(urls(rows)).toEqual(['https://dub.example/e']);
    expect(rows[0].name).toBe('XXIKU Anime 1');
  });

  it('returns nothing for an error or missing payload', () => {
    expect(mapXxikuSources(null, 'dub')).toEqual([]);
    expect(mapXxikuSources({ ok: false, sources: [] }, 'sub')).toEqual([]);
  });
});

describe('mapAniPmSeries', () => {
  const series = {
    data: {
      episodeList: [
        {
          number: 1,
          available: { sub: true, dub: false },
          embed: { sub: 'https://ani.pm/embed/ani/16498/1/sub' },
        },
        {
          number: 2,
          available: { sub: true, dub: true },
          embed: {
            sub: 'https://ani.pm/embed/ani/16498/2/sub',
            dub: 'https://ani.pm/embed/ani/16498/2/dub',
          },
        },
      ],
    },
  };

  it('returns only available languages for the requested episode', () => {
    expect(mapAniPmSeries(series, 16498, 1)).toEqual({
      sub: [
        expect.objectContaining({
          name: 'ani.pm',
          provider: 'anipm',
          lang: 'sub',
          sourceType: 'embed',
        }),
      ],
      dub: [],
    });
    const ep2 = mapAniPmSeries(series, 16498, 2);
    expect(ep2.sub).toHaveLength(1);
    expect(ep2.dub).toHaveLength(1);
    expect(ep2.dub[0].sources[0].url).toBe(
      'https://ani.pm/embed/ani/16498/2/dub',
    );
  });

  it('returns empty pools when the episode is missing', () => {
    expect(mapAniPmSeries(series, 16498, 99)).toEqual({ sub: [], dub: [] });
    expect(mapAniPmSeries(null, 16498, 1)).toEqual({ sub: [], dub: [] });
  });
});

describe('mergeExtraServers', () => {
  it('appends extras after backend rows and drops duplicate names', () => {
    const merged = mergeExtraServers(
      [{ name: 'Anmitsu' }],
      [{ name: 'Anmitsu' }, { name: 'XXIKU Anime 1' }, { name: 'ani.pm' }],
    );
    expect(merged.map((row) => row.name)).toEqual([
      'Anmitsu',
      'XXIKU Anime 1',
      'ani.pm',
    ]);
  });
});

describe('combineServerPools', () => {
  const row = (name: string, url: string) => ({
    name,
    provider: 'xxiku',
    sources: [{ url, type: 'embed' }],
  });
  const extras = {
    sub: [row('XXIKU Anime 1', 'https://sub.example/e')],
    dub: [],
    xxikuDub: [row('XXIKU Anime 1', 'https://dub.example/e')],
  };

  it('does not add XXIKU dub rows when there is no verified dub', () => {
    const pools = combineServerPools(
      [row('Backend Sub', 'https://backend.example/e')],
      [],
      extras,
    );
    expect(pools.dub).toEqual([]);
    expect(pools.sub.map((r) => r.name)).toEqual([
      'Backend Sub',
      'XXIKU Anime 1',
    ]);
  });

  it('adds XXIKU dub rows when the backend already has a dub', () => {
    const pools = combineServerPools(
      [row('Backend Sub', 'https://backend.example/e')],
      [row('Backend Dub', 'https://backend.example/dub')],
      extras,
    );
    expect(pools.dub.map((r) => r.name)).toEqual([
      'Backend Dub',
      'XXIKU Anime 1',
    ]);
    expect(urls(pools.dub)).toEqual([
      'https://backend.example/dub',
      'https://dub.example/e',
    ]);
  });

  it('adds XXIKU dub rows when ani.pm verified a dub', () => {
    const pools = combineServerPools([], [], {
      ...extras,
      dub: [row('ani.pm', 'https://ani.pm/embed/ani/1/1/dub')],
    });
    expect(pools.dub.map((r) => r.name)).toEqual(['ani.pm', 'XXIKU Anime 1']);
  });
});
