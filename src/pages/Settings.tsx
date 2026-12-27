import { useEffect, useMemo, useRef, useState } from 'react';
import styled from 'styled-components';
import { useNavigate } from 'react-router-dom';
import {
  FiArrowLeft,
  FiCheck,
  FiMonitor,
  FiFilm,
  FiClock,
  FiSettings,
  FiDatabase,
  FiType,
  FiCommand,
  FiSearch,
  FiX,
} from 'react-icons/fi';
import { LuPalette, LuLanguages } from 'react-icons/lu';
import { defaultAppearance, themes, type Theme } from '../lib/appearance';
import { PreferenceMenu } from '../components/PreferenceMenu';
import { useWatchHistory } from '../hooks/useWatchHistory';
import '../styles/preferences.css';
import { useSettings } from '../providers/SettingsProvider';
import { useTheme } from '../components/ThemeContext';
import { useNsfw } from '../hooks/useNsfw';
import { showToast } from '../components/Toaster';
import { useSeo } from '../utils/seo';
import { clearWatchHistory } from '../lib/watchHistory';
import {
  SUBTITLE_BACKGROUND_OPTIONS,
  SUBTITLE_COLOR_OPTIONS,
  SUBTITLE_FONT_OPTIONS,
  SUBTITLE_OUTLINE_RANGE,
  SUBTITLE_POSITION_PERCENT_RANGE,
  SUBTITLE_POSITION_RANGE,
  SUBTITLE_SIZE_RANGE,
  deviceSubtitleDefaults,
  getSubtitleStyle,
  persistSubtitlePreferences,
  readSubtitlePreferences,
  type SubtitlePreferences,
} from '../lib/subtitlePreferences';
import { detectDeviceClass, readDeviceSignals } from '../lib/deviceClass';

const sections = {
  appearance: {
    label: 'Appearance',
    icon: <LuPalette />,
    keywords:
      'theme system dark black light full glass backdrop artwork player color',
  },
  browsing: {
    label: 'Browsing',
    icon: <FiSettings />,
    keywords:
      'anime cards watch info scoring rating spoiler protection personalized discovery',
  },
  language: {
    label: 'Language',
    icon: <LuLanguages />,
    keywords:
      'title character names romaji native english default audio dub sub',
  },
  playback: {
    label: 'Watching',
    icon: <FiFilm />,
    keywords:
      'playback preferred server pin player autoplay auto next skip intro outro episode list layout grid',
  },
  history: {
    label: 'History & progress',
    icon: <FiClock />,
    keywords: 'pause continue watching home watchlist sync threshold',
  },
  captions: {
    label: 'Captions',
    icon: <FiType />,
    keywords: 'subtitles size outline opacity font background',
  },
  shortcuts: {
    label: 'Keyboard shortcuts',
    icon: <FiCommand />,
    keywords: 'player hotkeys controls keys',
  },
  data: {
    label: 'Data management',
    icon: <FiDatabase />,
    keywords: 'storage clear history reset restore defaults',
  },
};

type PaneId = keyof typeof sections;
const groups: { label: string; items: PaneId[] }[] = [
  {
    label: 'Preferences',
    items: ['browsing', 'appearance', 'language', 'playback', 'history'],
  },
  { label: 'Player', items: ['captions', 'shortcuts'] },
  { label: 'This device', items: ['data'] },
];

function Preference({
  label,
  hint,
  children,
  device = false,
}: {
  label: string;
  hint: string;
  children: React.ReactNode;
  device?: boolean;
}) {
  return (
    <div className='prefRow'>
      <div>
        <strong>
          {label}
          {device && <FiMonitor aria-label='This device' role='img' />}
        </strong>
        <p>{hint}</p>
      </div>
      {children}
    </div>
  );
}

function Switch({
  label,
  checked,
  change,
}: {
  label: string;
  checked: boolean;
  change: (value: boolean) => void;
}) {
  return (
    <button
      type='button'
      role='switch'
      aria-label={label}
      aria-checked={checked}
      onClick={() => change(!checked)}
    >
      <span />
    </button>
  );
}

