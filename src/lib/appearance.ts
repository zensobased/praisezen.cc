export const themes = {
  light: { label: 'Light', color: '#f5f5f5' },
  dark: { label: 'Dark', color: '#1e1e1e' },
  black: { label: 'Black', color: '#080808' },
  system: { label: 'System', color: '' },
  anilist: { label: 'AniList', color: '#0a1420' },
  catppuccin: { label: 'Catppuccin', color: '#1b1b27' },
} as const;

export type Theme = keyof typeof themes;
export type Appearance = {
  theme: Theme;
  fullGlass: boolean;
  artwork: boolean;
  darkening: 'light' | 'medium' | 'heavy';
  playerColor: 'default' | 'anime' | 'custom';
  customColor: string;
};

export const defaultAppearance: Appearance = {
  theme: 'black',
  fullGlass: false,
  artwork: true,
  darkening: 'light',
  playerColor: 'default',
  customColor: '#f5f5f5',
};

const hex = /^#[\da-f]{6}$/i;

export function normalizeAppearance(input: Partial<Appearance>): Appearance {
  const { theme, fullGlass, artwork, darkening, playerColor, customColor } =
    input;
  return {
    theme:
      typeof theme === 'string' && Object.hasOwn(themes, theme)
        ? theme
        : 'black',
    fullGlass: fullGlass === true,
    artwork: artwork !== false,
    darkening:
      darkening === 'medium' || darkening === 'heavy' ? darkening : 'light',
    playerColor:
      playerColor === 'anime' || playerColor === 'custom'
        ? playerColor
        : 'default',
    customColor:
      typeof customColor === 'string' && hex.test(customColor)
        ? customColor
        : defaultAppearance.customColor,
  };
}

export function resolveTheme(theme: Theme, prefersLight: boolean) {
  return theme === 'system' ? (prefersLight ? 'light' : 'dark') : theme;
}

export function playerAccent(settings: Appearance, animeColor?: string | null) {
  if (settings.playerColor === 'custom') return settings.customColor;
  if (settings.playerColor === 'anime' && animeColor && hex.test(animeColor))
    return animeColor;
  return defaultAppearance.customColor;
}
