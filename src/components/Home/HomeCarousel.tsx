import { FC, useEffect, useMemo, useRef, useState } from 'react';
import styled from 'styled-components';
import { Link } from 'react-router-dom';
import { MdInfoOutline } from 'react-icons/md';
import { IoChevronBack, IoChevronForward } from 'react-icons/io5';
import {
  FaBookmark,
  FaRegBookmark,
  FaRegCalendar,
  FaRegCirclePlay,
  FaStar,
} from 'react-icons/fa6';
import { Swiper, SwiperSlide, useSwiperSlide } from 'swiper/react';
import type { Swiper as SwiperClass } from 'swiper';
import { Autoplay, EffectFade, Keyboard } from 'swiper/modules';
import 'swiper/swiper-bundle.css';
import type { Anime } from '../../hooks/animeInterface';
import { resolveDisplayTitle } from '../../lib/displayLanguage';
import { useTitleLogo } from '../../lib/titleLogo';
import { infoPathFor, watchPathFor } from '../../utils/animePaths';
import { useBookmarks } from '../../hooks/useBookmarks';
import { showToast } from '../Toaster';

// Hero carousel — fade crossfade swiper with the action
// buttons, airing badge and ‹ n / N › pager rendered outside the swiper.
// Slide content block bottom-left with animated slide transforms; title uses
// the per-anime gradient (--home-carousel-title-*).

/* Cinematic full-bleed hero — edge-to-edge backdrop that runs under the
   floating chrome bar, left-aligned content column, crisp white primary
   CTA. Breaks out of the body's inline padding with the 50vw technique
   (html/body carry overflow-x: clip, so no scrollbar can appear). */
const Wrapper = styled.div`
  position: relative;
  width: 100vw;
  margin-top: calc(-1 * var(--shell-top));
  margin-left: calc(50% - 50vw);
  height: min(78svh, 52rem);
  min-height: 34rem;
  overflow: hidden;
  user-select: none;
  background: #080808;

  @media (max-width: 1000px) {
    height: min(72svh, 42rem);
  }
  @media (max-width: 500px) {
    height: min(66svh, 36rem);
    min-height: 27rem;
  }
`;

const HeroSwiper = styled(Swiper)`
  height: 100%;
  touch-action: pan-y;
`;

const Slide = styled(SwiperSlide)`
  position: relative;
`;

const ImageContainer = styled.div`
  position: relative;
  width: 100%;
  height: 100%;
`;

const SlideImage = styled.img`
  position: absolute;
  width: 100%;
  height: 100%;
  object-fit: cover;
  background-color: transparent;
  transition: opacity 0.5s ease-in-out;
`;

const ContentContainer = styled.div`
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  height: 100%;
  pointer-events: none;
`;

const DarkOverlay = styled.div`
  position: absolute;
  inset: 0;
  z-index: var(--z-index-above, 2);
  pointer-events: none;
  background:
    linear-gradient(
      180deg,
      rgba(8, 8, 8, 0) 36%,
      rgba(8, 8, 8, 0.66) 72%,
      #080808 100%
    ),
    linear-gradient(
      90deg,
      rgb(0 0 0 / 62%) 0%,
      rgb(0 0 0 / 24%) 44%,
      transparent 72%
    );
`;

/* Shared cinematic side inset for the hero content column and CTAs. */
const ContentDetails = styled.div`
  position: absolute;
  bottom: clamp(8.7rem, 15vh, 11.5rem);
  left: clamp(1.25rem, 3vw, 2.75rem);
  z-index: var(--z-index-sticky, 4);
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  max-width: min(42rem, 64%);
  padding: 0.5rem 0 0;
  overflow: hidden;
  transition:
    transform 0.4s ease-in-out,
    opacity 0.4s ease-in-out;

  @media (max-width: 1000px) {
    bottom: 8.6rem;
    max-width: min(34rem, 88%);
  }
  @media (max-width: 500px) {
    right: 1.25rem;
    bottom: 8.1rem;
    max-width: 100%;
    max-height: 17rem;
    padding: 0;
  }
`;

const DetailsRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem 0.8rem;
  justify-content: flex-start;
  align-items: center;
`;

const InfoItem = styled.span`
  display: flex;
  flex-shrink: 0;
  gap: 0.3rem;
  align-items: center;
  font-size: clamp(0.78rem, 1.15vw, 0.86rem);
  font-weight: 500;
  color: var(--ink-soft);

  svg {
    color: var(--global-text-muted);
  }
`;

const TitleText = styled.div`
  font-size: clamp(2.6rem, 6.4vw, 5.4rem);
  font-weight: 800;
  letter-spacing: -0.055em;
  line-height: 0.92;
  color: var(--home-carousel-title-color, var(--global-text));
  text-align: left;
  text-shadow: 0 4px 40px rgb(0 0 0 / 55%);
`;

// TVDB clearlogo wordmark — replaces the text title when the artwork exists
// (like the big hero banners). Left-aligned, height-capped, with the plain
// text title restored on load failure.
const TitleImage = styled.img`
  display: block;
  align-self: flex-start;
  max-height: clamp(4.5rem, 11vw, 9rem);
  max-width: min(36rem, 100%);
  object-fit: contain;
  object-position: left center;
  filter: drop-shadow(0 2px 16px rgba(0, 0, 0, 0.6));
  animation: fadeIn 0.4s ease-in-out;

  @media (max-width: 500px) {
    max-height: 3.5rem;
  }
`;

const DescriptionText = styled.p`
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  max-width: 48ch;
  font-size: clamp(0.86rem, 1.25vw, 0.94rem);
  line-height: 1.58;
  color: rgba(232, 232, 232, 0.82);
  text-align: left;
  text-overflow: ellipsis;
  white-space: normal;
  transition: 0.2s ease-in-out;
  -webkit-box-orient: vertical;
  line-clamp: 3;
  -webkit-line-clamp: 3;
  text-shadow: 0 1px 12px rgb(0 0 0 / 65%);

  @media (max-width: 1000px) {
    line-clamp: 2;
    -webkit-line-clamp: 2;
  }
  @media (max-width: 800px) {
    display: none;
  }
`;

const ActionButtons = styled.div`
  position: absolute;
  bottom: clamp(3.6rem, 7.3vh, 5rem);
  left: clamp(1.25rem, 3vw, 2.75rem);
  z-index: var(--z-index-sticky, 4);
  display: flex;
  gap: 0.55rem;
  align-items: center;
  pointer-events: none;

  @media (max-width: 500px) {
    right: 1.25rem;
    bottom: 2.15rem;
    gap: 0.5rem;
  }
`;

/* Primary = crisp white block with dark text (theatre Play), secondary =
   quiet glass square. 6px radius — the house button shape. */
const ActionButton = styled(Link)`
  display: flex;
  gap: 0.5rem;
  align-items: center;
  justify-content: center;
  height: 2.75rem;
  padding: 0 1.25rem;
  font-size: 0.86rem;
  font-weight: 600;
  color: var(--global-text);
  text-align: center;
  text-decoration: none;
  pointer-events: auto;
  cursor: pointer;
  background: rgba(22, 22, 22, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: var(--radius-pill);
  backdrop-filter: blur(12px);
  transition: transform 0.2s ease-in-out, background 0.2s ease;

  &:active {
    transform: scale(0.97);
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: rgba(255, 255, 255, 0.14);
      transform: translateY(-1px);
    }
  }

  &[data-variant='primary'] {
    color: #080808;
    background: #f5f5f5;
    border-color: #f5f5f5;
  }

  &[data-variant='primary']:active {
    transform: scale(0.97);
  }

  @media (hover: hover) and (pointer: fine) {
    &[data-variant='primary']:hover {
      background: #ffffff;
      border-color: #ffffff;
      transform: translateY(-1px);
    }
  }

  &[data-variant='secondary'] {
    width: 2.75rem;
    padding: 0;
    border-radius: 50%;
  }

  &[data-variant='secondary'] span {
    display: none;
  }

  @media (max-width: 500px) {
    height: 2.75rem;
    padding: 0 1rem;
    font-size: 0.82rem;
  }

  &[data-variant='secondary'] {
    width: 2.75rem;
    padding: 0;
  }
