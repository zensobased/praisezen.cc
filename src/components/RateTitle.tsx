import { useState } from 'react';
import { FiStar } from 'react-icons/fi';
import { Overlay } from './ExploreShared';

export default function RateTitle({ id }: { id: string }) {
  const key = 'zen:title-rating:' + id;
  const [score, setScore] = useState(
    () => Number(localStorage.getItem(key)) || 0,
  );
  const [open, setOpen] = useState(false);
  function save(value: number) {
    if (value) localStorage.setItem(key, String(value));
    else localStorage.removeItem(key);
    setScore(value);
    setOpen(false);
  }
  return (
    <>
      <button
        className='infoControl'
        aria-label={score ? 'Your rating ' + score + ' out of 10' : 'Rate'}
        onClick={() => setOpen(true)}
      >
        <FiStar fill={score ? 'currentColor' : 'none'} />
        <span>{score ? score + '/10' : 'Rate'}</span>
      </button>
      {open && (
        <Overlay title='Rate this anime' close={() => setOpen(false)}>
          <div className='stackForm'>
            <p>Your rating is saved on this device.</p>
            <div className='scoreOptions'>
              {Array.from({ length: 10 }, (_, i) => (
                <button
                  key={i}
                  aria-pressed={score === i + 1}
                  className={'softBtn' + (score === i + 1 ? ' bright' : '')}
                  onClick={() => save(i + 1)}
                >
                  {i + 1}
                </button>
              ))}
            </div>
            {!!score && (
              <button className='softBtn' onClick={() => save(0)}>
                Remove rating
              </button>
            )}
          </div>
        </Overlay>
      )}
    </>
  );
}
