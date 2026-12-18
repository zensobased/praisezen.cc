import { FormEvent, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  FiBookmark,
  FiCalendar,
  FiChevronDown,
  FiClock,
  FiCompass,
  FiFilm,
  FiHome,
  FiInfo,
  FiSearch,
  FiSettings,
  FiShuffle,
  FiTv,
  FiVideo,
} from 'react-icons/fi';
import { BRAND_LOGO } from '../../lib/brand';
import { pickRandomAnime, warmRandomPool } from '../../lib/randomAnime';
import { infoPathFor } from '../../utils/animePaths';
import { showToast } from '../Toaster';

// Public chrome: brand at left, glass pill navigation centered, search pill
// and icon cluster at right. Miruro-style layout with no account surfaces.

const BROWSE_LINKS = [
  { to: '/trending', label: 'Trending', icon: FiCompass, hint: 'What everyone is watching' },
  { to: '/movies', label: 'Movies', icon: FiFilm, hint: 'Anime films and specials' },
  { to: '/series', label: 'Shows', icon: FiTv, hint: 'TV and web series' },
  { to: '/schedule', label: 'Schedule', icon: FiCalendar, hint: 'Airing calendar' },
  { to: '/shorts', label: 'Shorts', icon: FiVideo, hint: 'Quick clips' },
];

const Navbar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showBrowse, setShowBrowse] = useState(false);
  const [pickingRandom, setPickingRandom] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const menuRef = useRef<HTMLDivElement>(null);
  const browseRef = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    setShowMenu(false);
    setShowBrowse(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (menuRef.current && !menuRef.current.contains(target)) {
        setShowMenu(false);
      }
      if (browseRef.current && !browseRef.current.contains(target)) {
        setShowBrowse(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowMenu(false);
        setShowBrowse(false);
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
    const focusSearch = () => {
      const input = document.querySelector<HTMLInputElement>('.navSearch input');
      if (input) {
        input.focus();
        input.select();
      } else {
        navigate('/search');
      }
    };
    window.addEventListener('global-shortcuts:focus-search', focusSearch);
    return () =>
      window.removeEventListener('global-shortcuts:focus-search', focusSearch);
  }, [navigate]);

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
      setShowMenu(false);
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
    setShowMenu(false);
    setShowBrowse(false);
    navigate(query ? `/search?query=${encodeURIComponent(query)}` : '/search');
  };

  const browseActive = BROWSE_LINKS.some(
    (link) => location.pathname === link.to || location.pathname.startsWith(`${link.to}/`),
  );

  return (
    <header className={`topBar${scrolled ? ' scrolled' : ''}`}>
      <Link to='/' className='brandLockup' aria-label='Zen home'>
        <img src={BRAND_LOGO} alt='' width='32' height='32' />
        <span>Zen</span>
      </Link>

      <div className='navIsland'>
        <nav className='navPrimary' aria-label='Primary'>
          <NavLink
            to='/'
            end
            className={({ isActive }) => `navLink${isActive ? ' active' : ''}`}
          >
            <FiHome aria-hidden='true' />
            <span>Home</span>
          </NavLink>

          <div className='navBrowseWrap' ref={browseRef}>
            <button
              type='button'
              className={`navLink navBrowseBtn${browseActive || showBrowse ? ' active' : ''}`}
              aria-expanded={showBrowse}
              aria-haspopup='menu'
              aria-controls='nav-browse-menu'
              onClick={() => setShowBrowse((open) => !open)}
            >
              <FiCompass aria-hidden='true' />
              <span>Browse</span>
              <FiChevronDown aria-hidden='true' className='navBrowseCaret' />
            </button>
            <div
              id='nav-browse-menu'
              className={`browseMenu${showBrowse ? ' show' : ''}`}
              role='menu'
              aria-label='Browse'
            >
              {BROWSE_LINKS.map(({ to, label, icon: Icon, hint }) => (
                <Link
                  key={to}
                  to={to}
                  role='menuitem'
                  className={`browseMenuItem${location.pathname === to ? ' active' : ''}`}
                >
                  <span className='browseMenuIcon'>
                    <Icon aria-hidden='true' />
                  </span>
                  <span className='browseMenuText'>
                    <strong>{label}</strong>
                    <small>{hint}</small>
                  </span>
                </Link>
              ))}
            </div>
          </div>

          <NavLink
            to='/history'
            className={({ isActive }) => `navLink${isActive ? ' active' : ''}`}
          >
            <FiClock aria-hidden='true' />
            <span>History</span>
          </NavLink>

          <NavLink
            to='/lists'
            className={({ isActive }) => `navLink${isActive ? ' active' : ''}`}
          >
            <FiBookmark aria-hidden='true' />
            <span>My List</span>
          </NavLink>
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

          <div className='settingsWrap' ref={menuRef}>
            <button
              type='button'
              className='navIconButton'
              aria-label='Menu and settings'
              title='Menu and settings'
              aria-expanded={showMenu}
              aria-controls='global-settings-menu'
              onClick={() => setShowMenu((open) => !open)}
            >
              <FiSettings aria-hidden='true' />
            </button>

            <div
              id='global-settings-menu'
              className={`settingsMenu${showMenu ? ' show' : ''}`}
              role='menu'
              aria-label='Site menu'
            >
              <div className='menuHeading'>
                <span className='menuHeadingIcon' aria-hidden='true'>
                  <FiCompass size={16} />
                </span>
                <div className='menuHeadingText'>
                  <strong>Explore Zen</strong>
                  <span>Everything stays on this device</span>
                </div>
              </div>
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
                Schedule
              </Link>
              <Link to='/shorts' className='menuItem' role='menuitem'>
                <FiVideo aria-hidden='true' />
                Shorts
              </Link>
              <Link to='/lists' className='menuItem' role='menuitem'>
                <FiBookmark aria-hidden='true' />
                My List
              </Link>
              <div className='menuDivider' />
              <Link to='/about' className='menuItem' role='menuitem'>
                <FiInfo aria-hidden='true' />
                About Zen
              </Link>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
