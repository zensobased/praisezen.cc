import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readLocalBookmarks, writeLocalBookmarks } from '../bookmarks';
import { recordWatchEvent, syncListProgress } from '../watchEvents';

describe('Local watchlist settings', () => {
  beforeEach(() => {
    const data = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => data.set(key, value),
    });
    writeLocalBookmarks([
      {
        id: 42,
        title: 'Example',
        image: '',
        status: 'PLANNING',
        total_episodes: 1,
      },
    ]);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('keeps ordinary history when automatic status changes are disabled', () => {
    localStorage.setItem(
      'aniraku:settings',
      JSON.stringify({ settings: { autoSync: false } }),
    );
    expect(recordWatchEvent('42', { number: 1 })).toBe(true);
    syncListProgress('42', 1, 100);
    expect(readLocalBookmarks()[0].status).toBe('PLANNING');
  });
  it('waits for the chosen threshold before marking completion', () => {
    localStorage.setItem(
      'aniraku:settings',
      JSON.stringify({ settings: { syncThreshold: 90 } }),
    );
    recordWatchEvent('42', { number: 1 });
    syncListProgress('42', 1, 89);
    expect(readLocalBookmarks()[0].status).toBe('CURRENT');
    syncListProgress('42', 1, 90);
    expect(readLocalBookmarks()[0].status).toBe('COMPLETED');
  });
  it('respects paused history during playback', () => {
    localStorage.setItem(
      'aniraku:watching',
      JSON.stringify({ historyPaused: true }),
    );
    expect(recordWatchEvent('42', { number: 1 })).toBe(false);
    syncListProgress('42', 1, 100);
    expect(readLocalBookmarks()[0].status).toBe('PLANNING');
  });
});
