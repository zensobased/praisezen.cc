import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import {
  defaultAppearance,
  normalizeAppearance,
  playerAccent,
  resolveTheme,
  savedAppearance,
  themes,
  type Theme,
} from '../appearance';

describe('Appearance', () => {
  it('uses the reference defaults and validates saved settings', () => {
    expect(normalizeAppearance({})).toEqual(defaultAppearance);
    expect(
      normalizeAppearance(
        JSON.parse(
          '{"theme":"constructor","artwork":0,"fullGlass":"yes","playerColor":"red","customColor":"invalid","darkening":2}',
        ),
      ),
    ).toEqual(defaultAppearance);
  });
  it('keeps Full Glass independent of the palette and artwork', () => {
    const saved = normalizeAppearance({
      theme: 'light',
      fullGlass: true,
      darkening: 'heavy',
    });
    expect(
      normalizeAppearance({ ...saved, theme: 'black', artwork: false }),
    ).toMatchObject({
      fullGlass: true,
      artwork: false,
      darkening: 'heavy',
      theme: 'black',
    });
  });
  it('turns Full Glass on by default but keeps a choice made since', () => {
    const load = (saved?: object) =>
      normalizeAppearance(savedAppearance(saved)).fullGlass;
    expect(load()).toBe(true);
    // Older versions stored "off" without the person choosing it.
    expect(load({ fullGlass: false })).toBe(true);
    expect(load({ fullGlass: false, version: 2 })).toBe(false);
  });
  it('uses the selected accent without inheriting an unreadable light-mode text color', () => {
    const custom = normalizeAppearance({
      theme: 'light',
      playerColor: 'custom',
      customColor: '#102fff',
    });
    expect(playerAccent(custom, '#12ab90')).toBe('#102fff');
    expect(playerAccent({ ...custom, playerColor: 'anime' }, '#12ab90')).toBe(
      '#12ab90',
    );
    expect(playerAccent({ ...custom, playerColor: 'anime' }, 'invalid')).toBe(
      '#f5f5f5',
    );
    expect(playerAccent({ ...custom, playerColor: 'default' })).toBe('#f5f5f5');
  });
  it('tracks operating system changes only in System mode', () => {
    expect(resolveTheme('system', true)).toBe('light');
    expect(resolveTheme('system', false)).toBe('dark');
    expect(resolveTheme('black', true)).toBe('black');
    expect(resolveTheme('light', false)).toBe('light');
  });
  it.each([
    [undefined, 'full'],
    [{ fullGlass: false }, 'full'],
    [{ fullGlass: false, version: 2 }, 'normal'],
  ])('paints the saved glass choice first: %j', (appearance, glass) => {
    const html = readFileSync('index.html', 'utf8');
    const source = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(
      (m) => m[1].includes('aniraku:settings'),
    )![1];
    const root = {
      dataset: {} as Record<string, string>,
      style: {},
      classList: { add() {} },
    };
    runInNewContext(source, {
      document: { documentElement: root, querySelector: () => ({}) },
      matchMedia: () => ({ matches: false }),
      localStorage: { getItem: () => JSON.stringify({ appearance }) },
    });
    expect(root.dataset.glass).toBe(glass);
  });
  it.each(Object.keys(themes) as Theme[])(
    'matches the first paint and mounted theme for %s',
    (theme) => {
      const html = readFileSync('index.html', 'utf8');
      const source = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(
        (m) => m[1].includes('aniraku:settings'),
      )![1];
      const root = { dataset: {}, style: {}, classList: { add() {} } };
      const meta = { content: '' };
      const stored = JSON.stringify({
        theme,
        appearance: { fullGlass: true, darkening: 'medium' },
      });
      runInNewContext(source, {
        document: { documentElement: root, querySelector: () => meta },
        matchMedia: () => ({ matches: true }),
        localStorage: { getItem: () => stored },
      });
      const resolved = resolveTheme(theme, true);
      expect(root.dataset).toEqual({
        theme: resolved,
        glass: 'full',
        artwork: 'medium',
      });
      expect(meta.content).toBe(themes[resolved].color);
      expect(root.style).toMatchObject({ backgroundColor: meta.content });
    },
  );
});
