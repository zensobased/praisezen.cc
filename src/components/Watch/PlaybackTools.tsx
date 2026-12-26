import { FiChevronLeft, FiChevronRight, FiSun } from 'react-icons/fi';
import { FaRegKeyboard } from 'react-icons/fa6';
import { useSettings } from '../../providers/SettingsProvider';

const choices = {
  autoPlay: 'Autoplay',
  autoSkip: 'Auto Skip',
  autoNext: 'Auto Next',
} as const;
interface Props {
  prev: () => void;
  next: () => void;
  toggleLights: () => void;
  lights: boolean;
  hasPrev: boolean;
  hasNext: boolean;
}
export default function PlaybackTools({
  prev,
  next,
  toggleLights,
  lights,
  hasPrev,
  hasNext,
}: Props) {
  const { settings, setSettings } = useSettings();
  return (
    <div className='playbackTools' role='group' aria-label='Playback options'>
      {(Object.keys(choices) as (keyof typeof choices)[]).map((field) => (
        <button
          key={field}
          role='switch'
          aria-checked={settings[field]}
          onClick={() => setSettings({ [field]: !settings[field] })}
        >
          <i />
          {choices[field]}
        </button>
      ))}
      <button
        className='keyGuide'
        onClick={() =>
          window.dispatchEvent(
            new Event('global-shortcuts:toggle-shortcuts-popup'),
          )
        }
        aria-label='Shortcuts'
      >
        <FaRegKeyboard />
        <span>Shortcuts</span>
      </button>
      <button
        aria-label='Dim lights'
        aria-pressed={lights}
        onClick={toggleLights}
      >
        <FiSun />
      </button>
      <button aria-label='Previous episode' disabled={!hasPrev} onClick={prev}>
        <FiChevronLeft />
        <span>Prev</span>
      </button>
      <button aria-label='Next episode' disabled={!hasNext} onClick={next}>
        <span>Next</span>
        <FiChevronRight />
      </button>
    </div>
  );
}
