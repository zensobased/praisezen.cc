import { useSettings } from '../../providers/SettingsProvider';
import { useCardPath } from '../../hooks/useCardPath';
import React, { memo, useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  FaStar,
  FaClosedCaptioning,
  FaMicrophone,
  FaPlay,
} from 'react-icons/fa';
import { MdRecordVoiceOver } from 'react-icons/md';
import type { Anime } from '../../hooks/animeInterface';
import { SkeletonBox } from '../Skeletons/Skeletons';
import PosterBadges from './PosterBadges';
import { ListButton } from './ListButton';
import type { LatestFilter } from '../Home/HomeTabs';
import { watchPathFor } from '../../utils/animePaths';
import { resolveDisplayTitle } from '../../lib/displayLanguage';
// Whole-anime sub/dub counts: the backend's fast /track endpoint cached
// locally (lib/audioTracks) — one cheap request per card, deduped, fired
// only once the card scrolls near the viewport.
import {
  ensureTrackCounts,
  useTrackCounts,
  type TrackCounts,
} from '../../lib/audioTracks';

interface CardItemProps {
  anime: Anime;
  /** Collection-grid presentation: clean poster plus title/meta under it. */
  posterOnly?: boolean;
  episodeFilter?: LatestFilter;
  rank?: number;
  showSummary?: boolean;
}

const timeAgo = (unix?: number): string => {
  if (!unix) return '';
  const diff = Math.max(0, Math.floor(Date.now() / 1000) - unix);
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 7 * 86400) return `${Math.floor(diff / 86400)}d ago`;
  return `${Math.floor(diff / (7 * 86400))}w ago`;
};

