import React from "react";
import styled from "styled-components";
import CardItem from "./CardItem";
import { Anime } from "../../hooks/animeInterface";

// Grid container matching the card grid metrics.
// Exported as StyledCardGrid so pages can wrap grid + skeletons in one
// centered container (matches original app pattern).
export const StyledCardGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 1.5rem 1rem;
  width: 100%;
  padding: 0 0 1rem;
  margin-inline: auto;

  @media (min-width: 1600px) {
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 1.6rem 1.1rem;
  }

  @media (max-width: 900px) {
    gap: 1.3rem 0.8rem;
  }

  @media (max-width: 640px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1.2rem 0.65rem;
  }
`;

interface CardGridProps {
  /** Anime array (new API-style call sites pass animeData) */
  animeData?: Anime[];
  /** Alias kept for legacy call sites (WatchingAnilist etc.) */
  animeList?: Anime[];
  /** Whether more pages are available (infinite scroll) */
  hasNextPage?: boolean;
  /** Callback fired when the sentinel enters the viewport */
  onLoadMore?: () => void;
  /** Optional children (skeletons) rendered inside the grid container */
  children?: React.ReactNode;
  /** Collection presentation with visible title/meta under the poster. */
  posterOnly?: boolean;
  /** Include a short synopsis under the title/meta. */
  showSummary?: boolean;
}

/**
 * Renders a responsive grid of CardItems. Infinite scrolling is handled
 * by the caller (Trending/Home already set up IntersectionObserver sentinels).
 */
const CardGrid: React.FC<CardGridProps> = ({
  animeData,
  animeList,
  children,
  posterOnly = false,
  showSummary = false,
}) => {
  const list = animeData ?? animeList ?? [];

  return (
    <StyledCardGrid>
      {list.map((anime) => (
        <CardItem
          key={anime.id}
          anime={anime}
          posterOnly={posterOnly}
          showSummary={showSummary}
        />
      ))}
      {children}
    </StyledCardGrid>
  );
};

export default CardGrid;
