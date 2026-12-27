import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FaBookmark } from 'react-icons/fa6';
import { ListButton } from '../components/Cards/ListButton';
import { useBookmarks } from '../hooks/useBookmarks';
import { LIST_STATUSES, LIST_STATUS_LABELS } from '../lib/listStatus';
import { useCardPath } from '../hooks/useCardPath';
import { useSeo } from '../utils/seo';

export default function Watchlist() {
  useSeo({
    title: 'My List — Zen',
    description: 'Anime saved on this device.',
    canonicalPath: '/lists',
    noindex: true,
  });
  const cardPath = useCardPath();
  const { bookmarks } = useBookmarks();
  const [filter, setFilter] = useState('');
  const entries = bookmarks
    .filter((item) => !filter || item.status === filter)
    .reverse();
  return (
    <section className='watchlist'>
      <div className='sectionRow'>
        <h1>My List</h1>
        <select
          className='glass'
          aria-label='Filter by list status'
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value=''>All</option>
          {LIST_STATUSES.map((s) => (
            <option key={s} value={s}>
              {LIST_STATUS_LABELS[s]}
            </option>
          ))}
        </select>
      </div>
      {entries.length === 0 ? (
        <div className='catalogEmpty'>
          <FaBookmark />
          {filter
            ? 'No titles with this status.'
            : 'Titles you save on this device will appear here.'}
          <Link to='/search'>Browse anime</Link>
        </div>
      ) : (
        <div className='posterGrid'>
          {entries.map((item) => (
            <article key={item.id} className='posterTile'>
              <Link
                to={cardPath({
                  id: item.id,
                  title: { english: item.title },
                })}
              >
                <div className='posterArt'>
                  <img src={item.image} alt='' loading='lazy' />
                </div>
                {item.status && (
                  <div className='tileMeta'>
                    <span>{LIST_STATUS_LABELS[item.status]}</span>
                  </div>
                )}
                <p>{item.title}</p>
              </Link>
              <ListButton entry={item} />
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
