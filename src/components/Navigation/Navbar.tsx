import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { FaCompass, FaHouse, FaClockRotateLeft } from 'react-icons/fa6';
import {
  FiMenu,
  FiBookmark,
  FiCalendar,
  FiCompass,
  FiFilm,
  FiSearch,
  FiSettings,
  FiShuffle,
  FiSidebar,
  FiTrendingUp,
  FiTv,
  FiX,
} from 'react-icons/fi';
import { PiMegaphoneSimple } from 'react-icons/pi';
import { pickRandomAnime, warmRandomPool } from '../../lib/randomAnime';
import { BRAND_LOGO, BRAND_WORDMARK } from '../../lib/brand';
import { Overlay } from '../ExploreShared';
import HeaderSearch from './HeaderSearch';
import { useGlobalShortcuts } from '../../hooks/useGlobalShortcuts';
import { infoPathFor } from '../../utils/animePaths';
import { showToast } from '../Toaster';
import BottomNav from './BottomNav';
import PageScroll from './PageScroll';

const Settings = lazy(() => import('../../pages/Settings'));

const browseLinks = [
  { to: '/trending', label: 'Trending', icon: FiTrendingUp },
  { to: '/discover', label: 'Discover', icon: FiCompass },
  { to: '/movies', label: 'Movies', icon: FiFilm },
  { to: '/series', label: 'Shows', icon: FiTv },
];

function usePreference(key: string) {
  const [enabled, setEnabled] = useState(() => {
    try {
      return localStorage.getItem(key) === '1';
    } catch {
      return false;
    }
  });
  return [
    enabled,
    () => {
      setEnabled(!enabled);
      try {
        localStorage.setItem(key, enabled ? '0' : '1');
      } catch {
        /* session only */
      }
    },
  ] as const;
}

function Notices() {
  const [hideSchedule, dismissSchedule] = usePreference('zen:notice-schedule');
  if (hideSchedule) return null;
  return (
    <div className='announcements'>
      <div className='announcement amber' role='status'>
        <PiMegaphoneSimple className='announcementIcon' />
        <span>
          Check the <strong>airing schedule</strong> for new episodes. Release
          times are shown in your local time.
        </span>
        <Link to='/schedule'>See schedule</Link>
        <button
          aria-label='Dismiss schedule announcement'
          onClick={dismissSchedule}
        >
          <FiX />
        </button>
      </div>
    </div>
  );
}

export function SiteFooter() {
  const [news, setNews] = useState(false);
  const { pathname } = useLocation();
  if (pathname.startsWith('/watch/')) return null;
  return (
    <footer className='siteFooter'>
      <Link to='/' aria-label='Zen home'>
        <img src={BRAND_LOGO} alt='' width='36' height='36' />
      </Link>
      <nav aria-label='Footer'>
        <button className='newsTrigger' onClick={() => setNews(true)}>
          What’s new
        </button>
        <Link to='/faq'>FAQ</Link>
        <Link to='/privacy'>Privacy</Link>
        <Link to='/terms'>Terms</Link>
        <Link to='/cookies'>Cookies</Link>
        <Link to='/license'>License</Link>
      </nav>
      {news && (
        <Overlay title='What’s new' close={() => setNews(false)}>
          <div
            className='stackForm'
            onClick={(e) => {
              if ((e.target as Element).closest('a')) setNews(false);
            }}
          >
            <Link to='/discover'>
              Discover a new series by genre or get a pick from your list.
            </Link>
            <Link to='/lists'>Keep track of saved titles in My List.</Link>
            <Link to='/trending'>Browse seasonal rankings by year.</Link>
          </div>
        </Overlay>
      )}
    </footer>
  );
}

