import React from 'react';
import styled from 'styled-components';
import { Link } from 'react-router-dom';
import { IoChevronForward } from 'react-icons/io5';
import { resolveDisplayTitle } from '../../lib/displayLanguage';
import type { Anime } from '../../hooks/animeInterface';
import { infoPathFor } from '../../utils/animePaths';

// SidePanels — horizontal poster-card rails (Top Airing, Upcoming, Just
// Finished, Top Movies). Each rail: linked title with chevron, a scroll-snap
// row of clean portrait cards, optional large rank numbers. Renders nothing
// when empty.

// Same format whitelist as the old side list (matched case-insensitively
// because the API may report "Movie" rather than "MOVIE").
const FORMATS = ['OVA', 'SPECIAL', 'TV', 'TV_SHORT', 'MOVIE', 'ONA', 'MUSIC'];
const DEFAULT_VISIBLE = 14;

const Panel = styled.section`
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  min-width: 0;
  overflow: hidden;
`;

const PanelWrapper = styled.div`
  display: flex;
  flex-direction: column;
`;

const PanelHeader = styled.header`
  display: flex;
  gap: 0.5rem;
  align-items: center;
  justify-content: space-between;
  padding: 0 0 0.85rem;
`;

const PanelTitle = styled(Link)`
  display: inline-flex;
  gap: 0.35rem;
  align-items: center;
  margin: 0;
  font-size: clamp(1.15rem, 1.7vw, 1.35rem);
  font-weight: 700;
  letter-spacing: -0.03em;
  color: var(--global-text);
  text-decoration: none;

  svg {
    flex-shrink: 0;
    margin-top: 0.12em;
    font-size: 1.05rem;
    color: var(--global-text-muted);
    transition: transform 0.16s ease, color 0.16s ease;
  }

  &:hover {
    color: #ffffff;
  }
  &:hover svg {
    color: #ffffff;
    transform: translateX(2px);
  }
  &:focus-visible {
    outline: 2px solid #ffffff;
    outline-offset: 4px;
    border-radius: 0.3rem;
  }
`;

/* Horizontal scroll-snap row of portrait cards. */
const CardList = styled.div`
  display: flex;
  flex-direction: row;
  gap: 0.8rem;
  width: 100%;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scroll-snap-type: x proximity;
  padding-bottom: 0.5rem;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
`;

const Card = styled(Link)`
  position: relative;
  display: flex;
  flex-direction: column;
  flex: 0 0 auto;
  width: clamp(8.8rem, 13vw, 11.5rem);
  scroll-snap-align: start;
  overflow: hidden;
  cursor: pointer;
  color: inherit;
  text-decoration: none;
  background-color: transparent;
  border-radius: 0.65rem;
  transition: transform 0.2s ease-in-out;

  @media (hover: hover) and (pointer: fine) {
    &:hover {
      transform: translateY(-2px);
    }
  }
  &:active {
    transform: translateY(-1px) scale(0.98);
  }
`;

const CardImage = styled.div`
  position: relative;
  z-index: var(--z-index-above, 1);
  aspect-ratio: 2 / 3;
  overflow: hidden;
  background-color: var(--global-primary-skeleton);
  border-radius: 0.65rem;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    transition: transform 0.45s var(--ease-out, cubic-bezier(0.16, 1, 0.3, 1)),
      filter 0.25s ease;
  }

  ${Card}:hover & {
    img {
      transform: scale(1.055);
      filter: brightness(0.78);
    }
  }
`;

const CardContent = styled.div`
  position: relative;
  z-index: var(--z-index-above, 1);
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 0;
  padding: 0.55rem 0.02rem 0;
`;

const Title = styled.span`
  display: -webkit-box;
  overflow: hidden;
  font-size: 0.84rem;
  font-weight: 600;
  line-height: 1.3;
  letter-spacing: -0.01em;
  color: var(--global-text);
  text-overflow: ellipsis;
  white-space: normal;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
`;

// Miruro-style oversized rank numeral over the top-left of the poster.
const RankNumeral = styled.span`
  position: absolute;
  top: 0.2rem;
  left: 0.5rem;
  z-index: var(--z-index-above, 2);
  font-size: clamp(2.7rem, 4.2vw, 3.4rem);
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  line-height: 1;
  letter-spacing: -0.07em;
  color: #ffffff;
  pointer-events: none;
  text-shadow: 0 2px 18px rgba(0, 0, 0, 0.85), 0 1px 2px rgba(0, 0, 0, 0.9);
`;

