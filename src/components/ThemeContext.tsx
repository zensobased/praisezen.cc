import { createContext, useContext, useLayoutEffect, useState } from 'react';
import {
  APPEARANCE_VERSION,
  normalizeAppearance,
  resolveTheme,
  savedAppearance,
  themes,
  type Appearance,
  type Theme,
} from '../lib/appearance';

interface ThemeContextType {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  appearance: Appearance;
  updateAppearance: (patch: Partial<Appearance>) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);
const SETTINGS_RECORD = 'aniraku:settings';

function read(key: string) {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null');
  } catch {
    return null;
  }
}

function loadAppearance(): Appearance {
  const record = read(SETTINGS_RECORD);
  return normalizeAppearance({
    ...savedAppearance(record?.appearance),
    theme:
      record?.theme ??
      read('aniraku:settings:theme') ??
      read('themePreference')?.mode,
  });
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [appearance, setAppearance] = useState(loadAppearance);
  const { theme, fullGlass, artwork, darkening } = appearance;

  useLayoutEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: light)');
    const apply = () => {
      const palette = resolveTheme(theme, media.matches);
      const color = themes[palette].color;
      root.classList.remove(
        ...Object.keys(themes).map((name) => name + '-mode'),
      );
      root.classList.add(palette + '-mode');
      root.dataset.theme = palette;
      root.dataset.glass = fullGlass ? 'full' : 'normal';
      root.dataset.artwork = artwork ? darkening : 'off';
      root.style.backgroundColor = color;
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', color);
    };
    apply();
    if (theme !== 'system') return;
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [theme, fullGlass, artwork, darkening]);

  useLayoutEffect(() => {
    // Merge immediately with the latest preferences from SettingsProvider.
    const record = read(SETTINGS_RECORD);
    const { theme: mode, ...options } = appearance;
    try {
      localStorage.setItem(
        SETTINGS_RECORD,
        JSON.stringify({
          ...(record && typeof record === 'object' && !Array.isArray(record)
            ? record
            : {}),
          theme: mode,
          appearance: { ...options, version: APPEARANCE_VERSION },
        }),
      );
    } catch {
      // In private browsing the active page can still change themes.
    }
  }, [appearance]);

  const updateAppearance = (patch: Partial<Appearance>) =>
    setAppearance((current) => normalizeAppearance({ ...current, ...patch }));
  const setTheme = (theme: Theme) => updateAppearance({ theme });
  const toggleTheme = () => {
    const order = Object.keys(themes) as Theme[];
    setTheme(order[(order.indexOf(theme) + 1) % order.length]);
  };

  return (
    <ThemeContext.Provider
      value={{ theme, setTheme, toggleTheme, appearance, updateAppearance }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within a ThemeProvider');
  return context;
};
