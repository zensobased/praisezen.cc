import { supabase } from './supabase';
import { fetchAnimeEpisodes, anilistQuery } from '../hooks/useApi';
import { API_BASE, backendGetTarget, canUseBackendPost } from './apiBase';
import { showEpisodeAlert } from './webNotifications';
import {
  type HistoryRow,
  healUnifiedHistory,
  historyRowKey,
  historyRowEquals,
  readLocalHistoryRows,
  mergeHistoryRow,
  reconcileLocalHistory,
  publishWatchHistory,
  purgeUnplayedSelectionsLocal,
  removeEpisodeFromServer,
  LOCAL_HISTORY_KEYS,
} from './watchHistory';

// Data-sync layer: bookmarks, watch history, and notifications.
//
//  - Session bridge via `supabase.auth` only (no auth hook import); this
//    module keeps its own user state.
//  - bookmarks          → table `bookmarks`,    LS `aniraku:bookmarks`
//                         (+ legacy `aniraku-bookmarks` merged on login)
//  - watch_history      → throttled 10s diff-upsert engine + merge-on-login
//  - notifications      → backend API `${API_BASE}/api/v1/notifications`
//                         (Bearer fetch, 30s session poll, PUT
//                         `/notifications/{id}/read`; server `read` column
//                         is the authority — the LS key
//                         `aniraku:notifications-read` is retired and no
//                         longer read/written here), plus the new-episode
//                         insert loop with LS tracker
//
// Every network call is best-effort: the client may be a placeholder when
// VITE_SUPABASE_* is unset, so all paths swallow errors and local-first UX
// keeps working.

// Session bridge (supabase.auth.getSession / onAuthStateChange)

type SessionListener = (userId: string | null) => void;

let bridgeStarted = false;
let currentUserId: string | null = null;
const sessionListeners = new Set<SessionListener>();

function setUserId(next: string | null): void {
  if (currentUserId === next) return;
  currentUserId = next;
  if (!next) {
    // fresh login later must re-run the merges
    mergedBookmarksUsers.clear();
    mergedHistoryUsers.clear();
  }
  sessionListeners.forEach((listener) => {
    try {
      listener(next);
    } catch {
      // a broken listener must not break the bridge
    }
  });
}

function startBridge(): void {
  if (bridgeStarted) return;
  bridgeStarted = true;
  supabase.auth
    .getSession()
    .then(({ data }) => setUserId(data.session?.user?.id ?? null))
    .catch(() => {});
  try {
    supabase.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user?.id ?? null);
    });
  } catch {
    // client unavailable — bridge stays idle
  }
}

/** Current Supabase user id (also refreshed opportunistically). */
export async function getSessionUserId(): Promise<string | null> {
  startBridge();
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.user?.id ?? currentUserId;
  } catch {
    return currentUserId;
  }
}

/**
 * Subscribe to session changes; the listener fires immediately with the
 * last-known id. Safe to call from any component (auth-hook free).
 */
