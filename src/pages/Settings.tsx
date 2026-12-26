import { useEffect, useMemo, useRef, useState } from 'react';
import styled from 'styled-components';
import { useNavigate } from 'react-router-dom';
import {
  FiArrowLeft,
  FiCheck,
  FiMonitor,
  FiPlayCircle,
  FiTrash2,
  FiType,
  FiCommand,
  FiSearch,
  FiX,
} from 'react-icons/fi';
import { FaMoon, FaCat, FaLeaf } from 'react-icons/fa6';
import { useSettings } from '../providers/SettingsProvider';
import { useTheme } from '../components/ThemeContext';
import { useNsfw } from '../hooks/useNsfw';
import { showToast } from '../components/Toaster';
import { BRAND_LOGO } from '../lib/brand';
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

type PaneId = 'appearance' | 'playback' | 'captions' | 'shortcuts' | 'data';
type ThemeName = 'dark' | 'anilist' | 'catppuccin';

const THEMES: { id: ThemeName; label: string; hint: string; icon: React.ReactNode; swatch: string }[] = [
  { id: 'dark', label: 'Dark', hint: 'Charcoal glass and white', icon: <FaMoon />, swatch: '#eef2f8' },
  { id: 'anilist', label: 'AniList', hint: 'Deep navy and blue', icon: <FaLeaf />, swatch: '#3db4f2' },
  { id: 'catppuccin', label: 'Catppuccin', hint: 'Soft mocha pastels', icon: <FaCat />, swatch: '#cba6f7' },
];

const NAV_GROUPS: { label: string; items: { id: PaneId; label: string; icon: React.ReactNode }[] }[] = [
  {
    label: 'General',
    items: [
      { id: 'appearance', label: 'Appearance', icon: <FiMonitor /> },
      { id: 'playback', label: 'Playback', icon: <FiPlayCircle /> },
    ],
  },
  {
    label: 'Player',
    items: [
      { id: 'captions', label: 'Captions', icon: <FiType /> },
      { id: 'shortcuts', label: 'Shortcuts', icon: <FiCommand /> },
    ],
  },
  {
    label: 'Local data',
    items: [{ id: 'data', label: 'Storage', icon: <FiTrash2 /> }],
  },
];

const PANE_META: Record<PaneId, { title: string; hint: string }> = {
  appearance: { title: 'Appearance', hint: 'Choose how Zen looks, and what appears while you browse.' },
  playback: { title: 'Playback', hint: 'Set autoplay, skipping, audio and title language defaults.' },
  captions: { title: 'Captions', hint: 'Tune subtitle style, size and placement for the player.' },
  shortcuts: { title: 'Shortcuts', hint: 'Keyboard controls available anywhere in Zen.' },
  data: { title: 'Storage', hint: 'Manage watch history and local preferences on this device.' },
};

const Page = styled.main`
  width: min(100%, 74rem);
  margin: 0 auto;
  padding: 1.25rem 0 4rem;
  color: var(--global-text);
`;

const Header = styled.header`
  display: flex;
  align-items: flex-start;
  gap: 1rem;
  margin-bottom: 1.5rem;
`;

const BackButton = styled.button`
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  width: 2.75rem;
  height: 2.75rem;
  margin-top: 0.15rem;
  color: var(--global-text);
  cursor: pointer;
  background: var(--global-div);
  border: 1px solid var(--global-border-color);
  border-radius: 50%;
  transition: background 160ms ease, border-color 160ms ease, transform 160ms ease;

  &:hover {
    background: var(--global-div-tr);
    border-color: var(--primary-accent);
  }
  &:active {
    transform: scale(0.95);
  }
`;

const Kicker = styled.p`
  margin: 0 0 0.3rem;
  color: var(--primary-accent);
  font-size: 0.72rem;
  font-weight: 750;
  letter-spacing: 0.14em;
  text-transform: uppercase;
`;

const Title = styled.h1`
  margin: 0;
  font-size: clamp(1.9rem, 4vw, 2.7rem);
  font-weight: 800;
  letter-spacing: -0.045em;
  line-height: 1.05;
`;

