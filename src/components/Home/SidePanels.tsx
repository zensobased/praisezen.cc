import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { IoChevronBack, IoChevronForward } from 'react-icons/io5';
import type { Anime } from '../../hooks/animeInterface';
import CardItem from '../Cards/CardItem';

export function SidePanel({
  title,
  animeData,
  loading,
  ranked,
  listPath,
}: {
  title: string;
  animeData: Anime[];
  loading: boolean;
  ranked?: boolean;
  listPath: string;
}) {
  const visible = animeData.slice(0, 10);
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [canScroll, setCanScroll] = useState({ left: false, right: false });

  const updateArrows = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    const next = {
      left: el.scrollLeft > 4,
      right: maxScroll > 4 && el.scrollLeft < maxScroll - 4,
    };
    setCanScroll((prev) =>
      prev.left === next.left && prev.right === next.right ? prev : next,
    );
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    updateArrows();
    el.addEventListener('scroll', updateArrows, { passive: true });
    window.addEventListener('resize', updateArrows);
    const timer = window.setTimeout(updateArrows, 200);
    return () => {
      el.removeEventListener('scroll', updateArrows);
      window.removeEventListener('resize', updateArrows);
      window.clearTimeout(timer);
    };
  }, [updateArrows, loading, visible.length]);

  const scrollRail = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const amount = Math.max(el.clientWidth * 0.8, 280);
    el.scrollBy({ left: direction * amount, behavior: 'smooth' });
  };

  if (!loading && !visible.length) return null;
  return (
    <section className='showRail' aria-label={title}>
      <Link className='sectionLink' to={listPath}>
        <h2>{title}</h2>
        <IoChevronForward />
      </Link>
      <div className='railViewport'>
        <div
          className='showStrip'
          ref={scrollerRef}
          aria-label={title + ' carousel'}
        >
          {loading
            ? Array.from({ length: 8 }, (_, i) => (
                <div key={i} className='posterPlaceholder' />
              ))
            : visible.map((anime, i) => (
                <CardItem
                  key={anime.id}
                  anime={anime}
                  posterOnly
                  rank={ranked ? i + 1 : undefined}
                />
              ))}
        </div>
        {canScroll.left && (
          <button
            className='glass'
            aria-label={'Previous ' + title}
            onClick={() => scrollRail(-1)}
          >
            <IoChevronBack />
          </button>
        )}
        {canScroll.right && (
          <button
            className='glass right'
            aria-label={'Next ' + title}
            onClick={() => scrollRail(1)}
          >
            <IoChevronForward />
          </button>
        )}
      </div>
    </section>
  );
}

export default SidePanel;