export function subscribeToSession(listener: SessionListener): () => void {
  startBridge();
  sessionListeners.add(listener);
  try {
    listener(currentUserId);
  } catch {
    // ignore listener errors
  }
  return () => {
    sessionListeners.delete(listener);
  };
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

// Bookmarks: local store plus server passthrough.

import {
  normalizeListStatus,
  deriveStatusAfterWatch,
  statusForNewBookmark,
  type ListStatus,
} from './listStatus';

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
  /**
   * List status (hidden bookmark mechanism). Null when the row predates
   * the status column / import-saved statuses — call sites fall back to
   * the legacy watching/completed derivation.
   */
  status?: ListStatus | null;
  /** Known episode total, when seen (drives auto-COMPLETED). */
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

/** Union of `aniraku:bookmarks` and legacy `aniraku-bookmarks` (aniraku: key takes precedence). */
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

/** Server rows for `bookmarks` (RLS-scoped by user_id). */
export async function fetchServerBookmarks(
  userId: string,
): Promise<BookmarkEntry[]> {
  // `status` / `total_episodes` columns postdate older projects: select
  // them optimistically and retry without them when the schema lacks them.
  const withStatus = 'anime_id,title,image,added_at,status,total_episodes';
  const legacy = 'anime_id,title,image,added_at';
  try {
    const attempt = async (columns: string) =>
      supabase.from('bookmarks').select(columns).eq('user_id', userId).limit(2000);
    let { data, error } = await attempt(withStatus);
    if (error && isMissingColumnError(error)) {
      ({ data, error } = await attempt(legacy));
    }
    if (error || !data) return [];
    const rows = data as unknown as Array<Record<string, unknown>>;
    return rows
      .map((row) => toBookmark({ ...row, id: row['anime_id'] }))
      .filter((row): row is BookmarkEntry => row !== null);
  } catch {
    return [];
  }
}

/** PostgREST "column does not exist" shape (schema predates a column). */
function isMissingColumnError(error: unknown): boolean {
  const code = (error as { code?: unknown })?.code;
  if (code === '42703') return true;
  const message = String((error as { message?: unknown })?.message ?? '');
  return /column .* does not exist/i.test(message);
}

const mergedBookmarksUsers = new Set<string>();

/**
 * Merge-on-login: read cloud, upsert the local-only rows (from
 * `aniraku:bookmarks` and `aniraku-bookmarks`), then store the union
 * locally. Runs once per user per session.
 */
export async function mergeBookmarksOnLogin(
  userId: string,
): Promise<BookmarkEntry[]> {
  const cloud = await fetchServerBookmarks(userId);
  const local = readLocalBookmarks();
  const cloudIds = new Set(cloud.map((entry) => entry.id));
  const localOnly = local.filter((entry) => !cloudIds.has(entry.id));

  if (localOnly.length) {
    try {
      await supabase.from('bookmarks').upsert(
        localOnly.map((entry) => ({
          user_id: userId,
          anime_id: entry.id,
          title: entry.title || '',
          image: entry.image || '',
          added_at: entry.added_at ?? Date.now(),
          // New local rows land as PLANNING unless a status is known;
          // the column may not exist yet — a missing-column failure must
          // not break the merge (union still lands locally below).
          status: entry.status ?? statusForNewBookmark(),
          total_episodes: entry.total_episodes ?? null,
        })),
        { onConflict: 'user_id,anime_id' },
      );
    } catch {
      // cloud unreachable — union still lands locally below
    }
  }

  const union = [...cloud, ...localOnly];
  writeLocalBookmarks(union);
  mergedBookmarksUsers.add(userId);
  return union;
}

/** Idempotent wrapper (first call per session does the merge). */
export async function ensureBookmarksMerged(
  userId: string,
): Promise<BookmarkEntry[]> {
  if (mergedBookmarksUsers.has(userId)) return readLocalBookmarks();
  return mergeBookmarksOnLogin(userId);
}

/**
 * Adopt the server bookmark truth into the local mirror — statuses,
 * totals and titles as import just wrote them — so later watch
 * derivations and exports build on import state instead of clobbering
 * it with stale pre-import values. Local-only rows (never uploaded,
 * e.g. toggled offline) are preserved and pushed up. Always publishes,
 * so the bookmark UI refreshes. No-op for guests (LS is the truth).
 */
export async function refreshLocalBookmarks(
  userId?: string | null,
): Promise<BookmarkEntry[]> {
  const uid = userId ?? (await getSessionUserId().catch(() => null));
  if (!uid) {
    publishBookmarks({ type: 'refresh' });
    return readLocalBookmarks();
  }
  try {
    const cloud = await fetchServerBookmarks(uid);
    const cloudIds = new Set(cloud.map((entry) => entry.id));
    const local = readLocalBookmarks();
    const localOnly = local.filter((entry) => !cloudIds.has(entry.id));
    if (localOnly.length) {
      await Promise.allSettled(
        localOnly.map((entry) => upsertBookmarkRow(uid, entry)),
      );
    }
    const union = [...cloud, ...localOnly];
    writeLocalBookmarks(union);
    mergedBookmarksUsers.add(uid);
    return union;
  } catch {
    publishBookmarks({ type: 'refresh' });
    return readLocalBookmarks();
  }
}

/** Authed add — LS optimistic write happens in the hook; this is the passthrough. */
export async function upsertBookmarkRow(
  userId: string,
  entry: BookmarkEntry,
): Promise<void> {
  const payload: Record<string, unknown> = {
    user_id: userId,
    anime_id: entry.id,
    title: entry.title || '',
    image: entry.image || '',
    added_at: entry.added_at ?? Date.now(),
  };
  // Status columns postdate older projects: try with them, fall back to
  // the legacy shape when the schema lacks them.
  const withStatus = {
    ...payload,
    status: entry.status ?? statusForNewBookmark(),
    total_episodes: entry.total_episodes ?? null,
  };
  try {
    const first = await supabase
      .from('bookmarks')
      .upsert(withStatus, { onConflict: 'user_id,anime_id' });
    if (first.error && isMissingColumnError(first.error)) {
      await supabase
        .from('bookmarks')
        .upsert(payload, { onConflict: 'user_id,anime_id' });
    }
  } catch {
    // keep the local mirror usable when the cloud request is unavailable
  }
}

/**
 * Persist a list-status transition (watch-event auto-advance or explicit
 * user action). Updates the local union optimistically, then the server
 * row (title/image/total preserved). No-op for guests (LS is the truth).
 */
export async function setBookmarkStatus(
  userId: string | null,
  animeId: number,
  status: ListStatus,
  totalEpisodes?: number | null,
): Promise<void> {
  if (!Number.isFinite(animeId) || animeId <= 0) return;
  const local = readLocalBookmarks();
  const existing = local.find((entry) => entry.id === animeId);
  if (!existing) return; // only bookmarked titles carry a status
  if (existing.status === status) return;
  const next = local.map((entry) =>
    entry.id === animeId
      ? {
          ...entry,
          status,
          total_episodes:
            totalEpisodes ?? entry.total_episodes ?? null,
        }
      : entry,
  );
  writeLocalBookmarks(next);
  if (!userId) return;
  try {
    await upsertBookmarkRow(userId, next.find((entry) => entry.id === animeId)!);
  } catch {
    // local status already applied; cloud sync retries on next merge
  }
}

export async function deleteBookmarkRow(
  userId: string,
  animeId: number,
): Promise<void> {
  try {
    await supabase
      .from('bookmarks')
      .delete()
      .eq('user_id', userId)
      .eq('anime_id', animeId);
  } catch {
    // ditto
  }
}

const bookmarkHealRanFor = new Set<string>();

/**
 * Repair false-COMPLETED bookmarks (once per session scope).
 *
 * Root cause fixed alongside this: watch events used to derive the series
 * total from the LOADED episode-list length, so 6 aired of 12 derived
 * COMPLETED at 6 watched and persisted `total_episodes: 6`, which was wrong.
 * This pass re-verifies every COMPLETED row against the authoritative AniList
 * total (bulked ≤50 ids/request via `anilistBatchDetail`) and local watch
 * evidence, demoting only the corrupt signature:
 *   local watched > 0 AND watched < authoritative AND stored ≤ watched.
 * Rows with no/low local watches and a sane stored total are never touched.
 * Stored totals below the authoritative value
 * are repaired monotonically. Best-effort; guests heal LS-only.
 */
export async function healBookmarkStatuses(
  force = false,
): Promise<{ checked: number; fixed: number }> {
  const summary = { checked: 0, fixed: 0 };
  let uid: string | null;
  try {
    uid = await getSessionUserId();
  } catch {
    uid = null;
  }
  const scope = uid ?? 'guest';
  if (!force && bookmarkHealRanFor.has(scope)) return summary;
  bookmarkHealRanFor.add(scope);

  try {
    const bookmarks = readLocalBookmarks();
    const candidates = bookmarks.filter((b) => b.status === 'COMPLETED');
    if (!candidates.length) return summary;
    summary.checked = candidates.length;

    let watched: Record<string, Array<{ number?: unknown }>> = {};
    try {
      watched =
        JSON.parse(
          localStorage.getItem(LOCAL_HISTORY_KEYS.WATCHED_EPISODES) || '{}',
        ) || {};
    } catch {
      watched = {};
    }

    const changed: BookmarkEntry[] = [];
    for (let i = 0; i < candidates.length; i += 50) {
      const chunk = candidates.slice(i, i + 50);
      if (i > 0) await sleepMs(2500); // gentle on the official API (main)
      let detail: Record<string, { episodes: number | null } | null> = {};
      try {
        detail = await anilistBatchDetail(chunk.map((b) => b.id));
      } catch {
        continue;
      }
      for (const entry of chunk) {
        const media = detail[entry.id];
        const authoritative =
          media && Number.isFinite(Number(media.episodes))
            ? Math.floor(Number(media.episodes))
            : 0;
        if (!(authoritative > 0)) continue; // unknown total — unverifiable
        const list = Array.isArray(watched[String(entry.id)])
          ? watched[String(entry.id)]
          : [];
        const seen = new Set<number>();
        for (const ep of list) {
          const n = Math.floor(Number((ep as { number?: unknown })?.number));
          if (Number.isFinite(n) && n > 0) seen.add(n);
        }
        const watchedCount = seen.size;
        const stored = Math.max(
          0,
          Math.floor(Number(entry.total_episodes ?? 0)) || 0,
        );
        let dirty = false;
        if (authoritative > stored) {
          entry.total_episodes = authoritative;
          dirty = true;
        }
        // Corrupt signature: locally watched some but fewer than the real
        // total, while the stored total was at/below what was watched
        // (i.e. derived from a truncated list) → back to Watching.
        if (
          watchedCount > 0 &&
          watchedCount < authoritative &&
          stored <= watchedCount
        ) {
          entry.status = deriveStatusAfterWatch({
            previous: null,
            watchedCount,
            total: authoritative,
          });
          dirty = true;
        }
        if (dirty) {
          changed.push({ ...entry });
          summary.fixed += 1;
        }
      }
    }

    if (changed.length) {
      writeLocalBookmarks(bookmarks);
      if (uid) {
        for (const entry of changed) {
          try {
            await upsertBookmarkRow(uid, entry);
          } catch {
            // local repair already applied; cloud retries on next merge
          }
        }
      }
    }
  } catch {
    // best-effort — bookmarks stay as they were
  }
  return summary;
}

// Watch history — server transport + merge-on-login + throttled upserts

const HISTORY_SYNC_INTERVAL_MS = 10000; // Aniraku's save cadence (10 ticks/s)
const UPsert_CHUNK = 100;

const mergedHistoryUsers = new Set<string>();
let historySyncTimer: ReturnType<typeof setInterval> | null = null;
let historySyncUser: string | null = null;
// Last synced row per key — compared with tolerant `historyRowEquals`
// (duration ±2s) so reconstructed durations don't cause an upload loop.
const syncedRows = new Map<string, HistoryRow>();

/** Debug fingerprint (progress|duration|timestamp|title|image). */
export const rowFingerprint = (row: HistoryRow): string =>
  `${row.progress}|${row.duration}|${row.timestamp}|${row.anime_title}|${row.anime_image}`;

/** Full server history for the user (single page — table is per-account). */
export async function fetchServerHistoryRows(
  userId: string,
): Promise<HistoryRow[]> {
  try {
    const { data, error } = await supabase
      .from('watch_history')
      .select(
        'anime_id,anime_title,anime_image,episode_number,progress,duration,timestamp',
      )
      .eq('user_id', userId)
      // Newest first, so the 1000-row cap truncates the OLDEST rows —
      // without an ORDER BY, Postgres truncates in arbitrary physical order
      // and a heavy user's most recent episodes could silently vanish.
      .order('timestamp', { ascending: false })
      .limit(1000);
    if (error || !Array.isArray(data)) return [];
    return data
      .map((row) => ({
        anime_id: Number(row.anime_id),
        anime_title: String(row.anime_title ?? ''),
        anime_image: String(row.anime_image ?? ''),
        episode_number: Number(row.episode_number),
        progress: Number(row.progress ?? 0) || 0,
        duration: Number(row.duration ?? 0) || 0,
        timestamp: Number(row.timestamp ?? 0) || 0,
      }))
      .filter(
        (row) =>
          Number.isFinite(row.anime_id) &&
          row.anime_id > 0 &&
          Number.isFinite(row.episode_number) &&
          row.episode_number > 0,
      );
  } catch {
    return [];
  }
}

/** Chunked upsert, `onConflict: user_id,anime_id,episode_number`. */
export async function upsertHistoryRows(
  userId: string,
  rows: HistoryRow[],
): Promise<void> {
  for (let i = 0; i < rows.length; i += UPsert_CHUNK) {
    const chunk = rows.slice(i, i + UPsert_CHUNK);
    try {
      await supabase.from('watch_history').upsert(
        chunk.map((row) => ({
          user_id: userId,
          anime_id: row.anime_id,
          anime_title: row.anime_title,
          anime_image: row.anime_image,
          episode_number: row.episode_number,
          progress: row.progress,
          duration: row.duration,
          timestamp: row.timestamp,
        })),
        { onConflict: 'user_id,anime_id,episode_number' },
      );
    } catch {
      // offline / unconfigured — retried by the next engine tick
    }
  }
}

/**
 * MERGE-ON-LOGIN (history):
 *  1. local = readLocalHistoryRows()  (`aniraku:watching`-native + `aniraku-watch-history`)
 *  2. server = fetchServerHistoryRows(userId)
 *  3. union by `anime_id:episode_number` → max(progress), tie → newest timestamp
 *  4. upload every row the server lacks or loses (local winner only)
 *  5. reconcile local from the union (resume prefers max(server, local))
 * Runs once per user per session.
 */
export async function mergeHistoryOnLogin(userId: string): Promise<void> {
  // Heal first: suffixed-only watches must join the union before the
  // server diff, or they'd upload as local-only rows AND stay invisible.
  healUnifiedHistory();
  const localRows = readLocalHistoryRows();
  const serverRows = await fetchServerHistoryRows(userId);

  const serverByKey = new Map(serverRows.map((row) => [historyRowKey(row), row]));
  const merged = new Map<string, HistoryRow>();
  const union = (row: HistoryRow) => {
    const key = historyRowKey(row);
    const existing = merged.get(key);
    merged.set(key, existing ? mergeHistoryRow(existing, row) : row);
  };
  for (const row of localRows) union(row);
  for (const row of serverRows) union(row);

  const toUpload = [...merged.values()].filter((row) => {
    const server = serverByKey.get(historyRowKey(row));
    return !server || !historyRowEquals(server, row);
  });
  if (toUpload.length) await upsertHistoryRows(userId, toUpload);

  reconcileLocalHistory([...merged.values()]);
  for (const row of merged.values()) {
    syncedRows.set(historyRowKey(row), { ...row });
  }
  mergedHistoryUsers.add(userId);
  publishWatchHistory({ type: 'sync', keys: [...merged.keys()] });

  // Purge "selected but never played" leftovers (older builds recorded on
  // select/navigation): drop their local entries AND their 0-progress
  // server rows so bulk export counts only genuinely played episodes.
  // Runs after reconcile so server-only 0-rows (synthesized locally above)
  // are caught too.
  try {
    const purged = purgeUnplayedSelectionsLocal();
    if (purged.length) {
      for (const p of purged) forgetSyncedEpisode(p.animeId, p.episode);
      await Promise.allSettled(
        purged.map((p) => removeEpisodeFromServer(userId, p.animeId, p.episode)),
      );
    }
  } catch {
    // best-effort — merge already landed
  }
}

/** Diff-flush the local rows against the last synced snapshot (throttled).
 * Uses tolerant `historyRowEquals` (duration ±2s, empty-title guard in merge)
 * so rounding-error reconstructions and visit-only changes don't loop. */
async function flushHistorySync(userId: string): Promise<void> {
  const rows = readLocalHistoryRows();
  // Skip empty-title locals when the server already has a titled row —
  // prevents `anime_title: ''` clobber on first login merge.
  const changed = rows.filter((row) => {
    const key = historyRowKey(row);
    const prev = syncedRows.get(key);
    if (!prev) return true;
    if (!row.anime_title && prev.anime_title) return false;
    return !historyRowEquals(prev, row);
  });
  if (!changed.length) return;
  await upsertHistoryRows(userId, changed);
  for (const row of changed) {
    syncedRows.set(historyRowKey(row), { ...row });
  }
  publishWatchHistory({ type: 'upsert', keys: changed.map(historyRowKey) });
}

/**
 * DELTA 2(c) — same-tab progress publish: push the rows the server is
 * missing/stale RIGHT NOW instead of waiting for the 10s engine tick.
 * Thin wrapper over the private `flushHistorySync` (diff-upsert against the
 * synced fingerprint — semantics unchanged, idempotent, unfiltered). No-op
 * for guests (uid resolves null); safe to call at any time from Watch/Player
 * save paths.
 */
export async function publishHistoryNow(
  userId?: string | null,
): Promise<void> {
  const uid = userId ?? (await getSessionUserId());
  if (!uid) return;
  await flushHistorySync(uid);
}

/** Drop an anime's synced snapshot after a local/server removal, so the
 *  throttled engine cannot re-upload rows the user just deleted. */
export function forgetSyncedAnime(animeId: string | number): void {
  const prefix = `${String(animeId)}:`;
  for (const key of [...syncedRows.keys()]) {
    if (key.startsWith(prefix)) syncedRows.delete(key);
  }
}

/** Drop a single episode's synced snapshot (per-episode removal path). */
export function forgetSyncedEpisode(
  animeId: string | number,
  episodeNumber: number,
): void {
  syncedRows.delete(`${String(animeId)}:${Math.floor(Number(episodeNumber))}`);
}

function stopHistorySync(): void {
  if (historySyncTimer !== null) {
    clearInterval(historySyncTimer);
    historySyncTimer = null;
  }
  historySyncUser = null;
  syncedRows.clear();
}

/**
 * Start (or keep) the throttled `watch_history` upsert engine for a user.
 * Idempotent — safe to call from every hook instance.
 */
export function ensureDataSync(userId: string | null): void {
  if (!userId) {
    stopHistorySync();
    return;
  }
  void ensureBookmarksMerged(userId);
  if (!mergedHistoryUsers.has(userId)) void mergeHistoryOnLogin(userId);
  if (historySyncUser === userId && historySyncTimer !== null) return;
  stopHistorySync();
  historySyncUser = userId;
  historySyncTimer = setInterval(() => {
    if (!historySyncUser) return;
    // Hidden tabs skip the read-diff-merge pass entirely — the dirty rows
    // stay queued locally and flush on the first visible tick.
    if (document.hidden) return;
    void flushHistorySync(historySyncUser);
  }, HISTORY_SYNC_INTERVAL_MS);
}

// Module-level bridge: importing this file arms the session bridge + engine
// for guests → the timer only starts once a session user exists.
startBridge();

// Backend Bearer helper — every `/api/v1/*` call authenticates with the

async function authHeaders(
  extra: Record<string, string> = {},
): Promise<Record<string, string>> {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    return {
      ...extra,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  } catch {
    return { ...extra };
  }
}

// Notifications — Aniraku's EXACT mechanism
//   GET  ${API_BASE}/api/v1/notifications          (Bearer, poll every 30s)
//   PUT  ${API_BASE}/api/v1/notifications/{id}/read (Bearer, on click)
// Payload = array; server `read` column is the authority. Module-level store
// + session-driven shared poller; `useNotifications()` (Notifications.tsx)
// subscribes here. The LS key `aniraku:notifications-read` is retired as
// authority (no reads/writes below) — `readNotificationReadIds()` now derives
// from the server rows so the Navbar badge shim stays correct.

export const NOTIFICATIONS_READ_KEY = 'aniraku:notifications-read'; // legacy key — AuthProvider still clears it on sign-out; no longer read/written
export const EPISODE_TRACK_KEY = 'aniraku:episode-track';

export interface NotificationItem {
  id: string;
  type: string;
  message: string;
  animeId: number | null;
  createdAt: string | null;
  /** Server `read` column (authority). */
  read: boolean;
}

let notificationItems: NotificationItem[] = [];
const notificationListeners = new Set<(items: NotificationItem[]) => void>();

function setNotificationItems(next: NotificationItem[]): void {
  notificationItems = next;
  notificationListeners.forEach((listener) => {
    try {
      listener(next);
    } catch {
      // a broken listener must not break the store
    }
  });
}

/** Snapshot of the current server-backed rows. */
export function getNotifications(): NotificationItem[] {
  return notificationItems;
}

/** Subscribe to the store; fires immediately with the current rows. */
export function subscribeNotifications(
  listener: (items: NotificationItem[]) => void,
): () => void {
  notificationListeners.add(listener);
  try {
    listener(notificationItems);
  } catch {
    // ignore listener errors
  }
  return () => {
    notificationListeners.delete(listener);
  };
}

/** Map one API row (`id, read, message, created_at, anime_id, type?`). */
const mapApiNotification = (row: unknown): NotificationItem | null => {
  if (!row || typeof row !== 'object') return null;
  const raw = row as Record<string, unknown>;
  if (raw.id === undefined || raw.id === null) return null;
  return {
    id: String(raw.id),
    type: String(raw.type ?? 'new_episode'),
    message: String(raw.message ?? ''),
    animeId:
      raw.anime_id === null || raw.anime_id === undefined
        ? null
        : Number(raw.anime_id),
    createdAt:
      raw.created_at === undefined || raw.created_at === null
        ? null
        : String(raw.created_at),
    read: raw.read === true || raw.read === 'true' || raw.read === 1,
  };
};


/**
 * FETCH: own Supabase rows always refresh; backend rows come from the
 * `/api/v1/notifications` GET and fall back to the last-known payload when
 * that fetch fails — a backend outage must not also freeze episode alerts
 * and export receipts, which live outside the backend entirely.
 * Returns the rows the store now holds.
 *
 * Export-compat shims (the Navbar badge depends on these names):
 * the legacy `(userId, limit)` parameters are accepted but ignored — the
 * endpoint is session-scoped (Bearer), so callers stay source-compatible.
 */
let lastKnownBackendRows: NotificationItem[] = [];

export async function fetchNotifications(
  _userId?: string,
  _limit?: number,
): Promise<NotificationItem[]> {
  try {
    const headers = await authHeaders();
    if (!headers.Authorization) return notificationItems; // guest — bridge clears the store

    // Own Supabase rows first (episode alerts, export receipts — user-
    // actionable): refreshed unconditionally, independent of backend health.
    const ownRows = await fetchOwnSupabaseNotifications();

    let backendRows = lastKnownBackendRows;
    try {
      const target = backendGetTarget('/api/v1/notifications', {
        Authorization: headers.Authorization,
      });
      const res = await fetch(target.url, { headers: target.headers });
      if (!res.ok) throw new Error(`backend ${res.status}`);
      const payload: unknown = await res.json();
      backendRows = (Array.isArray(payload) ? payload : [])
        .map(mapApiNotification)
        .filter((row): row is NotificationItem => row !== null);
      lastKnownBackendRows = backendRows;
    } catch {
      // backend unreachable / bad payload — keep its last-known rows
    }

    // Then backend rows; id spaces are disjoint, deduped anyway.
    const rows = [...ownRows, ...backendRows];
    const seen = new Set<string>();
    const merged = rows.filter((row) => {
      if (seen.has(row.id)) return false;
      seen.add(row.id);
      return true;
    });

    // New-episode OS alerts: rows this session has never shown, arriving
    // AFTER the baseline fetch (a first sync only records — see
    // alertBaselineDone). The alert layer re-gates on permission, visibility
    // and row age (lib/webNotifications.ts).
    const previousIds = new Set(notificationItems.map((item) => item.id));
    if (alertBaselineDone) {
      for (const row of merged) {
        if (row.type === 'new_episode' && !row.read && !previousIds.has(row.id)) {
          showEpisodeAlert(row);
        }
      }
    }
    alertBaselineDone = true;

    setNotificationItems(merged);
    return merged;
  } catch {
    // offline / unconfigured — keep last-known rows
    return notificationItems;
  }
}

/**
 * Own Supabase `notifications` rows. Same shape the backend serves
 * (`id, type, message, anime_id, read, created_at`), so mapApiNotification
 * parses them unchanged. RLS scopes to the signed-in user automatically.
 */
async function fetchOwnSupabaseNotifications(): Promise<NotificationItem[]> {
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const uid = sessionData.session?.user.id;
    if (!uid) return [];
    const { data, error } = await supabase
      .from('notifications')
      .select('id,type,message,anime_id,read,created_at')
      .eq('user_id', uid)
      .order('created_at', { ascending: false })
      .limit(50);
    if (error || !Array.isArray(data)) return [];
    return data
      .map(mapApiNotification)
      .filter((row): row is NotificationItem => row !== null);
  } catch {
    return [];
  }
}

