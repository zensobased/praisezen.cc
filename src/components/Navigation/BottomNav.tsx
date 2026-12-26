import { type ReactNode, useEffect, useState, useRef } from 'react';
import { FiMoreHorizontal } from 'react-icons/fi';
import { useLocation } from 'react-router-dom';

const hiddenPages = ['/privacy', '/terms', '/license', '/cookies'];

export default function BottomNav({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const hidden =
    pathname.startsWith('/watch/') || hiddenPages.includes(pathname);
  useEffect(() => {
    document.body.classList.toggle('has-bottom-nav', !hidden);
    return () => document.body.classList.remove('has-bottom-nav');
  }, [hidden]);

  const [folded, setFolded] = useState(false);
  const dock = useRef<HTMLElement>(null);
  useEffect(() => {
    setFolded(false);
    if (hidden) return;
    const mobile = window.matchMedia('(max-width: 899px)');
    let last = window.scrollY;
    const scroll = () => {
      const y = Math.max(0, window.scrollY);
      if (y < 50 || !mobile.matches) setFolded(false);
      else if (Math.abs(y - last) < 10) return;
      else if (!dock.current?.contains(document.activeElement))
        setFolded(y > last);
      last = y;
    };
    window.addEventListener('scroll', scroll, { passive: true });
    mobile.addEventListener('change', scroll);
    return () => {
      window.removeEventListener('scroll', scroll);
      mobile.removeEventListener('change', scroll);
    };
  }, [hidden, pathname]);
  if (hidden) return null;
  return (
    <nav
      ref={dock}
      className={'mobileDock glass' + (folded ? ' folded' : '')}
      aria-label='Mobile navigation'
    >
      {folded ? (
        <button
          className='expandDock'
          type='button'
          aria-label='More navigation'
          aria-expanded={false}
          onClick={() => setFolded(false)}
        >
          <FiMoreHorizontal />
        </button>
      ) : (
        children
      )}
    </nav>
  );
}
