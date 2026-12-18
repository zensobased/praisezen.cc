// Episode ratings are stored only on this device under the
// `aniraku-episode-ratings-{animeId}` key. No sign-in is needed.

export const EPISODE_RATINGS_LS_KEY = 'aniraku-episode-ratings';

export function episodeRatingsKey(animeId: string | number): string {
  return `${EPISODE_RATINGS_LS_KEY}-${String(animeId)}`;
}

/** Clamp to a valid 1-10 integer score, or null when invalid. */
export function normalizeScore(score: unknown): number | null {
  const n = Math.round(Number(score));
  if (!Number.isInteger(n) || n < 1 || n > 10) return null;
  return n;
}

export function readGuestRatings(
  animeId: string | number,
): Record<number, number> {
  try {
    const raw = localStorage.getItem(episodeRatingsKey(animeId));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<number, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      const ep = Math.floor(Number(k));
      const score = normalizeScore(v);
      if (Number.isFinite(ep) && ep > 0 && score !== null) out[ep] = score;
    }
    return out;
  } catch {
    return {};
  }
}

export function writeGuestRatings(
  animeId: string | number,
  ratings: Record<number, number>,
): void {
  try {
    localStorage.setItem(episodeRatingsKey(animeId), JSON.stringify(ratings));
  } catch {
    // storage unavailable
  }
}

/** Episode ratings are local to this device. */
export async function fetchEpisodeRatings(
  animeId: string | number,
): Promise<Record<number, number> | null> {
  return readGuestRatings(animeId);
}

/** Persist one episode rating (1-10) on this device. */
export async function saveEpisodeRating(
  animeId: string | number,
  episode: number,
  score: number,
): Promise<boolean> {
  const normalized = normalizeScore(score);
  if (normalized === null) return false;
  const next = { ...readGuestRatings(animeId), [episode]: normalized };
  writeGuestRatings(animeId, next);
  return true;
}