export default function Navbar() {
  useGlobalShortcuts();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const dialog = useRef<HTMLDialogElement>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [side, toggleSide] = usePreference('zen:side-navigation');
  const [menu, setMenu] = useState<'browse' | 'more' | null>(null);
  const [picking, setPicking] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  function openSettings() {
    setMenu(null);
    setSearchOpen(false);
    setSettingsOpen(true);
    dialog.current?.showModal();
  }

  useEffect(() => {
    const toggleSettings = () => {
      if (pathname === '/settings') navigate(-1);
      else if (dialog.current?.open) dialog.current.close();
      else openSettings();
    };
    window.addEventListener('global-shortcuts:toggle-settings', toggleSettings);
    return () =>
      window.removeEventListener(
        'global-shortcuts:toggle-settings',
        toggleSettings,
      );
  }, [navigate, pathname]);

  function focusSearch() {
    setMenu(null);
    setSearchOpen(true);
    requestAnimationFrame(() => {
      input.current?.focus();
      input.current?.select();
    });
  }

  useEffect(() => {
    setMenu(null);
    setSearchOpen(false);
    dialog.current?.close();
  }, [pathname, search]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Element;
      if (!target.closest('.menuAnchor')) setMenu(null);
      if (!target.closest('.headerSearch, .openSearch')) setSearchOpen(false);
    };
    const close = () => {
      setMenu(null);
      setSearchOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', onKey);
    window.addEventListener('global-shortcuts:focus-search', focusSearch);
    window.addEventListener('global-shortcuts:close-sidemenu', close);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('global-shortcuts:focus-search', focusSearch);
      window.removeEventListener('global-shortcuts:close-sidemenu', close);
    };
  }, []);

  async function randomAnime() {
    if (picking) return;
    setPicking(true);
    try {
      const anime = await pickRandomAnime();
      if (anime) navigate(infoPathFor(anime));
      else
        showToast('Could not pick a random title. Try again.', {
          type: 'error',
        });
    } catch {
      showToast('Could not pick a random title. Try again.', { type: 'error' });
    } finally {
      setPicking(false);
    }
  }

  const randomButton = (
    <button
      aria-label='Random anime'
      title='Random anime'
      onClick={randomAnime}
      disabled={picking}
      onPointerEnter={() => void warmRandomPool().catch(() => {})}
    >
      <FiShuffle />
      <span>{picking ? 'Choosing…' : 'Random anime'}</span>
    </button>
  );
  const settingsLink = (
    <NavLink
      aria-label='Settings'
      title='Settings'
      to='/settings'
      onClick={(e) => {
        if (
          e.metaKey ||
          e.ctrlKey ||
          e.shiftKey ||
          e.altKey ||
          pathname === '/settings'
        )
          return;
        e.preventDefault();
        openSettings();
      }}
    >
      <FiSettings />
      <span>Settings</span>
    </NavLink>
  );
  function mobileMenu() {
    return (
      <div
        className='menuAnchor'
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setMenu(null);
        }}
      >
        <button
          className='glass'
          aria-label='More options'
          aria-expanded={menu === 'more'}
          onClick={() => setMenu(menu === 'more' ? null : 'more')}
        >
          <FiMenu />
        </button>
        {menu === 'more' && (
          <div className='siteMenu' onClick={() => setMenu(null)}>
            <Link to='/schedule'>
              <FiCalendar />
              Schedule
            </Link>
            <Link to='/lists'>
              <FiBookmark />
              My List
            </Link>
            <Link to='/history'>
              <FaClockRotateLeft />
              History
            </Link>
            {settingsLink}
            {randomButton}
            {pathname.startsWith('/watch/') &&
              browseLinks.map(({ to, label, icon: Icon }) => (
                <Link key={to} to={to}>
                  <Icon />
                  {label}
                </Link>
              ))}
          </div>
        )}
      </div>
    );
  }
  function menuButton(id: 'browse') {
    const title = 'Browse';
    const items = browseLinks;
    const active = items.some((link) => link.to === pathname);
    return (
      <div
        className='menuAnchor'
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setMenu(null);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape')
            e.currentTarget.querySelector('button')?.focus();
          if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return;
          e.preventDefault();
          const root = e.currentTarget;
          setMenu(id);
          requestAnimationFrame(() => {
            const options = root.querySelectorAll<HTMLElement>(
              '.siteMenu :is(a,button)',
            );
            const index = Array.from(options).findIndex(
              (option) => option === document.activeElement,
            );
            const next =
              e.key === 'ArrowDown'
                ? index + 1
                : index <= 0
                  ? options.length - 1
                  : index - 1;
            options[next % options.length]?.focus();
          });
        }}
      >
        <button
          type='button'
          className={active || menu === id ? 'active' : ''}
          aria-expanded={menu === id}
          aria-label={title}
          onClick={() => setMenu(menu === id ? null : id)}
        >
          <FaCompass />
          <span>{title}</span>
        </button>
        {menu === id && (
          <div className='siteMenu' onClick={() => setMenu(null)}>
            {items.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to}>
                <Icon />
                {label}
              </NavLink>
            ))}
          </div>
        )}
      </div>
    );
  }
  const links = (
    <>
      <NavLink to='/' aria-label='Home' end>
        <FaHouse />
        <span>Home</span>
      </NavLink>
      {menuButton('browse')}
      <i className='navRule' />
      <NavLink to='/schedule' aria-label='Schedule'>
        <FiCalendar />
        <span>Schedule</span>
      </NavLink>
      <NavLink to='/history' aria-label='History'>
        <FaClockRotateLeft />
        <span>History</span>
      </NavLink>
      <NavLink to='/lists' aria-label='My List'>
        <FiBookmark />
        <span>My List</span>
      </NavLink>
    </>
  );

  const positionLabel = side
    ? 'Move navigation to the top'
    : 'Move navigation to the side';
  return (
    <>
      <header
        className={
          'siteBar' + (scrolled ? ' compact' : '') + (side ? ' side' : '')
        }
      >
        <div className='desktopDock glass'>
          <Link to='/' className='wordmark' aria-label='Zen home'>
            <img src={BRAND_WORDMARK} alt='' />
            <img className='compactMark' src={BRAND_LOGO} alt='' />
          </Link>
          <nav aria-label='Main navigation'>
            {links}
            <i className='navRule' />
            <button
              aria-label={positionLabel}
              aria-pressed={side}
              title={positionLabel}
              onClick={toggleSide}
            >
              <FiSidebar />
            </button>
            {settingsLink}
            {randomButton}
          </nav>
        </div>
        <HeaderSearch input={input} open={searchOpen} setOpen={setSearchOpen} />
        <div className='phoneTools'>
          <button
            className='openSearch glass'
            aria-label='Open search'
            onClick={focusSearch}
          >
            <FiSearch />
          </button>
          {mobileMenu()}
        </div>
      </header>
      <Notices />
      <PageScroll />
      <BottomNav>{links}</BottomNav>
      <dialog
        className='settingsDialog'
        aria-label='Settings'
        ref={dialog}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
        onClose={() => setSettingsOpen(false)}
      >
        {settingsOpen && (
          <Suspense fallback={<p role='status'>Loading settings…</p>}>
            <Settings onClose={() => dialog.current?.close()} />
          </Suspense>
        )}
      </dialog>
    </>
  );
}