/** Manual refresh for `useNotifications().refresh` / the drawer reload. */
export async function refreshNotifications(): Promise<void> {
  await fetchNotifications();
}

/**
 * Read ids derived from the server `read` column (shim over the new layer —
 * the LS read-set is no longer consulted; authority = backend).
 */
export function readNotificationReadIds(): Set<string> {
  return new Set(
    notificationItems.filter((item) => item.read).map((item) => item.id),
  );
}

/** PUT /notifications/{id}/read with the session Bearer (Aniraku markRead). */
async function putNotificationRead(id: string): Promise<void> {
  try {
    const headers = await authHeaders();
    if (headers.Authorization && canUseBackendPost()) {
      await fetch(`${API_BASE}/api/v1/notifications/${id}/read`, {
        method: 'PUT',
        headers,
      });
    }
  } catch {
    // offline — the next 30s poll reconciles the row with the server
  }
  // Supabase-owned rows (episode alerts, export receipts) live outside the
  // backend — flip them directly; backend-owned ids match nothing here.
  try {
    await supabase.from('notifications').update({ read: true }).eq('id', id);
  } catch {
    // RLS/offline — row stays unread until the next successful pass
  }
}

/**
 * Mark read: optimistic store flip, then the PUT — only for a row that is
 * currently unread (the drawer triggers it on clicking an unread row).
 * Keeps the legacy sync signature returning the updated read-id set.
 */
