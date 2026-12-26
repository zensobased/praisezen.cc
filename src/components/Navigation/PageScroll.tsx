import { useEffect, useRef } from 'react';

/** A thin, draggable scroll thumb without reserving space in the page grid. */
export default function PageScroll() {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const slider = ref.current;
    if (!slider) return;
    const sync = () => {
      slider.value = String(window.scrollY);
    };
    const resize = () => {
      const height = document.documentElement.scrollHeight;
      const viewport = document.documentElement.clientHeight;
      slider.hidden = height <= viewport;
      slider.max = String(Math.max(0, height - viewport));
      slider.style.setProperty(
        '--thumb-height',
        Math.max(30, (viewport * viewport) / height) + 'px',
      );
      sync();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(document.body);
    window.addEventListener('resize', resize);
    window.addEventListener('scroll', sync, { passive: true });
    resize();
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', sync);
    };
  }, []);
  return (
    <input
      ref={ref}
      type='range'
      min='0'
      defaultValue='0'
      className='pageScroll'
      aria-label='Page scroll position'
      aria-orientation='vertical'
      onKeyDown={(e) => {
        if (e.key !== 'PageDown' && e.key !== 'PageUp') return;
        e.preventDefault();
        window.scrollBy({
          top: window.innerHeight * (e.key === 'PageDown' ? 0.9 : -0.9),
          behavior: 'instant',
        });
      }}
      onInput={(e) =>
        window.scrollTo({
          top: e.currentTarget.valueAsNumber,
          behavior: 'instant',
        })
      }
    />
  );
}
