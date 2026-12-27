import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  FiX,
  FiHome,
  FiTrendingUp,
  FiCalendar,
  FiClock,
  FiSettings,
  FiCompass,
} from 'react-icons/fi';
import { useTheme } from '../ThemeContext';
import { BRAND_LOGO } from '../../lib/brand';

interface SideMenuProps {
  isOpen: boolean;
  onClose: () => void;
}

const THEMES = ['light', 'dark', 'black', 'system', 'anilist', 'catppuccin'] as const;
type ThemeName = (typeof THEMES)[number];

const THEME_LABELS: Record<ThemeName, string> = {
  light: 'Light',
  dark: 'Dark',
  black: 'Black',
  system: 'System',
  anilist: 'AniList',
  catppuccin: 'Catppuccin',
};

const NAV_ITEMS = [
  { name: 'Home', path: '/', icon: FiHome },
  { name: 'Browse', path: '/search', icon: FiCompass },
  { name: 'Trending', path: '/trending', icon: FiTrendingUp },
  { name: 'Schedule', path: '/schedule', icon: FiCalendar },
  { name: 'History', path: '/history', icon: FiClock },
];

const SideMenu = ({ isOpen, onClose }: SideMenuProps) => {
  const location = useLocation();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setMounted(true);
    } else {
      const timer = setTimeout(() => setMounted(false), 400);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location]);

  return (
    <>
      {mounted && (
        <div
          className={`sideMenuBackdrop ${isOpen ? 'open' : ''}`}
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      <div className={`sideMenu ${isOpen ? 'open' : ''}`} role="dialog" aria-label="Side Menu">
        <div className="sideMenuHeader">
          <Link to="/" className="sideMenuLogo" onClick={onClose} title="Zen">
            <img src={BRAND_LOGO} alt="Zen" />
          </Link>
          <button
            className="sideMenuClose"
            onClick={onClose}
            aria-label="Close Menu"
            tabIndex={-1}
          >
            <FiX />
          </button>
        </div>

        <nav className="sideMenuNav" aria-label="Side navigation">
          <div className="navList">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.name}
                  to={item.path}
                  className={`navItem ${isActive ? 'active' : ''}`}
                  onClick={onClose}
                >
                  <Icon className="navIcon" />
                  <span>{item.name}</span>
                </Link>
              );
            })}
          </div>
        </nav>

        <div className="themeSection">
          <div className="themeButtons">
            {THEMES.map((t) => (
              <button
                key={t}
                className="themeBtn"
                onClick={() => setTheme(t)}
                title={THEME_LABELS[t].toUpperCase()}
                aria-label={`Switch to ${THEME_LABELS[t]} theme`}
                data-current={theme === t ? 'true' : 'false'}
              >
                {THEME_LABELS[t]}
              </button>
            ))}
          </div>
        </div>

        <div className="bottomSection">
          <Link
            to="/settings"
            className="settingsBtn"
            onClick={onClose}
            aria-label="Settings"
            title="Settings"
          >
            <FiSettings />
            <span>Settings</span>
          </Link>
        </div>
      </div>
    </>
  );
};

export default SideMenu;