const Lede = styled.p`
  max-width: 60ch;
  margin: 0.55rem 0 0;
  color: var(--global-text-muted-strong);
  font-size: 0.92rem;
  line-height: 1.6;
`;

const Layout = styled.div`
  display: grid;
  grid-template-columns: 14.5rem minmax(0, 1fr);
  gap: clamp(1rem, 2.5vw, 2rem);
  align-items: start;

  @media (max-width: 820px) {
    grid-template-columns: 1fr;
  }
`;

const NavRail = styled.nav`
  position: sticky;
  top: 5.5rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 0.85rem;
  background: var(--global-div);
  border: 1px solid var(--global-border-color);
  border-radius: 1rem;

  @media (max-width: 820px) {
    position: static;
    flex-direction: row;
    flex-wrap: wrap;
    gap: 0.5rem;
    padding: 0.45rem;
  }
`;

const NavGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.2rem;

  @media (max-width: 820px) {
    flex-direction: row;
    flex-wrap: wrap;
    gap: 0.35rem;
  }
`;

const NavGroupLabel = styled.span`
  padding: 0 0.55rem 0.35rem;
  color: var(--global-text-muted);
  font-size: 0.65rem;
  font-weight: 750;
  letter-spacing: 0.12em;
  text-transform: uppercase;

  @media (max-width: 820px) {
    display: none;
  }
`;

const NavItem = styled.button<{ $active: boolean }>`
  display: flex;
  align-items: center;
  gap: 0.65rem;
  min-height: 2.65rem;
  padding: 0.55rem 0.75rem;
  color: ${({ $active }) => ($active ? 'var(--global-text)' : 'var(--global-text-muted-strong)')};
  font-family: inherit;
  font-size: 0.86rem;
  font-weight: ${({ $active }) => ($active ? 700 : 550)};
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
  background: ${({ $active }) => ($active ? 'var(--primary-accent-tr)' : 'transparent')};
  border: 1px solid ${({ $active }) => ($active ? 'var(--primary-accent)' : 'transparent')};
  border-radius: 0.65rem;
  transition: background 160ms ease, color 160ms ease, border-color 160ms ease;

  svg {
    flex: 0 0 auto;
    font-size: 1rem;
    color: ${({ $active }) => ($active ? 'var(--primary-accent)' : 'var(--global-text-muted)')};
  }

  &:hover {
    color: var(--global-text);
    background: var(--global-div-tr);
  }
`;

const Content = styled.div`
  display: flex;
  flex-direction: column;
  gap: 1rem;
  min-width: 0;
`;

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

const ThemeGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.7rem;

  @media (max-width: 620px) {
    grid-template-columns: 1fr;
  }
`;

const ThemeCard = styled.button<{ $active: boolean }>`
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.8rem;
  color: var(--global-text);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  background: ${({ $active }) => ($active ? 'var(--primary-accent-tr)' : 'var(--global-secondary-bg)')};
  border: 1px solid ${({ $active }) => ($active ? 'var(--primary-accent)' : 'var(--global-border-color)')};
  border-radius: 0.8rem;
  transition: border-color 160ms ease, transform 160ms ease, background 160ms ease;

  &:hover {
    border-color: var(--primary-accent);
    transform: translateY(-1px);
  }
`;

const ThemeIcon = styled.span<{ $color: string }>`
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  width: 2.35rem;
  height: 2.35rem;
  color: ${({ $color }) => $color};
  font-size: 1.05rem;
  background: var(--global-primary-bg);
  border: 1px solid var(--global-border-color);
  border-radius: 0.65rem;
`;

const ThemeCopy = styled.span`
  display: flex;
  flex-direction: column;
  gap: 0.12rem;
  min-width: 0;

  strong {
    font-size: 0.86rem;
  }
  small {
    color: var(--global-text-muted);
    font-size: 0.72rem;
    line-height: 1.35;
  }
`;

