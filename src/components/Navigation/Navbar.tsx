import { FormEvent, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  FiBell,
  FiBookmark,
  FiCalendar,
  FiClock,
  FiFilm,
  FiHome,
  FiLogIn,
  FiSearch,
  FiSettings,
  FiShuffle,
  FiTv,
  FiUser,
  FiVideo,
} from 'react-icons/fi';
import Notifications, { useNotifications } from '../Notifications';
import { useAuth as useSupabaseAuth } from '../../hooks/useAuth';
import { avatarUrl, defaultAvatar } from '../../lib/avatars';
import { BRAND_LOGO } from '../../lib/brand';
import { pickRandomAnime, warmRandomPool } from '../../lib/randomAnime';
import { setUnreadFavicon } from '../../lib/faviconBadge';
import { infoPathFor } from '../../utils/animePaths';
import { showToast } from '../Toaster';

// Public chrome: brand at left, glass pill navigation centered, search pill
// and icon cluster at right. The layout follows the clean streaming-shell
// language of modern anime sites while keeping Zen's routes and account menu.

const PRIMARY_LINKS = [
  { to: '/', label: 'Home', icon: FiHome, end: true },
  { to: '/movies', label: 'Movies', icon: FiFilm },
  { to: '/series', label: 'Shows', icon: FiTv },
  { to: '/lists', label: 'My List', icon: FiBookmark },
];