export function markNotificationRead(id: string): Set<string> {
  const target = notificationItems.find((item) => item.id === id);
  if (target && !target.read) {
    setNotificationItems(
      notificationItems.map((item) =>
        item.id === id ? { ...item, read: true } : item,
      ),
    );
    void putNotificationRead(id);
  }
  return readNotificationReadIds();
}

/** Mark several rows read (drawer "Mark all read" — one PUT per unread id). */
export function markAllNotificationsRead(ids: string[]): Set<string> {
  const wanted = new Set(ids);
  const unread = notificationItems.filter(
    (item) => wanted.has(item.id) && !item.read,
  );
  if (unread.length) {
    setNotificationItems(
      notificationItems.map((item) =>
        wanted.has(item.id) ? { ...item, read: true } : item,
      ),
    );
    for (const item of unread) void putNotificationRead(item.id);
  }
  return readNotificationReadIds();
}

const NOTIFICATION_POLL_MS = 30000;
/** Hidden-tab poll cadence: slow enough to be cheap, fast enough for alerts. */
const HIDDEN_POLL_MS = 120000;
let notificationPollTimer: ReturnType<typeof setInterval> | null = null;
let pollUserId: string | null = null;
let lastPollAt = 0;
/** First fetch per session only RECORDS rows — otherwise sign-in would
 *  replay the whole history as OS alerts. */
