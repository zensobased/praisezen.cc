import { Link } from 'react-router-dom';
import { FaChevronRight, FaPlay } from 'react-icons/fa6';
import type { WatchHistoryEntry } from '../../hooks/useWatchHistory';
import { resolveDisplayTitle } from '../../lib/displayLanguage';

interface ContinueWatchingProps {
  entries: WatchHistoryEntry[];
}

function timeAgo(ms: number): string {
  if (!ms) return '';
  const diff = Date.now() - ms;
  if (diff < 60_000) return 'just now';
  const hours = Math.floor(diff / 3_600_000);
  if (hours < 24) return `${Math.max(hours, 1)}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w ago`;
  return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/**
 * Continue Watching — built only from real local history (`useWatchHistory`).
 * Each card links to `entry.watchPath`, which resumes the exact episode.
 */
export function ContinueWatching({ entries }: ContinueWatchingProps) {
  const visible = entries.slice(0, 12);
  if (visible.length === 0) return null;

  return (
    <section className='continueSection' aria-labelledby='continue-watching-title'>
      <div className='continueHead'>
        <h2 id='continue-watching-title' className='continueHeading'>
          Continue Watching
        </h2>
        <Link to='/history' className='continueViewAll' aria-label='View all watch history'>
          <FaChevronRight aria-hidden='true' />
        </Link>
      </div>
      <div className='continueRail'>
        {visible.map((entry) => {
          const title = resolveDisplayTitle({
            english: entry.titleEnglish,
            romaji: entry.titleRomaji,
          }) || entry.displayTitle;
          const epNumber = entry.episode?.number;
          const pct = Math.max(0, Math.min(100, Math.round(entry.playback.percentage || 0)));
          const ago = timeAgo(entry.lastWatched);
          return (
            <Link
              key={entry.id}
              to={entry.watchPath}
              className='continueCard'
              aria-label={`Resume ${title}${epNumber ? ` episode ${epNumber}` : ''}${pct ? ` at ${pct}%` : ''}`}
            >
              <div className='continueThumb'>
                {entry.poster ? (
                  <img
                    src={entry.poster}
                    alt=''
                    loading='lazy'
                    decoding='async'
                    onError={(event) => {
                      event.currentTarget.style.visibility = 'hidden';
                    }}
                  />
                ) : null}
                <span className='continueShade' aria-hidden='true' />
                <span className='continueBadge'>
                  {epNumber ? `Ep ${epNumber}` : 'Episode'}
                  {ago ? ` · ${ago}` : ''}
                </span>
                <div className='continueCopy'>
                  <strong className='continueTitle'>{title}</strong>
                  <span className='continueMeta'>
                    <FaPlay aria-hidden='true' />
                    {epNumber ? `EP ${epNumber}` : 'Episode'}
                    <span className='continueBar' aria-hidden='true'>
                      <span style={{ width: `${Math.max(pct, 3)}%` }} />
                    </span>
                    <span>{pct > 0 ? `${pct}%` : 'Start'}</span>
                  </span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export default ContinueWatching;
