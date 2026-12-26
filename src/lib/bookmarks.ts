import { normalizeListStatus, type ListStatus } from './listStatus';

export type { ListStatus } from './listStatus';

export const BOOKMARKS_KEY = 'aniraku:bookmarks';
export const LEGACY_BOOKMARKS_KEY = 'aniraku-bookmarks';

/** Window event broadcast on local bookmark writes. */
export const BOOKMARKS_EVENT = 'aniraku:bookmarks-changed';

export function publishBookmarks(detail?: { type?: string }): void {
  try {
    window.dispatchEvent(new CustomEvent(BOOKMARKS_EVENT, { detail }));
  } catch {
    // window unavailable (SSR/test) — nothing to notify
  }
}

/** Local (same-tab CustomEvent) + cross-tab `storage` subscription. */
export function subscribeToBookmarks(listener: () => void): () => void {
  const handleChange = () => listener();
  const handleStorage = (event: StorageEvent) => {
    if (
      event.key === null ||
      event.key === BOOKMARKS_KEY ||
      event.key === LEGACY_BOOKMARKS_KEY
    ) {
      listener();
    }
  };
  window.addEventListener(BOOKMARKS_EVENT, handleChange);
  window.addEventListener('storage', handleStorage);
  return () => {
    window.removeEventListener(BOOKMARKS_EVENT, handleChange);
    window.removeEventListener('storage', handleStorage);
  };
}

export interface BookmarkEntry {
  id: number;
  title: string;
  image: string;
  added_at?: number;
  status?: ListStatus | null;
  total_episodes?: number | null;
}

function readArray<T>(key: string): T[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeBookmarksLocal(list: BookmarkEntry[]): void {
  try {
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(list));
  } catch {
    // storage unavailable
  }
  publishBookmarks();
}

const toBookmark = (raw: unknown): BookmarkEntry | null => {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  const id = Number(item.id ?? item.anime_id);
  if (!Number.isFinite(id) || id <= 0) return null;
  const total =
    item.total_episodes ?? item.totalEpisodes ?? item.episodes ?? null;
  return {
    id,
    title: String(item.title ?? ''),
    image: String(item.image ?? ''),
    added_at: typeof item.added_at === 'number' ? item.added_at : undefined,
    status: normalizeListStatus(item.status),
    total_episodes:
      total === null || total === undefined || Number.isNaN(Number(total))
        ? null
        : Math.max(0, Math.floor(Number(total))),
  };
};

/** Union of `aniraku:bookmarks` and legacy `aniraku-bookmarks`. */
export function readLocalBookmarks(): BookmarkEntry[] {
  const byId = new Map<number, BookmarkEntry>();
  for (const raw of readArray<unknown>(LEGACY_BOOKMARKS_KEY)) {
    const entry = toBookmark(raw);
    if (entry) byId.set(entry.id, entry);
  }
  for (const raw of readArray<unknown>(BOOKMARKS_KEY)) {
    const entry = toBookmark(raw);
    if (entry) byId.set(entry.id, entry);
  }
  return [...byId.values()];
}

export function writeLocalBookmarks(list: BookmarkEntry[]): void {
  writeBookmarksLocal(list);
}