let alertBaselineDone = false;

function startNotificationPoll(userId: string): void {
  pollUserId = userId;
  notificationPollTimer = setInterval(() => {
    const now = Date.now();
    // Hidden tabs slow-poll every 2 minutes (instead of the visible 30s) —
    // they stop burning requests every tick but still catch new episodes in
    // time to raise OS notifications. The badge catches up instantly via the
    // visibilitychange fetch below.
    if (document.hidden && now - lastPollAt < HIDDEN_POLL_MS) return;
    lastPollAt = now;
    void fetchNotifications();
  }, NOTIFICATION_POLL_MS);
}

function stopNotificationPoll(): void {
  pollUserId = null;
  if (notificationPollTimer !== null) {
    clearInterval(notificationPollTimer);
    notificationPollTimer = null;
  }
}

// Session-driven poll: immediate fetch plus an interval while the user
// exists, cleared on cleanup / user change. The bridge fires on module load
// (via getSession), on sign-in/out and on
// user switch, so the interval always tracks the live session. A hidden
// tab that becomes visible fetches immediately instead of waiting for the
// next tick.
subscribeToSession((userId) => {
  stopNotificationPoll();
  if (!userId) {
    lastKnownBackendRows = [];
    alertBaselineDone = false;
    setNotificationItems([]); // sign-out / guest — drawer & badge reset
    return;
  }
  void fetchNotifications();
  startNotificationPoll(userId);
});

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && pollUserId) void fetchNotifications();
});

