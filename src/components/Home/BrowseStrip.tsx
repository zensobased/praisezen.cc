import { Link } from 'react-router-dom';
import { IoChevronForward } from 'react-icons/io5';

// Genre collection strip — neutral pill chips in the Miruro style.

const COLLECTIONS = [
  'Action',
  'Adventure',
  'Comedy',
  'Drama',
  'Fantasy',
  'Horror',
  'Mecha',
  'Mystery',
  'Romance',
  'Sci-Fi',
  'Slice of Life',
  'Sports',
];

export const BrowseStrip = () => (
  <section className='browseStripSection' aria-labelledby='browse-genres'>
    <div className='browseStripHead'>
      <h2 id='browse-genres'>Browse by genre</h2>
      <Link to='/search?sort=POPULARITY_DESC' className='browseStripMore'>
        View all
        <IoChevronForward aria-hidden='true' />
      </Link>
    </div>
    <div className='browseStripRow'>
      {COLLECTIONS.map((label) => (
        <Link
          key={label}
          to={`/search?genres=${encodeURIComponent(label)}&sort=POPULARITY_DESC`}
          className='browseTile'
        >
          {label}
        </Link>
      ))}
    </div>
  </section>
);

export default BrowseStrip;