function AppearancePane() {
  const { appearance, setTheme, updateAppearance } = useTheme();
  return (
    <>
      <section aria-label='Theme'>
        <h3>Theme</h3>
        <div className='prefGroup'>
          <Preference
            label='Appearance'
            hint='Choose your preferred color scheme.'
            device
          >
            <PreferenceMenu
              label='Appearance mode'
              value={appearance.theme}
              onChange={setTheme}
              options={
                Object.fromEntries(
                  Object.entries(themes).map(([key, entry]) => [
                    key,
                    entry.label,
                  ]),
                ) as Record<Theme, string>
              }
            />
          </Preference>
          <Preference
            label='Full Glass'
            hint='Let more of the artwork show through navigation, menus, and dialogs.'
            device
          >
            <Switch
              label='Full Glass'
              checked={appearance.fullGlass}
              change={(fullGlass) => updateAppearance({ fullGlass })}
            />
          </Preference>
          <Preference
            label='Player color'
            hint='Choose the color of the video controls.'
            device
          >
            <div className='prefColor'>
              <PreferenceMenu
                label='Player color'
                value={appearance.playerColor}
                options={{
                  default: 'Default',
                  anime: 'Anime accent',
                  custom: 'Custom',
                }}
                onChange={(playerColor) => updateAppearance({ playerColor })}
              />
              <input
                type='color'
                aria-label='Custom player color'
                value={appearance.customColor}
                onChange={(event) =>
                  updateAppearance({
                    customColor: event.currentTarget.value,
                    playerColor: 'custom',
                  })
                }
              />
            </div>
          </Preference>
        </div>
      </section>
      <section aria-label='Artwork'>
        <h3>Artwork</h3>
        <div className='prefGroup'>
          <Preference
            label='Artwork backdrop'
            hint='Show background artwork while you browse.'
            device
          >
            <Switch
              label='Artwork backdrop'
              checked={appearance.artwork}
              change={(artwork) => updateAppearance({ artwork })}
            />
          </Preference>
          <Preference
            label='Backdrop darkening'
            hint='Blend artwork into your theme. Higher levels make the background less visible.'
            device
          >
            <PreferenceMenu
              label='Backdrop darkening'
              value={appearance.darkening}
              disabled={!appearance.artwork}
              options={{ light: 'Light', medium: 'Medium', heavy: 'Heavy' }}
              onChange={(darkening) => updateAppearance({ darkening })}
            />
          </Preference>
        </div>
      </section>
    </>
  );
}

const Card = styled.section`
  padding: clamp(1rem, 2.5vw, 1.5rem);
  background: var(--global-div);
  border: 1px solid var(--global-border-color);
  border-radius: 1rem;
`;

const CardTitle = styled.h2`
  margin: 0 0 0.25rem;
  font-size: 1.08rem;
  font-weight: 750;
  letter-spacing: -0.02em;
`;

const CardHint = styled.p`
  margin: 0 0 1rem;
  color: var(--global-text-muted);
  font-size: 0.82rem;
  line-height: 1.55;
`;

const Row = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.85rem 0;
  border-top: 1px solid var(--global-border-color);

  &:first-of-type {
    border-top: none;
    padding-top: 0.25rem;
  }
  &:last-child {
    padding-bottom: 0.15rem;
  }

  @media (max-width: 560px) {
    align-items: flex-start;
    flex-direction: column;
    gap: 0.55rem;
  }
`;

const RowCopy = styled.div`
  min-width: 0;
`;

const RowTitle = styled.div`
  font-size: 0.9rem;
  font-weight: 650;
`;

const RowDesc = styled.div`
  margin-top: 0.18rem;
  color: var(--global-text-muted);
  font-size: 0.78rem;
  line-height: 1.5;
`;

const Segmented = styled.div`
  display: inline-flex;
  flex-wrap: wrap;
  gap: 0.25rem;
  padding: 0.22rem;
  background: var(--global-primary-bg);
  border: 1px solid var(--global-border-color);
  border-radius: 0.65rem;
`;

const Segment = styled.button<{ $active: boolean }>`
  min-height: 2rem;
  padding: 0.3rem 0.75rem;
  color: ${({ $active }) => ($active ? 'var(--global-text)' : 'var(--global-text-muted)')};
  font-family: inherit;
  font-size: 0.78rem;
  font-weight: 650;
  cursor: pointer;
  background: ${({ $active }) => ($active ? 'var(--primary-accent-tr)' : 'transparent')};
  border: 1px solid
    ${({ $active }) => ($active ? 'var(--primary-accent)' : 'transparent')};
  border-radius: 0.45rem;
  transition:
    background 150ms ease,
    color 150ms ease;

  &:hover {
    color: var(--global-text);
  }