/** AniList metadata batch read via the shared `ANILIST_GRAPHQL` endpoint
 * (at most 50 ids per batch).
 * Preview points it at the mirror, main at the official API — either way
 * there is no client-side limiter here; provider write pacing lives in the
 * backend. */
async function anilistBatchDetail(
  ids: number[],
): Promise<
  Record<
    string,
    {
      status: string;
      episodes: number | null;
      nextAiringEpisode?: { episode?: number } | null;
    }
  >
> {
  const safeIds = ids
    .filter((id) => Number.isInteger(id) && id > 0)
    .slice(0, 50);
  if (!safeIds.length) return {};
  try {
    const data = await anilistQuery(
      `query ($ids: [Int], $page: Int, $perPage: Int) {
        Page(page: $page, perPage: $perPage) {
          media(id_in: $ids, type: ANIME) {
            id status episodes nextAiringEpisode { episode airingAt }
          }
        }
      }`,
      { ids: safeIds, page: 1, perPage: 50 },
      'low',
    );
    const result: Record<
      string,
      {
        status: string;
        episodes: number | null;
        nextAiringEpisode?: { episode?: number } | null;
      }
    > = {};
    for (const node of data?.Page?.media ?? []) {
      if (node?.id) result[node.id] = node;
    }
    return result;
  } catch {
    return {};
  }
}

