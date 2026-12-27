import { useState } from 'react';
import { FiStar } from 'react-icons/fi';
import { Overlay } from './ExploreShared';
import { useSettings } from '../providers/SettingsProvider';

export default function RateTitle({ id }: { id: string }) {
  const key = 'zen:title-rating:' + id;
  const {
    settings: { scoring },
  } = useSettings();
  const [score, setScore] = useState(
    () => Number(localStorage.getItem(key)) || 0,
  );
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(5);
  const faces = ['🙁', '😐', '😊'];
  const values =
    scoring === 'smiley'
      ? [2, 6, 10]
      : scoring === 'stars'
        ? [2, 4, 6, 8, 10]
        : Array.from({ length: 10 }, (_, i) => i + 1);
  const selected = values.reduce((best, v) =>
    Math.abs(v - score) < Math.abs(best - score) ? v : best,
  );
  function format(value: number) {
    if (scoring === 'hundred') return Math.round(value * 10) + '/100';
    if (scoring === 'decimal') return value.toFixed(1) + '/10';
    if (scoring === 'stars') return Math.max(1, Math.round(value / 2)) + '/5';
    if (scoring === 'smiley') return faces[values.indexOf(selected)];
    return Math.max(1, Math.round(value)) + '/10';
  }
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
        aria-label={score ? 'Your rating ' + format(score) : 'Rate'}
        onClick={() => {
          setDraft(score || 5);
          setOpen(true);
        }}
      >
        <FiStar fill={score ? 'currentColor' : 'none'} />
        <span>{score ? format(score) : 'Rate'}</span>
      </button>
      {open && (
        <Overlay title='Rate this anime' close={() => setOpen(false)}>
          <div className='stackForm'>
            <p>Your rating is saved on this device.</p>
            {scoring === 'hundred' || scoring === 'decimal' ? (
              <>
                <input
                  aria-label='Rating'
                  type='range'
                  min={1}
                  max={100}
                  step={1}
                  value={Math.round(draft * 10)}
                  aria-valuetext={format(draft)}
                  onChange={(event) =>
                    setDraft(Number(event.currentTarget.value) / 10)
                  }
                />
                <button className='softBtn bright' onClick={() => save(draft)}>
                  Save {format(draft)}
                </button>
              </>
            ) : (
              <div className='scoreOptions'>
                {values.map((value, i) => (
                  <button
                    key={value}
                    aria-pressed={!!score && selected === value}
                    className={
                      'softBtn' + (score && selected === value ? ' bright' : '')
                    }
                    aria-label={
                      scoring === 'smiley'
                        ? ['Dislike', 'Neutral', 'Like'][i]
                        : undefined
                    }
                    onClick={() => save(value)}
                  >
                    {scoring === 'smiley'
                      ? faces[i]
                      : scoring === 'stars'
                        ? i + 1 + ' ★'
                        : value}
                  </button>
                ))}
              </div>
            )}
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