`;

const HeroListButton = styled.button`
  display: flex;
  gap: 0.5rem;
  align-items: center;
  justify-content: center;
  height: 2.75rem;
  padding: 0 1.15rem;
  color: var(--global-text);
  font-family: inherit;
  font-size: 0.86rem;
  font-weight: 600;
  white-space: nowrap;
  pointer-events: auto;
  cursor: pointer;
  background: rgba(22, 22, 22, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: var(--radius-pill);
  backdrop-filter: blur(12px);
  transition: transform 0.2s ease-in-out, background 0.2s ease, border-color 0.2s ease;

  &:active {
    transform: scale(0.97);
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: rgba(255, 255, 255, 0.14);
      transform: translateY(-1px);
    }
  }
  &[data-saved='true'] {
    color: #080808;
    background: #f5f5f5;
    border-color: #f5f5f5;
  }
  @media (max-width: 500px) {
    height: 2.75rem;
    padding: 0 0.9rem;
    font-size: 0.82rem;
  }
`;

const Pagination = styled.div`
  position: absolute;
  right: clamp(1.25rem, 3vw, 2.75rem);
  bottom: clamp(3.7rem, 7.5vh, 5.2rem);
  z-index: var(--z-index-sticky, 4);
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  align-items: flex-end;

  @media (max-width: 500px) {
    right: 1.25rem;
    bottom: 1.15rem;
    top: auto;
    gap: 0.45rem;
  }
`;

const PagerButtons = styled.div`
  display: flex;
  gap: 0.5rem;
  align-items: center;
`;

const PagerButton = styled.button`
  display: grid;
  place-items: center;
  width: 2.35rem;
  height: 2.35rem;
  padding: 0;
  color: #f5f5f5;
  cursor: pointer;
  background: rgba(20, 20, 20, 0.55);
  border: 1px solid rgba(255, 255, 255, 0.13);
  border-radius: 50%;
  backdrop-filter: blur(10px);
  transition: color 0.18s ease, background 0.18s ease;

  svg {
    font-size: 1.05rem;
  }

  &:hover {
    color: #080808;
    background: #f5f5f5;
  }
  &:active {
    transform: scale(0.94);
  }
  &:focus-visible {
    outline: 2px solid #ffffff;
    outline-offset: 2px;
  }

  @media (max-width: 500px) {
    width: 2.05rem;
    height: 2.05rem;
  }
`;

/* Dash indicator row — the cinema-carousel signature. */
const Dashes = styled.div`
  display: flex;
  gap: 0.35rem;
  align-items: center;
`;

const Dash = styled.span<{ $active: boolean }>`
  width: ${({ $active }) => ($active ? '1.55rem' : '0.55rem')};
  height: 0.22rem;
  background: ${({ $active }) =>
    $active ? '#f5f5f5' : 'rgb(255 255 255 / 34%)'};
  border-radius: var(--radius-pill);
  transition:
    width 0.25s var(--ease-out, cubic-bezier(0.16, 1, 0.3, 1)),
    background-color 0.25s ease-in-out;