let episodeCheckInFlight = false;

/**
 * NEW-EPISODE NOTIFICATION LOOP (logged-in only; mounted from the Home page
 * `pages/Home.tsx`):
 *  bookmarks (LS union, server rows override) → 6h-cooled tracker
 *  `aniraku:episode-track` → AniList batch (RELEASING only, last aired ep)
 *  → episode-availability check → dedupe lookup on
 *  (user_id, type='new_episode', anime_id, message) → insert
 *  `{user_id, type, message, anime_id}` (unique-violation 23505 ignored).
 */
export async function runNewEpisodeNotifications(
  userId: string,
): Promise<{ checked: number; inserted: number }> {
  if (episodeCheckInFlight) return { checked: 0, inserted: 0 };
  episodeCheckInFlight = true;
  const summary = { checked: 0, inserted: 0 };
  try {
    let bookmarks = readLocalBookmarks().map((entry) => ({
      id: entry.id,
      title: entry.title,
    }));
    try {
      const { data } = await supabase
        .from('bookmarks')
        .select('anime_id,title')
        .eq('user_id', userId);
      if (data?.length) {
        bookmarks = data.map((bookmark) => ({
          id: Number(bookmark.anime_id),
          title: String(bookmark.title ?? ''),
        }));
      }
    } catch {
      // server bookmarks are optional for this notification
    }
    if (!bookmarks.length) return summary;

    let lastKnown: Record<string, { e?: number; t?: number }> = {};
    try {
      lastKnown =
        JSON.parse(localStorage.getItem(EPISODE_TRACK_KEY) || '{}') || {};
    } catch {
      // stale storage is non-fatal
    }

    // NO cooldown gate: the AniList read is ONE batched request for up to
    // 50 ids — a 6h gate let fresh episodes sit unnoticed for hours. The
    // episode-number comparison below handles dedupe/ignore logic; the
    // Supabase unique-violation catch handles double inserts.
    const now = Date.now();
    const toCheck = bookmarks;
    summary.checked = toCheck.length;
    if (!toCheck.length) return summary;

    const batch = await anilistBatchDetail(toCheck.map((b) => b.id));
    for (const bookmark of toCheck) {
      const media = batch[bookmark.id];
      if (!media || media.status !== 'RELEASING') continue;
      const episode = media.nextAiringEpisode?.episode
        ? media.nextAiringEpisode.episode - 1
        : media.episodes || 0;
      if (episode <= (lastKnown[bookmark.id]?.e || 0)) continue;

      let episodes: { number?: unknown }[] = [];
      try {
        episodes = (await fetchAnimeEpisodes(String(bookmark.id))) as {
          number?: unknown;
        }[];
      } catch {
        continue;
      }
      const hasEpisode = Array.isArray(episodes)
        ? episodes.some(
            (item, index) => Number(item?.number ?? index + 1) === episode,
          )
        : false;
      if (!hasEpisode) continue;

      const message = `Episode ${episode} of ${bookmark.title} is now available`;
      let existing: { id?: unknown } | null = null;
      let lookupError: unknown = null;
      try {
        const result = await supabase
          .from('notifications')
          .select('id')
          .eq('user_id', userId)
          .eq('type', 'new_episode')
          .eq('anime_id', bookmark.id)
          .eq('message', message)
          .limit(1)
          .maybeSingle();
        existing = (result.data as { id?: unknown } | null) ?? null;
        lookupError = result.error ?? null;
      } catch (error) {
        lookupError = error;
      }
      if (lookupError || existing) continue;

      lastKnown[bookmark.id] = { e: episode, t: now };
      try {
        localStorage.setItem(EPISODE_TRACK_KEY, JSON.stringify(lastKnown));
      } catch {
        // storage unavailable
      }

      try {
        const { error: insertError } = await supabase
          .from('notifications')
          .insert({
            user_id: userId,
            type: 'new_episode',
            message,
            anime_id: bookmark.id,
          });
        if (!insertError) summary.inserted += 1;
        else if ((insertError as { code?: string }).code !== '23505') continue;
      } catch {
        continue;
      }
    }
  } finally {
    episodeCheckInFlight = false;
  }
  return summary;
}