`;

const Select = styled.select`
  min-height: 2.35rem;
  padding: 0.35rem 0.65rem;
  color: var(--global-text);
  font-family: inherit;
  font-size: 0.82rem;
  background: var(--global-secondary-bg);
  border: 1px solid var(--global-border-color);
  border-radius: 0.55rem;
  outline: none;

  &:focus {
    border-color: var(--primary-accent);
  }
`;

const SliderRow = styled.div`
  display: grid;
  grid-template-columns: 8.5rem minmax(0, 1fr) 3.2rem;
  align-items: center;
  gap: 0.75rem;
  padding: 0.55rem 0;

  @media (max-width: 560px) {
    grid-template-columns: 1fr;
    gap: 0.35rem;
  }
`;

const SliderLabel = styled.span`
  color: var(--global-text-muted-strong);
  font-size: 0.82rem;
  font-weight: 600;
`;

const Slider = styled.input`
  width: 100%;
  accent-color: var(--primary-accent);
  cursor: pointer;
`;

const SliderValue = styled.span`
  color: var(--global-text-muted);
  font-size: 0.78rem;
  font-variant-numeric: tabular-nums;
  text-align: right;

  @media (max-width: 560px) {
    text-align: left;
  }
`;

const PreviewStage = styled.div`
  position: relative;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  min-height: 10rem;
  margin-bottom: 1rem;
  padding: 1rem 0.75rem 1.2rem;
  overflow: hidden;
  background:
    radial-gradient(circle at 25% 20%, rgb(255 92 61 / 22%), transparent 45%),
    radial-gradient(circle at 80% 70%, rgb(61 180 242 / 20%), transparent 45%),
    #0b0d12;
  border: 1px solid var(--global-border-color);
  border-radius: 0.85rem;
`;

const PreviewCaption = styled.div`
  max-width: 90%;
  text-align: center;
  white-space: pre-wrap;
  text-wrap: balance;
`;

const ButtonRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
  margin-top: 0.75rem;
`;

const Button = styled.button<{ $danger?: boolean; $primary?: boolean }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  min-height: 2.4rem;
  padding: 0.45rem 0.9rem;
  color: ${({ $danger, $primary }) =>
    $primary ? '#0b0b0b' : $danger ? '#ff8a7a' : 'var(--global-text)'};
  font-family: inherit;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
  background: ${({ $primary, $danger }) =>
    $primary
      ? 'var(--primary-accent)'
      : $danger
        ? 'rgb(255 92 61 / 10%)'
        : 'var(--global-secondary-bg)'};
  border: 1px solid
    ${({ $danger, $primary }) =>
      $primary
        ? 'var(--primary-accent)'
        : $danger
          ? 'rgb(255 92 61 / 45%)'
          : 'var(--global-border-color)'};
  border-radius: 0.6rem;
  transition:
    transform 150ms ease,
    filter 150ms ease,
    border-color 150ms ease;

  &:hover {
    filter: brightness(1.08);
    border-color: var(--primary-accent);
  }
  &:active {
    transform: scale(0.97);
  }
`;

const ShortcutGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.5rem 1.25rem;

  @media (max-width: 620px) {
    grid-template-columns: 1fr;
  }
`;

const ShortcutRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.55rem 0;
  border-bottom: 1px solid var(--global-border-color);
  font-size: 0.82rem;
  color: var(--global-text-muted-strong);
`;

const Kbd = styled.kbd`
  padding: 0.16rem 0.42rem;
  color: var(--global-text);
  font-family: inherit;
  font-size: 0.72rem;
  font-weight: 700;
  background: var(--global-secondary-bg);
  border: 1px solid var(--global-border-color);
  border-radius: 0.35rem;