`;

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, '')
    .replace(/\([^)]*\)/g, '')
    .trim();
}

// Fisher-Yates shuffle.
function shuffle<T>(input: T[]): T[] {
  const list = [...input];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// Remaining-ms → "5D 3H" / "3H 5M" / "45s" / "Airing Now".
const SlideDetails: FC<{ anime: Anime }> = ({ anime }) => {
  const slide = useSwiperSlide();
  // Title wordmark (backend /logo endpoint — lib/titleLogo) falls back to
  // the gradient text title when the artwork is missing. Only the active
  // slide and its neighbours fetch artwork; firing all 12 logo requests on
  // mount delayed the hero and hammered the backend.
  const wantsLogo = !slide || slide.isActive || slide.isNext || slide.isPrev;
  const clearlogo = useTitleLogo(wantsLogo ? anime.id : '');
  const [logoFailed, setLogoFailed] = useState(false);
  useEffect(() => setLogoFailed(false), [clearlogo]);
  const showLogo = !!clearlogo && !logoFailed;

  const transform = !slide
    ? 'scale(1)'
    : slide.isActive
      ? 'scale(1) translateX(0)'
      : slide.isNext
        ? 'scale(0.95) translateX(10px)'
        : slide.isPrev
          ? 'scale(1.05) translateX(-10px)'
          : 'scale(1)';
  const opacity = !slide || slide.isActive ? 1 : slide.isNext || slide.isPrev ? 0.5 : 1;

  const name = resolveDisplayTitle(anime.title);
  const colorVars = anime.color
    ? ({
        ['--home-carousel-title-color' as string]: anime.color,
      } as React.CSSProperties)
    : undefined;

  return (
    <ContentDetails className='heroContentDetails' style={{ transform, opacity }}>
      {/* Logo wordmark first, the small info row directly BELOW it */}
      {showLogo ? (
        <TitleImage
          src={clearlogo ?? undefined}
          alt={name}
          loading='lazy'
          decoding='async'
          onError={() => setLogoFailed(true)}
        />
      ) : (
        <TitleText style={colorVars}>{name}</TitleText>
      )}
      <DetailsRow>
        {!!anime.rating && (
          <InfoItem>
            <FaStar />
            {Math.round(anime.rating * 10)}
          </InfoItem>
        )}
        {!!(anime.releaseDate || anime.startDate?.year) && (
          <InfoItem>
            <FaRegCalendar />
            {anime.releaseDate || anime.startDate.year}
          </InfoItem>
        )}
        {!!anime.genres?.length && (
          <InfoItem>{anime.genres.slice(0, 3).join(' · ')}</InfoItem>
        )}
        {!!anime.type && <InfoItem>{anime.type}</InfoItem>}
      </DetailsRow>
      {anime.description && (
        <DescriptionText>{stripHtml(anime.description)}</DescriptionText>
      )}
    </ContentDetails>
  );
};

interface HomeCarouselProps {
  data: Anime[];
  loading?: boolean;
  error?: string | null;
}

export const HomeCarousel: FC<HomeCarouselProps> = ({ data = [] }) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [isSmall, setIsSmall] = useState(false);
  const swiperRef = useRef<SwiperClass | null>(null);
  const { isBookmarked, toggleBookmark } = useBookmarks();

  // ≤500px uses the poster-first image selection.
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 500px)');
    const update = () => setIsSmall(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  // Strict filter first, looser fallback so the hero never
  // disappears; then Fisher-Yates shuffle.
  const slides = useMemo(() => {
    const strict = data.filter(
      (a) =>
        !!a.title?.english &&
        !!a.description &&
        !!a.image &&
        !!a.cover &&
        a.cover !== a.image,
    );
    const base = strict.length
      ? strict
      : data.filter(
          (a) => !!(a.title?.english || a.title?.romaji) && !!(a.cover || a.image),
        );
    return shuffle(base);
  }, [data]);

  useEffect(() => {
    setActiveIndex(0);
  }, [slides.length]);

  const active = slides[activeIndex];
  const activeSaved = active ? isBookmarked(active.id) : false;

  return (
    <Wrapper>
      <HeroSwiper
        modules={[Autoplay, EffectFade, Keyboard]}
        effect='fade'
        fadeEffect={{ crossFade: true }}
        speed={800}
        autoplay={{ delay: 9000, disableOnInteraction: false }}
        loop={slides.length > 1}
        keyboard={{ enabled: true }}
        slidesPerView='auto'
        watchSlidesProgress
        grabCursor
        onSwiper={(sw) => {
          swiperRef.current = sw;
          setActiveIndex(sw.realIndex ?? 0);
        }}
        onSlideChange={(sw) => setActiveIndex(sw.realIndex)}
      >
        {slides.map((anime, idx) => {
          const name = resolveDisplayTitle(anime.title);
          const src = isSmall
            ? anime.image || anime.cover
            : anime.cover || anime.image;
          return (
            <Slide key={`${anime.id}-${idx}`}>
              <ImageContainer>
                <SlideImage
                  src={src}
                  alt={name}
                  loading={idx === 0 ? 'eager' : 'lazy'}
                  decoding='async'
                  fetchPriority={idx === 0 ? 'high' : 'low'}
                  onLoad={() => setLoaded(true)}
                  onError={() => setLoaded(true)}
                  style={{ opacity: loaded ? 1 : 0 }}
                />
                <ContentContainer>
                  <SlideDetails anime={anime} />
                </ContentContainer>
                <DarkOverlay className='heroDarkOverlay' />
              </ImageContainer>
            </Slide>
          );
        })}
      </HeroSwiper>

      {active && (
        <ActionButtons className='heroActionButtons'>
          {/* Primary watch CTA first (cinema Play), details as the quiet
              ghost beside it — both slug-bearing per the shared helper. */}
          <ActionButton
            data-variant='primary'
            to={watchPathFor(active)}
            title={`Watch ${resolveDisplayTitle(active.title)}`}
          >
            <FaRegCirclePlay size={18} />
            <span>Play</span>
          </ActionButton>
          <HeroListButton
            type='button'
            data-saved={activeSaved}
            aria-pressed={activeSaved}
            aria-label={
              activeSaved
                ? `Remove ${resolveDisplayTitle(active.title)} from My List`
                : `Add ${resolveDisplayTitle(active.title)} to My List`
            }
            title={activeSaved ? 'In My List' : 'Add to List'}
            onClick={() => {
              const title = resolveDisplayTitle(active.title);
              void toggleBookmark({
                id: active.id,
                title,
                image: active.image || active.cover || '',
              });
              showToast(
                activeSaved ? `Removed ${title} from My List` : `Added ${title} to My List`,
                { type: 'success' },
              );
            }}
          >
            {activeSaved ? (
              <FaBookmark size={15} aria-hidden='true' />
            ) : (
              <FaRegBookmark size={15} aria-hidden='true' />
            )}
            <span>{activeSaved ? 'In My List' : 'Add to List'}</span>
          </HeroListButton>
          <ActionButton
            data-variant='secondary'
            to={infoPathFor(active)}
            aria-label={`More info about ${resolveDisplayTitle(active.title)}`}
            title={`Details ${resolveDisplayTitle(active.title)}`}
          >
            <MdInfoOutline size={20} />
            <span>More Info</span>
          </ActionButton>
        </ActionButtons>
      )}

      <Pagination className='heroPagination'>
        <PagerButtons>
          <PagerButton
            type='button'
            aria-label='Previous slide'
            title='Previous slide'
            onClick={() => swiperRef.current?.slidePrev()}
          >
            <IoChevronBack aria-hidden='true' />
          </PagerButton>
          <PagerButton
            type='button'
            aria-label='Next slide'
            title='Next slide'
            onClick={() => swiperRef.current?.slideNext()}
          >
            <IoChevronForward aria-hidden='true' />
          </PagerButton>
        </PagerButtons>
        {/* Dash indicators — clickable, the active dash stretches. */}
        <Dashes role='tablist' aria-label='Hero slides'>
          {slides.map((anime, idx) => (
            <Dash
              key={`${anime.id}-${idx}`}
              as='button'
              type='button'
              role='tab'
              aria-selected={idx === activeIndex}
              aria-label={`Slide ${idx + 1}: ${resolveDisplayTitle(anime.title)}`}
              $active={idx === activeIndex}
              onClick={() => swiperRef.current?.slideToLoop(idx)}
            />
          ))}
        </Dashes>
      </Pagination>
    </Wrapper>
  );
};