const Details = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.32rem 0.6rem;
  align-items: center;
  font-size: 0.73rem;
  font-weight: 500;
  color: var(--global-text-muted);
  font-variant-numeric: tabular-nums;

  svg {
    color: var(--global-text-muted);
  }
`;

const Detail = styled.span`
  display: flex;
  flex-shrink: 0;
  gap: 0.15rem;
  align-items: center;
  font-weight: 500;
`;

/* Portrait skeleton cards for the rail's loading state. */
const SkeletonCard = styled.div`
  flex: 0 0 auto;
  width: clamp(8.8rem, 13vw, 11.5rem);
  aspect-ratio: 2 / 3;
  overflow: hidden;
  background-color: var(--global-card-bg);
  border-radius: 0.65rem;

  svg {
    display: block;
    width: 100%;
    height: 100%;
    background-color: var(--global-primary-skeleton);
  }

  rect {
    fill: var(--global-secondary-skeleton);
  }
`;

export const SidePanel: React.FC<{
  title: string;
  animeData: Anime[];
  defaultVisible?: number;
  loading?: boolean;
  /** Show large white rank numerals over the poster corners. */
  ranked?: boolean;
  /** Full-list page the header title links to (e.g. `/search?status=...`). */
  listPath: string;
}> = ({
  title,
  animeData,
  defaultVisible = DEFAULT_VISIBLE,
  loading = false,
  ranked = false,
  listPath,
}) => {
  const filtered = animeData.filter((a) =>
    FORMATS.includes((a.type || '').toUpperCase()),
  );

  // Renders the whole panel only when loading or non-empty.
  if (!loading && filtered.length === 0) return null;

  const visible = filtered.slice(0, defaultVisible);

  return (
    <Panel>
      <PanelWrapper>
        <PanelHeader>
          <PanelTitle
            to={listPath}
            aria-label={`View all ${title.toLowerCase()}`}
            title={`View all ${title.toLowerCase()}`}
          >
            {title}
            <IoChevronForward aria-hidden='true' />
          </PanelTitle>
        </PanelHeader>
        <CardList aria-label={`${title} rail`}>
          {loading
            ? Array.from({ length: 6 }, (_, i) => (
                <SkeletonCard key={i} aria-hidden='true'>
                  <svg viewBox='0 0 170 235' preserveAspectRatio='none'>
                    <rect x='0' y='0' width='170' height='235' rx='10' ry='10' />
                  </svg>
                </SkeletonCard>
              ))
            : visible.map((anime, index) => {
                const name = resolveDisplayTitle(anime.title) || 'Untitled';
                const eps =
                  anime.totalEpisodes || Number(anime.episodes) || null;
                const year = anime.releaseDate || null;
                const isPartial =
                  anime.currentEpisode != null &&
                  eps != null &&
                  anime.currentEpisode > 0 &&
                  anime.currentEpisode < eps;
                return (
                  <Card
                    key={anime.id}
                    to={infoPathFor(anime)}
                    title={name}
                    aria-label={`Watch ${name}`}
                    style={
                      {
                        ['--side-list-accent' as string]:
                          anime.color || undefined,
                      } as React.CSSProperties
                    }
                  >
                    <CardImage>
                      <img
                        src={anime.thumbnail || anime.image}
                        alt={name}
                        loading='lazy'
                        decoding='async'
                        onError={(event) => {
                          event.currentTarget.style.visibility = 'hidden';
                        }}
                      />
                      {ranked && <RankNumeral>{index + 1}</RankNumeral>}
                    </CardImage>
                    <CardContent>
                      <Title>{name}</Title>
                      {(anime.type || year || (eps != null && eps > 0)) && (
                        <Details>
                          {anime.type && <Detail>{anime.type}</Detail>}
                          {year && <Detail>{year}</Detail>}
                          {eps != null && eps > 0 && (
                            <Detail>{eps}</Detail>
                          )}
                          {isPartial && (
                            <Detail>{anime.currentEpisode}</Detail>
                          )}
                        </Details>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
        </CardList>
      </PanelWrapper>
    </Panel>
  );
};

export default SidePanel;