`;

const SHORTCUTS: { label: string; keys: string[] }[] = [
  { label: 'Play / pause', keys: ['Space', 'K'] },
  { label: 'Seek back / forward', keys: ['←', '→'] },
  { label: 'Seek 15 seconds', keys: ['J', 'L'] },
  { label: 'Volume up / down', keys: ['↑', '↓'] },
  { label: 'Mute', keys: ['M'] },
  { label: 'Fullscreen', keys: ['F'] },
  { label: 'Captions on / off', keys: ['C'] },
  { label: 'Picture in picture', keys: ['P'] },
  { label: 'Next / previous episode', keys: ['N', 'B'] },
  { label: 'Playback speed', keys: [',', '.'] },
  { label: 'Focus search', keys: ['/'] },
  { label: 'Cycle appearance modes', keys: ['Shift', 'D'] },
  { label: 'Open settings', keys: ['Ctrl', ','] },
];

function SettingsMetadata() {
  useSeo({
    title: 'Settings — Zen',
    description:
      'Player, caption, theme and local storage settings for Zen. Everything is saved on this device.',
    canonicalPath: '/settings',
    noindex: true,
  });

  return null;
}

const Settings = ({ onClose }: { onClose?: () => void }) => {
  const navigate = useNavigate();
  const { settings, setSettings } = useSettings();
  const { updateAppearance } = useTheme();
  const { updateNsfw } = useNsfw();
  const [activePane, setActivePane] = useState<PaneId>('appearance');
  const [paneQuery, setPaneQuery] = useState('');
  const filteredNavGroups = useMemo(() => {
    const needle = paneQuery.trim().toLowerCase();
    if (!needle) return groups;
    return groups
      .map((group) => ({
        ...group,
        items: group.items.filter((id) =>
          [sections[id].label, sections[id].keywords, group.label]
            .join(' ')
            .toLowerCase()
            .includes(needle),
        ),
      }))
      .filter((group) => group.items.length > 0);
  }, [paneQuery]);
  const [subtitlePrefs, setSubtitlePrefs] = useState<SubtitlePreferences>(() =>
    readSubtitlePreferences(),
  );
  const [armedClear, setArmedClear] = useState<'' | 'history'>('');
  const armTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (armTimer.current) clearTimeout(armTimer.current);
    };
  }, []);

  const updateSubtitle = (patch: Partial<SubtitlePreferences>) => {
    setSubtitlePrefs((prev) => {
      const next = { ...prev, ...patch };
      persistSubtitlePreferences(next);
      return next;
    });
  };

  const fixedScale = subtitlePrefs.scale === 'fixed';
  const positionRange = fixedScale
    ? SUBTITLE_POSITION_RANGE
    : SUBTITLE_POSITION_PERCENT_RANGE;

  const previewStyle = useMemo(() => {
    const style = getSubtitleStyle({ ...subtitlePrefs, scale: 'fixed' }, null);
    const size = Math.max(50, Math.min(200, Number(subtitlePrefs.size) || 100));
    const position = Math.max(0, Number(subtitlePrefs.position) || 0);
    return {
      ...style,
      position: 'static',
      left: 'auto',
      right: 'auto',
      top: 'auto',
      bottom: 'auto',
      width: 'auto',
      maxWidth: '100%',
      display: 'inline-block',
      paintOrder: 'stroke fill',
      marginBottom: `${Math.min(72, subtitlePrefs.scale === 'fixed' ? position * 0.2 : position)}px`,
      fontSize: `${Math.round((16 * size) / 100)}px`,
    } as React.CSSProperties;
  }, [subtitlePrefs]);

  const armClear = (target: 'history') => {
    if (armedClear === target) {
      if (armTimer.current) clearTimeout(armTimer.current);
      setArmedClear('');
      void clearWatchHistory().then(() => {
        showToast('Watch history cleared', { type: 'success' });
      });
      return;
    }
    setArmedClear(target);
    if (armTimer.current) clearTimeout(armTimer.current);
    armTimer.current = setTimeout(() => setArmedClear(''), 4000);
  };

  const restoreDefaults = () => {
    setSettings({
      autoSkip: true,
      autoPlay: true,
      autoNext: true,
      defaultLanguage: 'sub',
      titleLanguage: 'English',
      characterNameLanguage: 'Romaji',
      hideSpoiler: false,
      personalized: false,
      pinPlayer: false,
      listLayout: 'auto',
      defaultServers: 'Default',
      showHistory: true,
      watchOrInfo: 'auto',
      scoring: 'auto',
      autoSync: true,
      syncThreshold: 80,
    });
    updateAppearance(defaultAppearance);
    void updateNsfw(false);
    const defaults = deviceSubtitleDefaults(
      detectDeviceClass(readDeviceSignals()),
    );
    persistSubtitlePreferences(defaults);
    setSubtitlePrefs(defaults);
    showToast('Settings restored to defaults', { type: 'success' });
  };

  const [showSections, setShowSections] = useState(false);
  const { historyPaused, setHistoryPaused } = useWatchHistory();
  const close =
    onClose ??
    (() =>
      window.history.state?.idx
        ? navigate(-1)
        : navigate('/', { replace: true }));
  const mainHeading = useRef<HTMLHeadingElement>(null);
  const search = useRef<HTMLInputElement>(null);
  function selectSection(id: PaneId) {
    setActivePane(id);
    setShowSections(false);
    requestAnimationFrame(() =>
      mainHeading.current?.focus({ preventScroll: true }),
    );
  }

  return (
    <div
      className={'preferences' + (onClose ? '' : ' prefsPage')}
      data-index={showSections}
    >
      {!onClose && <SettingsMetadata />}
      <button
        className='prefsClose'
        type='button'
        onClick={close}
        aria-label='Close settings'
      >
        <FiX aria-hidden />
      </button>
      <nav className='prefsNav' aria-label='Settings sections'>
        <div className='prefsScroll'>
          <h2>Settings</h2>
          <label className='prefsSearch'>
            <FiSearch aria-hidden />
            <input
              type='search'
              ref={search}
              aria-label='Search settings'
              placeholder='Search settings'
              value={paneQuery}
              onChange={(e) => setPaneQuery(e.currentTarget.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && filteredNavGroups.length)
                  selectSection(filteredNavGroups[0].items[0]);
              }}
            />
          </label>
          {!filteredNavGroups.length && (
            <p role='status'>No matching settings</p>
          )}
          {filteredNavGroups.map((group) => (
            <div role='group' aria-label={group.label} key={group.label}>
              <p>{group.label}</p>
              {group.items.map((id) => (
                <button
                  type='button'
                  key={id}
                  aria-pressed={activePane === id}
                  onClick={() => selectSection(id)}
                >
                  {sections[id].icon}
                  {sections[id].label}
                </button>
              ))}
            </div>
          ))}
        </div>
        <div className='prefsFoot'>Zen · Saved on this device</div>
      </nav>
      <div className='prefsBody'>
        <button
          type='button'
          className='prefsBack'
          onClick={() => {
            setShowSections(true);
            requestAnimationFrame(() =>
              search.current
                ?.closest('nav')
                ?.querySelector('button')
                ?.focus({ preventScroll: true }),
            );
          }}
        >
          <FiArrowLeft />
          Settings
        </button>
        <div className='prefsMain' key={activePane}>
          <section
            aria-label={sections[activePane].label}
            className='prefsColumn'
          >
            <h2 tabIndex={-1} ref={mainHeading}>
              {sections[activePane].label}
            </h2>
            {activePane === 'appearance' && <AppearancePane />}
            {activePane === 'browsing' && (
              <section aria-label='Content preferences'>
                <div className='prefGroup'>
                  <Preference
                    label='Watch or Info page'
                    hint='Auto opens Watch from the player and Info elsewhere. Latest episodes still open the selected episode.'
                    device
                  >
                    <PreferenceMenu
                      label='Watch or Info page'
                      value={settings.watchOrInfo}
                      options={{ auto: 'Auto', watch: 'Watch', info: 'Info' }}
                      onChange={(watchOrInfo) => setSettings({ watchOrInfo })}
                    />
                  </Preference>
                  <Preference
                    label='Scoring system'
                    hint='Choose how to rate titles in your library.'
                  >
                    <PreferenceMenu
                      label='Scoring system'
                      value={settings.scoring}
                      options={{
                        auto: 'Automatic',
                        ten: '10 Point',
                        decimal: '10 Point Decimal',
                        hundred: '100 Point',
                        stars: '5 Star',
                        smiley: '3 Point Smiley',
                      }}
                      onChange={(scoring) => setSettings({ scoring })}
                    />
                  </Preference>
                  <Preference
                    label='Spoiler protection'
                    hint='Hide episode titles, descriptions and preview images on episode lists.'
                  >
                    <Switch
                      label='Spoiler protection'
                      checked={settings.hideSpoiler}
                      change={(hideSpoiler) => setSettings({ hideSpoiler })}
                    />
                  </Preference>
                  <Preference
                    label='Personalized discovery'
                    hint='Start Discover with suggestions based on your watch history or saved titles.'
                  >
                    <Switch
                      label='Personalized discovery'
                      checked={settings.personalized}
                      change={(personalized) => setSettings({ personalized })}
                    />
                  </Preference>
                </div>
              </section>
            )}
            {activePane === 'language' && (
              <div className='prefGroup'>
                <Preference
                  label='Title language'
                  hint='Choose how anime titles appear on cards and pages.'
                >
                  <PreferenceMenu
                    label='Title language'
                    value={settings.titleLanguage}
                    options={{
                      English: 'English',
                      Romaji: 'Romaji',
                      Native: 'Native',
                    }}
                    onChange={(titleLanguage) => setSettings({ titleLanguage })}
                  />
                </Preference>
                <Preference
                  label='Character name language'
                  hint='Choose how names appear in cast lists.'
                >
                  <PreferenceMenu
                    label='Character name language'
                    value={settings.characterNameLanguage}
                    options={{ Romaji: 'Romaji', Native: 'Native' }}
                    onChange={(characterNameLanguage) =>
                      setSettings({ characterNameLanguage })
                    }
                  />
                </Preference>
                <Preference
                  label='Default audio'
                  hint='Use this audio track when starting a new title.'
                >
                  <PreferenceMenu
                    label='Default audio'
                    value={settings.defaultLanguage}
                    options={{ sub: 'Subtitled', dub: 'Dubbed' }}
                    onChange={(defaultLanguage) =>
                      setSettings({ defaultLanguage })
                    }
                  />
                </Preference>
              </div>
            )}
            {activePane === 'playback' && (
              <>
                <section>
                  <h3>Playback</h3>
                  <div className='prefGroup'>
                    <Preference
                      label='Preferred server'
                      hint='Choose which type of player to try first when available.'
                    >
                      <PreferenceMenu
                        label='Preferred server'
                        value={settings.defaultServers}
                        options={{
                          Default: 'Automatic',
                          Direct: 'Direct',
                          Embed: 'Embedded',
                        }}
                        onChange={(defaultServers) =>
                          setSettings({ defaultServers })
                        }
                      />
                    </Preference>
                    <Preference
                      label='Pin player'
                      hint='Keep the video in view while scrolling through episode details.'
                    >
                      <Switch
                        label='Pin player'
                        checked={settings.pinPlayer}
                        change={(pinPlayer) => setSettings({ pinPlayer })}
                      />
                    </Preference>
                    <Preference
                      label='Autoplay'
                      hint='Start the video when the episode loads.'
                    >
                      <Switch
                        label='Autoplay'
                        checked={settings.autoPlay}
                        change={(autoPlay) => setSettings({ autoPlay })}
                      />
                    </Preference>
                    <Preference
                      label='Autoplay next'
                      hint='Play the next episode when this one ends.'
                    >
                      <Switch
                        label='Autoplay next'
                        checked={settings.autoNext}
                        change={(autoNext) => setSettings({ autoNext })}
                      />
                    </Preference>
                    <Preference
                      label='Auto-skip intro and outro'
                      hint='Skip opening and ending sequences when timings are available.'
                    >
                      <Switch
                        label='Auto-skip intro and outro'
                        checked={settings.autoSkip}
                        change={(autoSkip) => setSettings({ autoSkip })}
                      />
                    </Preference>
                  </div>
                </section>
                <section>
                  <h3>Watch page</h3>
                  <div className='prefGroup'>
                    <Preference
                      label='Episode list layout'
                      hint='Auto uses the available episode artwork and remembers your choice per title.'
                    >
                      <PreferenceMenu
                        label='Episode list layout'
                        value={settings.listLayout}
                        options={{
                          auto: 'Auto',
                          grid: 'Grid',
                          list: 'List',
                          imageList: 'Image list',
                        }}
                        onChange={(listLayout) => setSettings({ listLayout })}
                      />
                    </Preference>
                  </div>
                </section>
              </>
            )}
            {activePane === 'history' && (
              <>
                <section>
                  <h3>Watch history</h3>
                  <div className='prefGroup'>
                    <Preference
                      label='Pause watch history'
                      hint='Stop saving playback progress and hide Continue Watching until you resume.'
                    >
                      <Switch
                        label='Pause watch history'
                        checked={historyPaused}
                        change={setHistoryPaused}
                      />
                    </Preference>
                    <Preference
                      label='Watch history on home page'
                      hint='Show Continue Watching on the home page when history is active.'
                    >
                      <Switch
                        label='Watch history on home page'
                        checked={settings.showHistory}
                        change={(showHistory) => setSettings({ showHistory })}
                      />
                    </Preference>
                  </div>
                </section>
                <section>
                  <h3>Watchlist progress</h3>
                  <div className='prefGroup'>
                    <Preference
                      label='Auto Sync'
                      hint='Update the status of titles in My List as you watch on this device.'
                    >
                      <Switch
                        label='Auto Sync'
                        checked={settings.autoSync}
                        change={(autoSync) => setSettings({ autoSync })}
                      />
                    </Preference>
                    <Preference
                      label='Sync threshold'
                      hint='Count an episode toward completion after this much has played.'
                    >
                      <label className='prefThreshold'>
                        <input
                          type='range'
                          aria-label='Sync threshold'
                          min='0'
                          max='100'
                          step='5'
                          disabled={!settings.autoSync}
                          value={settings.syncThreshold}
                          onChange={(e) =>
                            setSettings({
                              syncThreshold: Number(e.currentTarget.value),
                            })
                          }
                        />
                        {settings.syncThreshold}%
                      </label>
                    </Preference>
                  </div>
                </section>
              </>
            )}
            {activePane === 'captions' && (
              <Card className='settingsCard'>
                <CardTitle>Captions</CardTitle>
                <CardHint>
                  Style subtitles for every episode. Changes apply the next time
                  a player opens, and you can also adjust them inside the
                  player.
                </CardHint>
                <PreviewStage
                  className='settingsPreview'
                  aria-label='Caption preview'
                >
                  <PreviewCaption style={previewStyle}>
                    This is how your captions will look.
                  </PreviewCaption>
                </PreviewStage>

                <SliderRow>
                  <SliderLabel>Text size</SliderLabel>
                  <Slider
                    type='range'
                    min={SUBTITLE_SIZE_RANGE[1]}
                    max={SUBTITLE_SIZE_RANGE[2]}
                    step={SUBTITLE_SIZE_RANGE[3]}
                    value={subtitlePrefs.size}
                    onChange={(event) =>
                      updateSubtitle({ size: event.target.value })
                    }
                    aria-label='Caption text size'
                  />
                  <SliderValue>{subtitlePrefs.size}%</SliderValue>
                </SliderRow>
                <SliderRow>
                  <SliderLabel>Position</SliderLabel>
                  <Slider
                    type='range'
                    min={positionRange[1]}
                    max={positionRange[2]}
                    step={positionRange[3]}
                    value={subtitlePrefs.position}
                    onChange={(event) =>
                      updateSubtitle({ position: event.target.value })
                    }
                    aria-label='Caption position'
                  />
                  <SliderValue>
                    {subtitlePrefs.position}
                    {fixedScale ? 'px' : '%'}
                  </SliderValue>
                </SliderRow>
                <SliderRow>
                  <SliderLabel>Outline</SliderLabel>
                  <Slider
                    type='range'
                    min={SUBTITLE_OUTLINE_RANGE[1]}
                    max={SUBTITLE_OUTLINE_RANGE[2]}
                    step={SUBTITLE_OUTLINE_RANGE[3]}
                    value={subtitlePrefs.outlineThickness}
                    onChange={(event) =>
                      updateSubtitle({ outlineThickness: event.target.value })
                    }
                    aria-label='Caption outline thickness'
                  />
                  <SliderValue>{subtitlePrefs.outlineThickness}</SliderValue>
                </SliderRow>

                <Row>
                  <RowCopy>
                    <RowTitle>Text colour</RowTitle>
                    <RowDesc>
                      Pick a colour with strong contrast against video.
                    </RowDesc>
                  </RowCopy>
                  <Select
                    aria-label='Caption text colour'
                    value={subtitlePrefs.color}
                    onChange={(event) =>
                      updateSubtitle({ color: event.target.value })
                    }
                  >
                    {SUBTITLE_COLOR_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </Select>
                </Row>
                <Row>
                  <RowCopy>
                    <RowTitle>Background</RowTitle>
                    <RowDesc>
                      Add a box behind captions for bright scenes.
                    </RowDesc>
                  </RowCopy>
                  <Segmented role='group' aria-label='Caption background'>
                    {SUBTITLE_BACKGROUND_OPTIONS.map((option) => (
                      <Segment
                        key={option.value}
                        type='button'
                        $active={subtitlePrefs.background === option.value}
                        aria-pressed={subtitlePrefs.background === option.value}
                        onClick={() =>
                          updateSubtitle({ background: option.value })
                        }
                      >
                        {option.label}
                      </Segment>
                    ))}
                  </Segmented>
                </Row>
                <Row>
                  <RowCopy>
                    <RowTitle>Font</RowTitle>
                    <RowDesc>
                      Choose the typeface used for subtitle lines.
                    </RowDesc>
                  </RowCopy>
                  <Select
                    aria-label='Caption font'
                    value={subtitlePrefs.font}
                    onChange={(event) =>
                      updateSubtitle({ font: event.target.value })
                    }
                  >
                    {SUBTITLE_FONT_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </Select>
                </Row>
                <Row>
                  <RowCopy>
                    <RowTitle>Opacity</RowTitle>
                    <RowDesc>Lower this if captions feel too bright.</RowDesc>
                  </RowCopy>
                  <Slider
                    style={{ maxWidth: '12rem' }}
                    type='range'
                    min={40}
                    max={100}
                    step={5}
                    value={subtitlePrefs.opacity}
                    onChange={(event) =>
                      updateSubtitle({ opacity: event.target.value })
                    }
                    aria-label='Caption opacity'
                  />
                </Row>
                <ButtonRow>
                  <Button
                    type='button'
                    onClick={() => {
                      const defaults = deviceSubtitleDefaults(
                        detectDeviceClass(readDeviceSignals()),
                      );
                      persistSubtitlePreferences(defaults);
                      setSubtitlePrefs(defaults);
                      showToast('Caption style reset', { type: 'success' });
                    }}
                  >
                    Reset caption style
                  </Button>
                </ButtonRow>
              </Card>
            )}

            {activePane === 'shortcuts' && (
              <Card className='settingsCard'>
                <CardTitle>Keyboard shortcuts</CardTitle>
                <CardHint>
                  Use these keys on any page or while watching.
                </CardHint>
                <ShortcutGrid>
                  {SHORTCUTS.map((item) => (
                    <ShortcutRow
                      className='settingsShortcutRow'
                      key={item.label}
                    >
                      <span>{item.label}</span>
                      <span style={{ display: 'inline-flex', gap: '0.3rem' }}>
                        {item.keys.map((key) => (
                          <Kbd className='settingsKbd' key={key}>
                            {key}
                          </Kbd>
                        ))}
                      </span>
                    </ShortcutRow>
                  ))}
                </ShortcutGrid>
              </Card>
            )}

            {activePane === 'data' && (
              <>
                <Card className='settingsCard'>
                  <CardTitle>Local data</CardTitle>
                  <CardHint>
                    Watch history, ratings and preferences stay in this browser.
                    Clear them whenever you like.
                  </CardHint>
                  <Row>
                    <RowCopy>
                      <RowTitle>Watch history</RowTitle>
                      <RowDesc>
                        Remove every watched episode, progress marker and
                        continue watching card on this device.
                      </RowDesc>
                    </RowCopy>
                    <Button
                      type='button'
                      $danger
                      onClick={() => armClear('history')}
                    >
                      {armedClear === 'history'
                        ? 'Click again to clear'
                        : 'Clear history'}
                    </Button>
                  </Row>
                </Card>

                <Card className='settingsCard'>
                  <CardTitle>Reset preferences</CardTitle>
                  <CardHint>
                    Restore the default theme, playback options and caption
                    style. Your watch history is not touched.
                  </CardHint>
                  <ButtonRow>
                    <Button type='button' $primary onClick={restoreDefaults}>
                      <FiCheck /> Restore defaults
                    </Button>
                  </ButtonRow>
                </Card>
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

export default Settings;
