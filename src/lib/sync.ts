// Local-only data helpers. Zen has no sign-in or cloud sync: bookmarks,
// history and preferences live in this browser on this device. The exports
// below keep the existing call sites working while every server path is a
// local no-op.

import {
  type HistoryRow,
  readLocalHistoryRows,
} from './watchHistory';
import {
  normalizeListStatus,
  type ListStatus,
} from './listStatus';

export type { ListStatus } from './listStatus';

// Session bridge: there is no session. Listeners always receive null.
type SessionListener = (userId: string | null) => void;

export async function getSessionUserId(): Promise<string | null> {
  return null;
}

export function subscribeToSession(listener: SessionListener): () => void {
  try {
    listener(null);
  } catch {
    // ignore listener errors
  }
  return () => {};
}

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
    added_at:
      typeof item.added_at === 'number' ? item.added_at : undefined,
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

// Server-shaped helpers kept as local no-ops for existing call sites.
export async function fetchServerBookmarks(
  _userId: string,
): Promise<BookmarkEntry[]> {
  return [];
}

export async function mergeBookmarksOnLogin(
  _userId?: string,
): Promise<BookmarkEntry[]> {
  return readLocalBookmarks();
}

export async function ensureBookmarksMerged(
  _userId?: string,
): Promise<BookmarkEntry[]> {
  return readLocalBookmarks();
}

export async function refreshLocalBookmarks(): Promise<BookmarkEntry[]> {
  return readLocalBookmarks();
}

export async function upsertBookmarkRow(
  _userId: string,
  _entry: BookmarkEntry,
): Promise<void> {}

export async function setBookmarkStatus(
  _userId: string,
  _id: number,
  _status: ListStatus,
): Promise<void> {}

export async function deleteBookmarkRow(
  _userId: string,
  _id: number,
): Promise<void> {}

export async function healBookmarkStatuses(
  _userId?: string,
): Promise<{ fixed: number }> {
  return { fixed: 0 };
}

export const rowFingerprint = (row: HistoryRow): string =>
  `${row.anime_id}:${row.episode_number}:${row.progress}:${row.duration}:${row.timestamp}`;

export async function fetchServerHistoryRows(
  _userId: string,
): Promise<HistoryRow[]> {
  return [];
}

export async function upsertHistoryRows(
  _userId: string,
  _rows: HistoryRow[],
): Promise<void> {}

export async function mergeHistoryOnLogin(_userId: string): Promise<void> {}

export async function publishHistoryNow(_userId?: string): Promise<void> {}

export function forgetSyncedAnime(_animeId: string | number): void {}

export function forgetSyncedEpisode(
  _animeId: string | number,
  _episodeNumber: number,
): void {}

export function ensureDataSync(_userId: string | null): void {}

export const NOTIFICATIONS_READ_KEY = 'aniraku:notifications-read';
export const EPISODE_TRACK_KEY = 'aniraku:episode-track';

export interface NotificationItem {
  id: string;
  type: string;
  message: string;
  animeId: number | null;
  createdAt: string | null;
  read: boolean;
}

export function getNotifications(): NotificationItem[] {
  return [];
}

export function subscribeNotifications(
  _listener: (items: NotificationItem[]) => void,
): () => void {
  return () => {};
}

export async function fetchNotifications(): Promise<NotificationItem[]> {
  return [];
}

export async function refreshNotifications(): Promise<void> {}

export function readNotificationReadIds(): Set<string> {
  return new Set();
}

export function markNotificationRead(_id: string): Set<string> {
  return new Set();
}

export function markAllNotificationsRead(_ids: string[]): Set<string> {
  return new Set();
}

export async function runNewEpisodeNotifications(): Promise<void> {}

// Keep the local history reader referenced so this module stays the single
// place callers look for local history helpers.
export { readLocalHistoryRows };