const Toggle = styled.button<{ $on: boolean }>`
  position: relative;
  flex: 0 0 auto;
  width: 2.85rem;
  height: 1.6rem;
  padding: 0;
  cursor: pointer;
  background: ${({ $on }) => ($on ? 'var(--primary-accent)' : 'var(--global-border-color)')};
  border: none;
  border-radius: 999px;
  transition: background 160ms ease;

  &::after {
    content: '';
    position: absolute;
    top: 0.18rem;
    left: ${({ $on }) => ($on ? '1.43rem' : '0.18rem')};
    width: 1.24rem;
    height: 1.24rem;
    background: #fff;
    border-radius: 50%;
    box-shadow: 0 1px 4px rgb(0 0 0 / 35%);
    transition: left 160ms ease;
  }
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
  border: 1px solid ${({ $active }) => ($active ? 'var(--primary-accent)' : 'transparent')};
  border-radius: 0.45rem;
  transition: background 150ms ease, color 150ms ease;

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
    $primary ? 'var(--primary-accent)' : $danger ? 'rgb(255 92 61 / 10%)' : 'var(--global-secondary-bg)'};
  border: 1px solid
    ${({ $danger, $primary }) =>
      $primary ? 'var(--primary-accent)' : $danger ? 'rgb(255 92 61 / 45%)' : 'var(--global-border-color)'};
  border-radius: 0.6rem;
  transition: transform 150ms ease, filter 150ms ease, border-color 150ms ease;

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
  const { theme, setTheme } = useTheme();
  const { nsfwEnabled, updateNsfw } = useNsfw();
  const [activePane, setActivePane] = useState<PaneId>('appearance');
  const [paneQuery, setPaneQuery] = useState('');
  const filteredNavGroups = useMemo(() => {
    const needle = paneQuery.trim().toLowerCase();
    if (!needle) return NAV_GROUPS;
    return NAV_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter((item) => item.label.toLowerCase().includes(needle)),
    })).filter((group) => group.items.length > 0);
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
    });
    setTheme('dark');
    void updateNsfw(false);
    const defaults = deviceSubtitleDefaults(
      detectDeviceClass(readDeviceSignals()),
    );
    persistSubtitlePreferences(defaults);
    setSubtitlePrefs(defaults);
    showToast('Settings restored to defaults', { type: 'success' });
  };

  const renderToggleRow = (
    title: string,
    desc: string,
    on: boolean,
    onToggle: () => void,
  ) => (
    <Row>
      <RowCopy>
        <RowTitle>{title}</RowTitle>
        <RowDesc>{desc}</RowDesc>
      </RowCopy>
      <Toggle
        type='button'
        $on={on}
        role='switch'
        aria-checked={on}
        aria-label={title}
        onClick={onToggle}
      />
    </Row>
  );

  return (
    <Page className='settingsPage'>
      {!onClose && <SettingsMetadata />}
      <Header className='settingsHeader'>
        <BackButton className='settingsBack' type='button' onClick={onClose ?? (() => navigate(-1))} aria-label='Go back'>
          <FiArrowLeft />
        </BackButton>
        <div>
          <Kicker className='settingsKicker'>Preferences</Kicker>
          <Title className='settingsTitle'>Settings</Title>
          <Lede className='settingsLede'>
            Customize playback, captions and appearance. Zen saves your settings in this browser.
          </Lede>
        </div>
      </Header>

      <Layout className='settingsLayout'>
        <button
          className='settingsClose'
          type='button'
          onClick={onClose ?? (() => navigate(-1))}
          aria-label='Close settings'
        >
          <FiX aria-hidden='true' />
        </button>
        <NavRail className='settingsRail' aria-label='Settings sections'>
          {onClose && (
            <div className='settingsIdentity'>
              <img src={BRAND_LOGO} alt='' width='36' height='36' />
              <strong>Settings</strong>
            </div>
          )}
          <label className='settingsSearch'>
            <FiSearch aria-hidden='true' />
            <input
              type='search'
              value={paneQuery}
              onChange={(event) => setPaneQuery(event.target.value)}
              placeholder='Search settings'
              aria-label='Search settings sections'
            />
          </label>
          {filteredNavGroups.length === 0 ? (
            <p className='settingsRailEmpty'>No matching sections.</p>
          ) : (
            filteredNavGroups.map((group) => (
              <NavGroup key={group.label}>
                <NavGroupLabel>{group.label}</NavGroupLabel>
                {group.items.map((item) => (
                  <NavItem
                    className='settingsNavItem'
                    key={item.id}
                    type='button'
                    $active={activePane === item.id}
                    aria-current={activePane === item.id ? 'page' : undefined}
                    onClick={() => setActivePane(item.id)}
                  >
                    {item.icon}
                    {item.label}
                  </NavItem>
                ))}
              </NavGroup>
            ))
          )}
          <span className='settingsRailFoot'>Zen · Saved on this device</span>
        </NavRail>

        <Content key={activePane} className='settingsContent'>
          <div className='settingsPaneHead'>
            <h2>{PANE_META[activePane].title}</h2>
            <p>{PANE_META[activePane].hint}</p>
          </div>
          {activePane === 'appearance' && (
            <>
              <Card className='settingsCard'>
                <CardTitle>Theme</CardTitle>
                <CardHint>Pick the colour palette that feels best to you.</CardHint>
                <ThemeGrid>
                  {THEMES.map((item) => (
                    <ThemeCard
                      className='settingsThemeCard'
                      key={item.id}
                      type='button'
                      $active={theme === item.id}
                      aria-pressed={theme === item.id}
                      onClick={() => setTheme(item.id)}
                    >
                      <ThemeIcon className='settingsThemeIcon' $color={item.swatch}>{item.icon}</ThemeIcon>
                      <ThemeCopy>
                        <strong>{item.label}</strong>
                        <small>{item.hint}</small>
                      </ThemeCopy>
                    </ThemeCard>
                  ))}
                </ThemeGrid>
              </Card>

              <Card className='settingsCard'>
                <CardTitle>Content</CardTitle>
                <CardHint>Control what appears while you browse.</CardHint>
                {renderToggleRow(
                  'Show mature titles',
                  'Include titles marked as adult in search, rails and schedules.',
                  nsfwEnabled,
                  () => void updateNsfw(!nsfwEnabled),
                )}
                {renderToggleRow(
                  'Hide spoilers',
                  'Blur episode previews and descriptions on title pages.',
                  settings.hideSpoiler,
                  () => setSettings({ hideSpoiler: !settings.hideSpoiler }),
                )}
              </Card>
            </>
          )}

          {activePane === 'playback' && (
            <>
              <Card className='settingsCard'>
                <CardTitle>Playback</CardTitle>
                <CardHint>These choices apply to every episode you open.</CardHint>
                {renderToggleRow(
                  'Auto play',
                  'Start the episode as soon as the player is ready.',
                  settings.autoPlay,
                  () => setSettings({ autoPlay: !settings.autoPlay }),
                )}
                {renderToggleRow(
                  'Auto next episode',
                  'Move to the next episode when the current one ends.',
                  settings.autoNext,
                  () => setSettings({ autoNext: !settings.autoNext }),
                )}
                {renderToggleRow(
                  'Auto skip intro and outro',
                  'Jump past openings and endings when skip times are known.',
                  settings.autoSkip,
                  () => setSettings({ autoSkip: !settings.autoSkip }),
                )}
              </Card>

              <Card className='settingsCard'>
                <CardTitle>Language</CardTitle>
                <CardHint>Choose the default audio and how titles are shown.</CardHint>
                <Row>
                  <RowCopy>
                    <RowTitle>Preferred audio</RowTitle>
                    <RowDesc>Pick subtitled or dubbed audio when both exist.</RowDesc>
                  </RowCopy>
                  <Segmented role='group' aria-label='Preferred audio'>
                    {(['sub', 'dub'] as const).map((lang) => (
                      <Segment
                        key={lang}
                        type='button'
                        $active={settings.defaultLanguage === lang}
                        aria-pressed={settings.defaultLanguage === lang}
                        onClick={() => setSettings({ defaultLanguage: lang })}
                      >
                        {lang === 'sub' ? 'Sub' : 'Dub'}
                      </Segment>
                    ))}
                  </Segmented>
                </Row>
                <Row>
                  <RowCopy>
                    <RowTitle>Title language</RowTitle>
                    <RowDesc>Used for posters, cards and page headings.</RowDesc>
                  </RowCopy>
                  <Select
                    aria-label='Title language'
                    value={settings.titleLanguage}
                    onChange={(event) =>
                      setSettings({ titleLanguage: event.target.value })
                    }
                  >
                    <option value='English'>English</option>
                    <option value='Romaji'>Romaji</option>
                    <option value='Native'>Native</option>
                  </Select>
                </Row>
                <Row>
                  <RowCopy>
                    <RowTitle>Character names</RowTitle>
                    <RowDesc>Used in episode details and cast lists.</RowDesc>
                  </RowCopy>
                  <Select
                    aria-label='Character name language'
                    value={settings.characterNameLanguage}
                    onChange={(event) =>
                      setSettings({ characterNameLanguage: event.target.value })
                    }
                  >
                    <option value='Romaji'>Romaji</option>
                    <option value='Native'>Native</option>
                  </Select>
                </Row>
              </Card>
            </>
          )}

          {activePane === 'captions' && (
            <Card className='settingsCard'>
              <CardTitle>Captions</CardTitle>
              <CardHint>
                Style subtitles for every episode. Changes apply the next time a
                player opens, and you can also adjust them inside the player.
              </CardHint>
              <PreviewStage className='settingsPreview' aria-label='Caption preview'>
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
                  onChange={(event) => updateSubtitle({ size: event.target.value })}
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
                  <RowDesc>Pick a colour with strong contrast against video.</RowDesc>
                </RowCopy>
                <Select
                  aria-label='Caption text colour'
                  value={subtitlePrefs.color}
                  onChange={(event) => updateSubtitle({ color: event.target.value })}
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
                  <RowDesc>Add a box behind captions for bright scenes.</RowDesc>
                </RowCopy>
                <Segmented role='group' aria-label='Caption background'>
                  {SUBTITLE_BACKGROUND_OPTIONS.map((option) => (
                    <Segment
                      key={option.value}
                      type='button'
                      $active={subtitlePrefs.background === option.value}
                      aria-pressed={subtitlePrefs.background === option.value}
                      onClick={() => updateSubtitle({ background: option.value })}
                    >
                      {option.label}
                    </Segment>
                  ))}
                </Segmented>
              </Row>
              <Row>
                <RowCopy>
                  <RowTitle>Font</RowTitle>
                  <RowDesc>Choose the typeface used for subtitle lines.</RowDesc>
                </RowCopy>
                <Select
                  aria-label='Caption font'
                  value={subtitlePrefs.font}
                  onChange={(event) => updateSubtitle({ font: event.target.value })}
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
                  onChange={(event) => updateSubtitle({ opacity: event.target.value })}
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
              <CardHint>Use these keys on any page or while watching.</CardHint>
              <ShortcutGrid>
                {SHORTCUTS.map((item) => (
                  <ShortcutRow className='settingsShortcutRow' key={item.label}>
                    <span>{item.label}</span>
                    <span style={{ display: 'inline-flex', gap: '0.3rem' }}>
                      {item.keys.map((key) => (
                        <Kbd className='settingsKbd' key={key}>{key}</Kbd>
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
                      Remove every watched episode, progress marker and continue
                      watching card on this device.
                    </RowDesc>
                  </RowCopy>
                  <Button
                    type='button'
                    $danger
                    onClick={() => armClear('history')}
                  >
                    {armedClear === 'history' ? 'Click again to clear' : 'Clear history'}
                  </Button>
                </Row>
              </Card>

              <Card className='settingsCard'>
                <CardTitle>Reset preferences</CardTitle>
                <CardHint>
                  Restore the default theme, playback options and caption style.
                  Your watch history is not touched.
                </CardHint>
                <ButtonRow>
                  <Button type='button' $primary onClick={restoreDefaults}>
                    <FiCheck /> Restore defaults
                  </Button>
                </ButtonRow>
              </Card>
            </>
          )}
        </Content>
      </Layout>
    </Page>
  );
};

export default Settings;
