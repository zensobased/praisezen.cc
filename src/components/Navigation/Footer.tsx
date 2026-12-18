import { Link } from 'react-router-dom';
import { FaGithub } from 'react-icons/fa';
import { BRAND_LOGO } from '../../lib/brand';
import { useTheme } from '../ThemeContext';

const THEMES = ['dark', 'anilist', 'catppuccin'] as const;
type ThemeName = (typeof THEMES)[number];

const THEME_LABELS: Record<ThemeName, string> = {
  dark: 'Dark',
  anilist: 'AniList',
  catppuccin: 'Catppuccin',
};

const Footer = () => {
  const { theme, setTheme } = useTheme();

  return (
    <footer className='siteFooter'>
      <div className='footerTop'>
        <Link to='/' className='footerBrand' aria-label='Zen home'>
          <img src={BRAND_LOGO} alt='' width='32' height='32' />
          <span>Zen</span>
        </Link>

        <nav className='footerNav' aria-label='Footer'>
          <Link to='/about'>About</Link>
          <Link to='/faq'>FAQ</Link>
          <Link to='/privacy'>Privacy</Link>
          <Link to='/cookies'>Cookies</Link>
          <Link to='/terms'>Terms</Link>
          <Link to='/dmca'>DMCA</Link>
          <Link to='/license'>License</Link>
          <Link to='/community-guidelines'>Guidelines</Link>
        </nav>

        <div className='footerMeta'>
          <a href='mailto:sho.islam0311@proton.me'>Contact</a>
          <a
            href='https://github.com/zensobased/praisezen.cc'
            target='_blank'
            rel='noreferrer'
          >
            <FaGithub aria-hidden='true' />
            GitHub
          </a>
          <a
            href='https://github.com/zensobased/praisezen.cc/issues'
            target='_blank'
            rel='noreferrer'
          >
            Report an issue
          </a>
          <details className='footerTheme'>
            <summary>Theme</summary>
            <div className='footerThemeOptions'>
              {THEMES.map((name) => (
                <button
                  key={name}
                  type='button'
                  onClick={() => setTheme(name as never)}
                  data-current={theme === name}
                  aria-pressed={theme === name}
                >
                  {THEME_LABELS[name]}
                </button>
              ))}
            </div>
          </details>
        </div>
      </div>

      <div className='footerBottom'>
        <p className='footerDisclaimer'>
          Zen does not host, store, or distribute media files. All content is
          linked from third-party providers. Open-source anime catalog and watch
          client.
        </p>
        <span className='footerCopyright'>
          © 2026 Zen Contributors · AGPL-3.0 · v2.1.0
        </span>
      </div>

      <p className='footerAttribution'>
        This product uses TMDB and the TMDB APIs but is not endorsed, certified,
        or otherwise approved by TMDB. Not affiliated with AniList or any
        studio.
      </p>
    </footer>
  );
};

export default Footer;
