import React from 'react';
import styled from 'styled-components';
import { Link } from 'react-router-dom';
import { FaClosedCaptioning, FaPlay } from 'react-icons/fa';
import type { Anime } from '../../hooks/animeInterface';
import { resolveDisplayTitle } from '../../lib/displayLanguage';
import { watchPathFor } from '../../utils/animePaths';

// Miruro-style latest episodes grid: portrait posters with an episode + age
// badge over the artwork and a green live dot beside the title.

const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 1.25rem 0.85rem;
  width: 100%;

  @media (max-width: 1400px) {
    grid-template-columns: repeat(5, minmax(0, 1fr));
  }
  @media (max-width: 1100px) {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  @media (max-width: 760px) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 1rem 0.6rem;
  }
`;

const Card = styled(Link)`
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  min-width: 0;
  color: inherit;
  text-decoration: none;
`;

const Poster = styled.div`
  position: relative;
  aspect-ratio: 2 / 3;
  overflow: hidden;
  background: var(--global-primary-skeleton);
  border-radius: 0.65rem;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    transition: transform 0.35s var(--ease-out, ease), filter 0.25s ease;
  }

  ${Card}:hover & img,
  ${Card}:focus-visible & img {
    transform: scale(1.04);
    filter: brightness(0.72);
  }
`;

const PlayGlyph = styled.span`
  position: absolute;
  top: 50%;
  left: 50%;
  display: grid;
  place-items: center;
  width: 2.4rem;
  height: 2.4rem;
  color: #080808;
  font-size: 0.9rem;
  background: rgba(255, 255, 255, 0.92);
  border-radius: 50%;
  opacity: 0;
  transform: translate(-50%, -50%) scale(0.9);
  transition: opacity 0.2s ease, transform 0.2s ease;

  ${Card}:hover &,
  ${Card}:focus-visible & {
    opacity: 1;
    transform: translate(-50%, -50%) scale(1);
  }
`;

const BadgeRow = styled.div`
  position: absolute;
  right: 0.4rem;
  bottom: 0.4rem;
  left: 0.4rem;
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
  align-items: center;
`;

const Badge = styled.span`
  display: inline-flex;
  gap: 0.22rem;
  align-items: center;
  height: 1.35rem;
  padding: 0 0.4rem;
  color: #f5f5f5;
  font-size: 0.66rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1;
  background: rgba(8, 8, 8, 0.78);
  border-radius: 0.35rem;
  backdrop-filter: blur(6px);
`;

const TitleRow = styled.div`
  display: flex;
  gap: 0.38rem;
  align-items: flex-start;
  min-width: 0;
`;

const LiveDot = styled.span`
  flex: 0 0 auto;
  width: 0.42rem;
  height: 0.42rem;
  margin-top: 0.34rem;
  background: #7ee787;
  border-radius: 50%;
  box-shadow: 0 0 0 2px rgba(126, 231, 135, 0.14);
`;

const Title = styled.span`
  display: -webkit-box;
  overflow: hidden;
  color: var(--global-text);
  font-size: 0.82rem;
  font-weight: 600;
  line-height: 1.3;
  letter-spacing: -0.01em;
  text-overflow: ellipsis;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
`;

const timeAgo = (unix?: number): string => {
  if (!unix) return '';
  const diff = Math.max(0, Math.floor(Date.now() / 1000) - unix);
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 7 * 86400) return `${Math.floor(diff / 86400)}d ago`;
  return `${Math.floor(diff / (7 * 86400))}w ago`;
};

export const LatestEpisodesGrid: React.FC<{ animeData: Anime[] }> = ({
  animeData,
}) => (
  <Grid>
    {animeData.map((anime) => {
      const title = resolveDisplayTitle(anime.title) || 'Untitled';
      const age = timeAgo(anime.latestAiredAt);
      return (
        <Card
          key={anime.id}
          to={watchPathFor(anime, anime.latestEpisode)}
          title={title}
          aria-label={`Watch ${title}${anime.latestEpisode ? ` episode ${anime.latestEpisode}` : ''}`}
        >
          <Poster>
            <img
              src={anime.thumbnail || anime.image}
              alt={title}
              loading='lazy'
              decoding='async'
              onError={(event) => {
                event.currentTarget.style.visibility = 'hidden';
              }}
            />
            <PlayGlyph aria-hidden='true'>
              <FaPlay />
            </PlayGlyph>
            {(anime.latestEpisode || age) && (
              <BadgeRow>
                {anime.latestEpisode ? (
                  <Badge>
                    <FaClosedCaptioning aria-hidden='true' />
                    {anime.latestEpisode}
                  </Badge>
                ) : null}
                {age ? <Badge>{age}</Badge> : null}
              </BadgeRow>
            )}
          </Poster>
          <TitleRow>
            <LiveDot aria-hidden='true' />
            <Title>{title}</Title>
          </TitleRow>
        </Card>
      );
    })}
  </Grid>
);

export default LatestEpisodesGrid;
