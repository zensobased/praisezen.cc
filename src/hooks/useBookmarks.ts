import { useCallback, useSyncExternalStore } from 'react';
import {
  LEGACY_BOOKMARKS_KEY,
  BOOKMARKS_KEY,
  type BookmarkEntry,
  readLocalBookmarks,
  subscribeToBookmarks,
  writeLocalBookmarks,
} from '../lib/bookmarks';
import { statusForNewBookmark, type ListStatus } from '../lib/listStatus';

// useBookmarks — local-only bookmark store.
// Bookmarks live in `aniraku:bookmarks` on this device. No sign-in, no server.

const listeners = new Set<() => void>();

let started = false;
let storeBookmarks: BookmarkEntry[] = [];

function publish(): void {
  listeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // one broken subscriber must not break the rest
    }
  });
}

function refreshLocal(): void {
  storeBookmarks = readLocalBookmarks();
  publish();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function startStore(): void {
  if (started) return;
  started = true;
  storeBookmarks = readLocalBookmarks();

  if (typeof window !== 'undefined') {
    window.addEventListener('storage', (event) => {
      if (
        event.key === null ||
        event.key === BOOKMARKS_KEY ||
        event.key === LEGACY_BOOKMARKS_KEY
      ) {
        refreshLocal();
      }
    });
    subscribeToBookmarks(() => refreshLocal());
  }
}

export interface ToggleableBookmark {
  id: number | string;
  title?: string;
  image?: string;
}

export interface UseBookmarksResult {
  bookmarks: BookmarkEntry[];
  /** Always null — kept for call-site compatibility. */
  userId: string | null;
  isBookmarked: (id: number | string) => boolean;
  toggleBookmark: (entry: ToggleableBookmark) => Promise<void>;
  setListStatus: (
    entry: ToggleableBookmark,
    status: ListStatus,
    totalEpisodes?: number | null,
  ) => Promise<void>;
}

export function useBookmarks(): UseBookmarksResult {
  startStore();
  const bookmarks = useSyncExternalStore(subscribe, () => storeBookmarks);

  const isBookmarked = useCallback(
    (id: number | string): boolean => {
      const numericId = Number(id);
      return storeBookmarks.some((entry) => entry.id === numericId);
    },
    // recompute identity per snapshot via `bookmarks` reference
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bookmarks],
  );

  const toggleBookmark = useCallback(
    async (entry: ToggleableBookmark): Promise<void> => {
      startStore();
      const numericId = Number(entry.id);
      if (!Number.isFinite(numericId) || numericId <= 0) return;

      const exists = storeBookmarks.some((row) => row.id === numericId);
      const next = exists
        ? storeBookmarks.filter((row) => row.id !== numericId)
        : [
            ...storeBookmarks,
            {
              id: numericId,
              title: entry.title ?? '',
              image: entry.image ?? '',
              added_at: Date.now(),
              status: statusForNewBookmark(),
            },
          ];

      storeBookmarks = next;
      writeLocalBookmarks(next);
      publish();
    },
    [],
  );

  const setListStatus = useCallback(
    async (
      entry: ToggleableBookmark,
      status: ListStatus,
      totalEpisodes?: number | null,
    ): Promise<void> => {
      startStore();
      const numericId = Number(entry.id);
      if (!Number.isFinite(numericId) || numericId <= 0) return;

      const existing = storeBookmarks.find((row) => row.id === numericId);
      const next: BookmarkEntry[] = existing
        ? storeBookmarks.map((row) =>
            row.id === numericId
              ? {
                  ...row,
                  status,
                  total_episodes:
                    row.total_episodes ?? totalEpisodes ?? null,
                }
              : row,
          )
        : [
            ...storeBookmarks,
            {
              id: numericId,
              title: entry.title ?? '',
              image: entry.image ?? '',
              added_at: Date.now(),
              status,
              total_episodes: totalEpisodes ?? null,
            },
          ];

      storeBookmarks = next;
      writeLocalBookmarks(next);
      publish();
    },
    [],
  );

  return { bookmarks, userId: null, isBookmarked, toggleBookmark, setListStatus };
}

export default useBookmarks;
