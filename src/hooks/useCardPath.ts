import { useLocation } from 'react-router-dom';
import { useSettings } from '../providers/SettingsProvider';
import { infoPathFor, watchPathFor } from '../utils/animePaths';

/** Explicit play actions and episode links keep their own destination. */
export function useCardPath() {
  const {
    settings: { watchOrInfo },
  } = useSettings();
  const { pathname } = useLocation();
  return watchOrInfo === 'watch' ||
    (watchOrInfo === 'auto' && pathname.startsWith('/watch/'))
    ? watchPathFor
    : infoPathFor;
}
