import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FaPlay } from 'react-icons/fa6';
import { FiChevronLeft, FiChevronRight } from 'react-icons/fi';
import type { Anime } from '../../hooks/animeInterface';
import { resolveDisplayTitle } from '../../lib/displayLanguage';
import { infoPathFor, watchPathFor } from '../../utils/animePaths';
import { ListButton } from '../Cards/ListButton';
import {picks} from '../../lib/spotlight';

type Spotlight = (typeof picks)[number];

function SpotlightTitle({ anime, name }: { anime: Spotlight; name: string }) {
  const logo = anime.logo;
  const [failed, setFailed] = useState(false);
  return (
    <h1>
      <Link to={infoPathFor(anime)}>
        {logo && !failed ? (
          <img src={logo} alt={name} onError={() => setFailed(true)} />
        ) : (
          name
        )}
      </Link>
    </h1>
  );
}

export function HomeCarousel({ data }: { data: Anime[] }) {
  // Use the full-resolution feature art, keeping the episode target current
  // when the live catalog has a more recent broadcast.
  const slides = useMemo(
    () =>
      picks.map((pick) => {
        const live = data.find((item) => item.id === pick.id);
        if (!live?.nextAiringEpisode) return pick;
        return {
          ...pick,
          currentEpisode: Math.max(
            pick.currentEpisode,
            live.nextAiringEpisode.episode - 1,
          ),
        };
      }),
    [data],
  );
  const [current, setCurrent] = useState(0);
  const index = current % slides.length;
  const anime = slides[index];
  const name = resolveDisplayTitle(anime.title);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(true);
  const section = useRef<HTMLElement>(null);
  const [backdrop, setBackdrop] = useState({ src: anime.cover, last: '' });

  useEffect(() => {
    if (!section.current || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) =>
      setVisible(entry.isIntersecting),
    );
    observer.observe(section.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (anime.cover === backdrop.src || anime.image === backdrop.src) return;
    const nextArt = new Image();
    nextArt.onload = () =>
      setBackdrop({ src: anime.cover, last: backdrop.src });
    nextArt.onerror = () =>
      setBackdrop({ src: anime.image, last: backdrop.src });
    nextArt.src = anime.cover;
    return () => {
      nextArt.onload = null;
      nextArt.onerror = null;
    };
  }, [anime.cover, anime.image, backdrop.src]);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const next = (index + 1) % slides.length;
  const previous = (index + slides.length - 1) % slides.length;
  useEffect(() => {
    if (
      paused ||
      !visible ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    const timer = window.setTimeout(() => setCurrent(next), 15000);
    return () => clearTimeout(timer);
  }, [next, paused, visible]);

  useEffect(() => {
    const image = new Image();
    image.fetchPriority = 'low';
    image.src = slides[next].cover;
    const title = new Image();
    title.fetchPriority = 'low';
    title.src = slides[next].logo;
  }, [slides, next]);

  const episode = anime.currentEpisode || undefined;
  const total = anime.totalEpisodes;
  return (
    <section
      ref={section}
      className='spotlight'
      aria-label='Featured anime'
      aria-roledescription='carousel'
      onFocus={() => setPaused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setPaused(false);
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') setCurrent(previous);
        if (e.key === 'ArrowRight') setCurrent(next);
      }}
      onTouchStart={(e) => {
        touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }}
      onTouchEnd={(e) => {
        if (!touch.current) return;
        const dx = e.changedTouches[0].clientX - touch.current.x;
        const dy = e.changedTouches[0].clientY - touch.current.y;
        if (Math.abs(dx) > Math.max(40, Math.abs(dy)))
          setCurrent(dx < 0 ? next : previous);
        touch.current = null;
      }}
    >
      <div className='spotlightScene' aria-hidden='true'>
        <div className='ambientArt'>
          {backdrop.last && (
            <img key={backdrop.last} src={backdrop.last} alt='' />
          )}
          <img key={backdrop.src} src={backdrop.src} alt='' />
        </div>
        <div className='featureArt'>
          {backdrop.last && (
            <img key={backdrop.last} src={backdrop.last} alt='' />
          )}
          <img
            key={backdrop.src}
            src={backdrop.src}
            alt=''
            fetchPriority='high'
          />
        </div>
      </div>
      <div className='featureInfo'>
        <SpotlightTitle key={anime.id} anime={anime} name={name} />
        <ul aria-label='Anime metadata'>
          {!!anime.releaseDate && <li>{anime.releaseDate}</li>}
          <li>
            {anime.type === 'TV'
              ? 'TV Series'
              : anime.type === 'MOVIE'
                ? 'Movie'
                : anime.type}
          </li>
          {!!total && (
            <li>
              {total} episode{total > 1 ? 's' : ''}
            </li>
          )}
          {(!total || (episode && episode < total)) && <li>Airing</li>}
        </ul>
        {anime.description && (
          <p>
            {anime.description
              .replace(/<[^>]+>/g, '')
              .replace(/\s+([.,!?])/g, '$1')
              .trim()}
          </p>
        )}
        <div className='spotlightActions'>
          <Link className='playEpisode' to={watchPathFor(anime, episode)}>
            <FaPlay />
            {episode ? 'Play episode ' + episode : 'Play'}
          </Link>
          <ListButton
            entry={{ id: anime.id, title: name, image: anime.image }}
            total={anime.totalEpisodes}
          />
        </div>
      </div>
      <div
        className='spotlightControls'
        role='group'
        aria-label='Featured anime slides'
      >
        <div>
          <button
            className='glass'
            type='button'
            aria-label='Previous spotlight'
            onClick={() => setCurrent(previous)}
          >
            <FiChevronLeft />
          </button>
          <button
            className='glass'
            type='button'
            aria-label='Next spotlight'
            onClick={() => setCurrent(next)}
          >
            <FiChevronRight />
          </button>
        </div>
        <div className='spotlightSteps'>
          {slides.map((item, i) => (
            <button
              type='button'
              key={item.id}
              aria-pressed={i === index}
              onClick={() => setCurrent(i)}
              aria-label={'Go to spotlight ' + (i + 1)}
              title={resolveDisplayTitle(item.title)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
