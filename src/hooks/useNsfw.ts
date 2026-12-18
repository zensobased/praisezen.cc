import { useCallback, useEffect, useState } from 'react';

// NSFW preference hook: local device state plus the isNsfw/filterAdult
// helpers. No sign-in or remote settings are involved.

const LOCAL_KEY = 'aniraku-nsfw-enabled';

const readLocal = (): boolean => {
  try {
    return localStorage.getItem(LOCAL_KEY) === 'true';
  } catch {
    return false;
  }
};

const listeners = new Set<(value: boolean) => void>();
let sharedValue: boolean | null = null;

const publish = (value: boolean): void => {
  sharedValue = value;
  listeners.forEach((listener) => listener(value));
};

export interface UseNsfwResult {
  nsfwEnabled: boolean;
  toggleNsfw: () => void;
  updateNsfw: (enabled: boolean) => Promise<void>;
}

export const useNsfw = (): UseNsfwResult => {
  const [nsfwEnabled, setNsfwEnabled] = useState<boolean>(() =>
    sharedValue !== null ? sharedValue : readLocal(),
  );

  useEffect(() => {
    const listener = (value: boolean) => setNsfwEnabled(value);
    listeners.add(listener);
    if (sharedValue === null) publish(readLocal());
    else setNsfwEnabled(sharedValue);
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === LOCAL_KEY) {
        publish(readLocal());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const updateNsfw = useCallback(async (enabled: boolean): Promise<void> => {
    try {
      localStorage.setItem(LOCAL_KEY, String(enabled));
    } catch {
      // storage unavailable
    }
    publish(enabled);
  }, []);

  const toggleNsfw = useCallback(() => {
    void updateNsfw(!nsfwEnabled);
  }, [nsfwEnabled, updateNsfw]);

  return { nsfwEnabled, toggleNsfw, updateNsfw };
};

// A title counts as NSFW only when it carries the Hentai genre on AniList.
export const isNsfw = (item: { genres?: string[] } | null | undefined): boolean =>
  Array.isArray(item?.genres) &&
  item.genres.some((genre) => genre.toLowerCase() === 'hentai');

// filterAdult drops hentai titles from a result list when NSFW is disabled.
export const filterAdult = <T extends { genres?: string[] }>(
  items: T[],
  nsfwEnabled: boolean,
): T[] => {
  if (nsfwEnabled || !Array.isArray(items)) return items;
  return items.filter((item) => !isNsfw(item));
};