const Navbar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [pickingRandom, setPickingRandom] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const settingsRef = useRef<HTMLDivElement>(null);

  const supabaseAuth = useSupabaseAuth();
  const supabaseUser = supabaseAuth?.user ?? null;
  const supabaseProfile = supabaseAuth?.profile ?? null;
  const { unreadCount, refresh: refreshUnread } = useNotifications();

  // Mirror unread state onto the browser-tab favicon.
  useEffect(() => {
    setUnreadFavicon(unreadCount > 0);
  }, [unreadCount]);

  const displayName =
    supabaseProfile?.display_name ||
    supabaseProfile?.username ||
    'Zen member';
  const displayEmail = supabaseUser?.email || '';
  const avatar =
    (supabaseUser &&
      (supabaseAuth?.uploadedAvatarUrl ||
        avatarUrl(supabaseProfile?.avatar_url) ||
        defaultAvatar(supabaseUser.id).url)) ||
    null;
  const signedIn = Boolean(supabaseUser);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (location.pathname === '/search') {
      setSearchQuery(new URLSearchParams(location.search).get('query') || '');
    }
  }, [location.pathname, location.search]);

  const handleRandom = async () => {
    if (pickingRandom) return;
    setPickingRandom(true);
    try {
      const anime = await pickRandomAnime();
      if (!anime) {
        showToast('Could not pick a random title. Try again.', {
          type: 'error',
        });
        return;
      }
      setShowSettings(false);
      navigate(infoPathFor(anime));
    } catch {
      showToast('Could not pick a random title. Try again.', {
        type: 'error',
      });
    } finally {
      setPickingRandom(false);
    }
  };

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    const query = searchQuery.trim();
    setShowSettings(false);
    navigate(query ? `/search?query=${encodeURIComponent(query)}` : '/search');
  };

  useEffect(() => {
    setShowSettings(false);
    setShowNotifications(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (
        settingsRef.current &&
        !settingsRef.current.contains(event.target as Node)
      ) {
        setShowSettings(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowSettings(false);
        setShowNotifications(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    const openNotifications = () => {
      refreshUnread();
      setShowNotifications(true);
    };
    window.addEventListener('global-shortcuts:open-notifications', openNotifications);
    return () =>
      window.removeEventListener(
        'global-shortcuts:open-notifications',
        openNotifications,
      );
  }, [refreshUnread]);

  useEffect(() => {
    const focusSearch = () => navigate('/search');
    window.addEventListener('global-shortcuts:focus-search', focusSearch);
    return () =>
      window.removeEventListener('global-shortcuts:focus-search', focusSearch);
  }, [navigate]);

  return (
    <>
      <header className={`topBar${scrolled ? ' scrolled' : ''}`}>
        <Link to='/' className='brandLockup' aria-label='Zen home'>
          <img src={BRAND_LOGO} alt='' width='32' height='32' />
          <span>Zen</span>
        </Link>

        <div className='navIsland'>
          <nav className='navPrimary' aria-label='Primary'>
            {PRIMARY_LINKS.map((link) => {
              const Icon = link.icon;
              return (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.end}
                  className={({ isActive }) =>
                    `navLink${isActive ? ' active' : ''}`
                  }
                >
                  <Icon aria-hidden='true' />
                  <span>{link.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className='topActions'>
          <form className='navSearch' role='search' onSubmit={submitSearch}>
            <FiSearch aria-hidden='true' />
            <input
              type='search'
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder='Search anime...'
              aria-label='Search anime'
              autoComplete='off'
            />
          </form>

          <div className='navActions'>
            <button
              type='button'
              className='navIconButton navSearchMobile'
              aria-label='Search'
              title='Search'
              onClick={() => navigate('/search')}
            >
              <FiSearch aria-hidden='true' />
            </button>
            <button
              type='button'
              className='navIconButton'
              aria-label='Pick a random anime'
              title='Pick a random anime'
              onClick={() => void handleRandom()}
              onPointerEnter={() => void warmRandomPool().catch(() => {})}
              onFocus={() => void warmRandomPool().catch(() => {})}
              disabled={pickingRandom}
            >
              <FiShuffle
                aria-hidden='true'
                className={pickingRandom ? 'is-spinning' : undefined}
              />
            </button>

            <Link
              to={signedIn ? '/profile' : '/login'}
              className='navIconButton navProfileButton'
              aria-label={signedIn ? 'Profile' : 'Sign in'}
              title={signedIn ? 'Profile' : 'Sign in'}
            >
              {signedIn && avatar ? (
                <img
                  src={avatar}
                  alt=''
                  referrerPolicy='no-referrer'
                  className='navAvatar'
                />
              ) : signedIn ? (
                <FiUser aria-hidden='true' />
              ) : (
                <FiLogIn aria-hidden='true' />
              )}
            </Link>

            <div className='settingsWrap' ref={settingsRef}>
              <button
                type='button'
                className='navIconButton'
                aria-label={
                  unreadCount > 0
                    ? `Settings — ${unreadCount} unread notification${
                        unreadCount === 1 ? '' : 's'
                      }`
                    : 'Settings'
                }
                aria-expanded={showSettings}
                aria-controls='global-settings-menu'
                onClick={() => setShowSettings((open) => !open)}
              >
                <FiSettings aria-hidden='true' />
                {unreadCount > 0 && (
                  <span className='navNotifDot' aria-hidden='true' />
                )}
              </button>

              <div
                id='global-settings-menu'
                className={`settingsMenu${showSettings ? ' show' : ''}`}
                role='menu'
                aria-label='Account and site menu'
              >
                <div className='menuAccount'>
                  {avatar ? (
                    <img
                      src={avatar}
                      alt=''
                      referrerPolicy='no-referrer'
                      className='menuAvatar'
                    />
                  ) : (
                    <span className='menuAvatar' aria-hidden='true'>
                      <FiUser size={16} />
                    </span>
                  )}
                  <div className='menuAccountText'>
                    <strong>{signedIn ? displayName : 'Welcome to Zen'}</strong>
                    <span>
                      {signedIn
                        ? displayEmail || 'Signed in'
                        : 'Sign in to sync your list'}
                    </span>
                  </div>
                </div>

                {signedIn ? (
                  <Link to='/profile' className='menuItem' role='menuitem'>
                    <FiUser aria-hidden='true' />
                    Profile
                  </Link>
                ) : (
                  <Link
                    to='/login'
                    className='menuItem'
                    role='menuitem'
                  >
                    <FiLogIn aria-hidden='true' />
                    Sign in
                  </Link>
                )}

                <button
                  type='button'
                  className='menuItem'
                  role='menuitem'
                  onClick={() => {
                    setShowSettings(false);
                    refreshUnread();
                    setShowNotifications(true);
                  }}
                >
                  <FiBell aria-hidden='true' />
                  Notifications
                  {unreadCount > 0 && (
                    <span className='menuCount'>
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </button>
                <div className='menuDivider' />
                <Link to='/settings' className='menuItem' role='menuitem'>
                  <FiSettings aria-hidden='true' />
                  Settings
                </Link>
                <Link to='/history' className='menuItem' role='menuitem'>
                  <FiClock aria-hidden='true' />
                  Watch History
                </Link>
                <Link to='/schedule' className='menuItem' role='menuitem'>
                  <FiCalendar aria-hidden='true' />
                  Calendar
                </Link>
                <Link to='/shorts' className='menuItem' role='menuitem'>
                  <FiVideo aria-hidden='true' />
                  Shorts
                </Link>
              </div>
            </div>
          </div>
        </div>
      </header>

      <Notifications
        isOpen={showNotifications}
        onClose={() => setShowNotifications(false)}
      />
    </>
  );
};

export default Navbar;