const CardItem: React.FC<CardItemProps> = ({
  anime,
  posterOnly = false,
  episodeFilter,
  rank,
}) => {
  const { settings } = useSettings();
  const cardPath = useCardPath();
  const destination = cardPath(anime);
  const displayTitle = resolveDisplayTitle(anime.title, settings.titleLanguage);

  const year = anime.releaseDate || '?';
  const format = anime.type || '?';
  const rawScore = anime.rating;
  const score = rawScore ? Math.round(rawScore * 10) : '?';

  // Parity: show the aired episode count until airing finishes,
  // then switch to the final total.
  const currentEpisode = useMemo(() => {
    const Y = anime.totalEpisodes ?? 0;
    if (anime.nextAiringEpisode?.airingAt) {
      const airingAt = anime.nextAiringEpisode.airingAt;
      const ep = anime.nextAiringEpisode.episode;
      const J = airingAt > Math.floor(Date.now() / 1000) ? ep - 1 : ep;
      if (J > 0) return Y > 0 && J !== Y ? `${J} / ${Y}` : `${J}`;
    }
    return Y > 0 ? `${Y}` : '?';
  }, [anime.nextAiringEpisode, anime.totalEpisodes]);

  // Numeric aired count — the sub fallback when the /track endpoint has no
  // entry for this title (providers subtitle every aired episode).
  const airedCount = useMemo(() => {
    const Y = Math.floor(Number(anime.totalEpisodes) || 0);
    const next = anime.nextAiringEpisode;
    if (next?.airingAt && next.airingAt > Math.floor(Date.now() / 1000)) {
      return Math.max((next.episode ?? 1) - 1, 0);
    }
    return Y;
  }, [anime.totalEpisodes, anime.nextAiringEpisode]);

  // Fire the (cached, deduped) /track fetch only once the card scrolls near
  // the viewport — a grid mount shouldn't open a request per card for tiles
  // nobody has scrolled to. Falls back to fetch-on-mount without IO.
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!anime.id) return;
    const id = String(anime.id);
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      void ensureTrackCounts(id);
      return;
    }
    let fired = false;
    const io = new IntersectionObserver(
      (entries) => {
        if (!fired && entries.some((entry) => entry.isIntersecting)) {
          fired = true;
          io.disconnect();
          void ensureTrackCounts(id);
        }
      },
      { rootMargin: '400px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [anime.id]);
  const trackCounts: TrackCounts | null = useTrackCounts(String(anime.id));

  const subCount =
    trackCounts && !trackCounts.missing
      ? Math.max(trackCounts.sub, 0)
      : airedCount;
  const dubCount = trackCounts && !trackCounts.missing ? trackCounts.dub : 0;

  const hoverColor = anime.color
    ? ({ '--card-title-hover-color': anime.color } as React.CSSProperties)
    : undefined;

  if (posterOnly) {
    const upcoming =
      anime.status === 'Not yet aired' || anime.status === 'NOT_YET_RELEASED';
    const airing = /ongoing|releasing|airing/i.test(anime.status);
    const sub =
      episodeFilter === 'dub' || upcoming
        ? 0
        : episodeFilter
          ? anime.latestEpisode || subCount
          : subCount;
    const dub = episodeFilter === 'sub' || upcoming ? 0 : dubCount;
    const episode =
      episodeFilter === 'dub' ? dub : sub || dub || anime.latestEpisode;
    const audio =
      episodeFilter && episodeFilter !== 'all' ? '&audio=' + episodeFilter : '';
    const target = episodeFilter
      ? watchPathFor(anime, episode) + (episode ? audio : '')
      : destination;
    const same = sub === dub && sub > 0;
    return (
      <div className='posterTile' ref={rootRef}>
        <Link to={target}>
          <div className='posterArt'>
            <img
              src={anime.image || anime.thumbnail}
              alt=''
              loading='lazy'
              decoding='async'
              onError={(event) => {
                event.currentTarget.style.visibility = 'hidden';
              }}
            />
            {rank && (
              <b className='tileRank' aria-label={'Rank ' + rank}>
                {rank}
              </b>
            )}
            <span className='tileHover'>
              <FaPlay />
            </span>
          </div>
          <div className='tileMeta'>
            {!episodeFilter && anime.type && <span>{anime.type}</span>}
            {!episodeFilter && !!anime.releaseDate && (
              <span>{anime.releaseDate}</span>
            )}
            {upcoming && !!anime.totalEpisodes && (
              <span>{anime.totalEpisodes} EP</span>
            )}
            {(sub || dub) > 0 && (
              <span>
                {sub > 0 && (
                  <>
                    <FaClosedCaptioning aria-label='Sub' />
                    {!same && sub}
                  </>
                )}
                {dub > 0 && (
                  <>
                    <FaMicrophone aria-label='Dub' />
                    {dub}
                  </>
                )}
              </span>
            )}
            {episodeFilter && anime.latestAiredAt && (
              <span>{timeAgo(anime.latestAiredAt)}</span>
            )}
          </div>
          <div className='tileTitle'>
            <i
              className={upcoming ? 'upcoming' : airing ? 'airing' : ''}
              title={anime.status}
            />
            <p title={displayTitle}>{displayTitle}</p>
          </div>
        </Link>
        <ListButton
          entry={{ id: anime.id, title: displayTitle, image: anime.image }}
          total={anime.totalEpisodes}
        />
      </div>
    );
  }

  return (
    <div className='cardItem' ref={rootRef}>
      <Link
        to={destination}
        className='card'
        aria-label={`Play ${displayTitle}`}
        style={hoverColor}
      >
        <div
          className='cardImgContainer'
          style={{ '--img-ratio': '133 / 184' } as React.CSSProperties}
        >
          <img
            src={anime.thumbnail || anime.image}
            alt={`Play ${displayTitle}`}
            loading='lazy'
            decoding='async'
            className='cardImg'
            onError={(event) => {
              // Ad-blockers/CDN failures should leave the quiet poster well,
              // not a broken-image glyph.
              event.currentTarget.style.visibility = 'hidden';
            }}
          />
          <div className='playIcon' aria-label='Play'>
            <FaPlay />
          </div>
          <PosterBadges anime={anime} ep={airedCount || undefined} />
        </div>
        <div className='titleContainer'>
          <div className='titleWrapper'>
            <span className='title'>{displayTitle}</span>
          </div>
          <div className='cardDetails'>
            <span className='cardDetail'>
              {format} · {year}
            </span>
            <span
              className='cardDetail'
              title={`${subCount} episodes with sub`}
            >
              <FaClosedCaptioning aria-hidden='true' />
              {subCount > 0 ? subCount : currentEpisode}
            </span>
            {dubCount > 0 && (
              <span
                className='cardDetail'
                title={`${dubCount} episodes with dub`}
              >
                <MdRecordVoiceOver aria-hidden='true' />
                {dubCount}
              </span>
            )}
            <span className='cardDetail score'>
              <FaStar aria-label='Score' />
              {score}
            </span>
          </div>
        </div>
      </Link>
    </div>
  );
};

export const CardItemSkeleton: React.FC = () => {
  return (
    <div className='cardItem'>
      <div className='card'>
        <div
          className='cardImgContainer'
          style={{ '--img-ratio': '133 / 184' } as React.CSSProperties}
        >
          <SkeletonBox style={{ width: '100%', height: '100%' }} />
        </div>
        <div className='titleContainer'>
          <div className='titleWrapper'>
            <SkeletonBox style={{ width: '80%', height: '1rem' }} />
          </div>
          <div className='cardDetails'>
            <SkeletonBox style={{ width: '2rem', height: '1rem' }} />
            <SkeletonBox style={{ width: '3rem', height: '1rem' }} />
            <SkeletonBox style={{ width: '4rem', height: '1rem' }} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default memo(CardItem);
