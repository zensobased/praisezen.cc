import { Link } from 'react-router-dom';
import { IoArrowForward, IoChevronForward } from 'react-icons/io5';

// Genre collection strip — cinematic tinted tiles, two rows on desktop.

const COLLECTIONS: { label: string; tint: string }[] = [
  { label: 'Action', tint: '#ff5c3d' },
  { label: 'Adventure', tint: '#f5a524' },
  { label: 'Comedy', tint: '#f7d154' },
  { label: 'Drama', tint: '#e879a6' },
  { label: 'Fantasy', tint: '#9b7bff' },
  { label: 'Horror', tint: '#8b5cf6' },
  { label: 'Mecha', tint: '#5aa9ff' },
  { label: 'Mystery', tint: '#4dd4c6' },
  { label: 'Romance', tint: '#ff7b9c' },
  { label: 'Sci-Fi', tint: '#3dd6f5' },
  { label: 'Slice of Life', tint: '#8fd67a' },
  { label: 'Sports', tint: '#ff9d4d' },
];

export const BrowseStrip = () => (
  <section className='browseStripSection zenGenres' aria-labelledby='browse-genres'>
    <div className='zenSectionHead'>
      <div className='zenSectionHeadCopy'>
        <p className='zenKicker'>Explore the catalog</p>
        <h2 id='browse-genres' className='zenSectionTitle'>
          Browse by genre
        </h2>
      </div>
      <Link to='/search?sort=POPULARITY_DESC' className='zenSectionMore'>
        View all titles
        <IoChevronForward aria-hidden='true' />
      </Link>
    </div>
    <div className='browseStripRow zenGenreGrid'>
      {COLLECTIONS.map(({ label, tint }, index) => (
        <Link
          key={label}
          to={`/search?genres=${encodeURIComponent(label)}&sort=POPULARITY_DESC`}
          className='browseTile zenGenreTile'
          style={{ ['--genre-tint' as string]: tint }}
        >
          <span className='zenGenreIndex'>{String(index + 1).padStart(2, '0')}</span>
          <span className='zenGenreName'>{label}</span>
          <span className='zenGenreArrow' aria-hidden='true'>
            <IoArrowForward />
          </span>
        </Link>
      ))}
    </div>
  </section>
);

export default BrowseStrip;
