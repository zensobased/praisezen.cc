import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FiCheck, FiPlus, FiTrash2 } from 'react-icons/fi';
import {
  useBookmarks,
  type ToggleableBookmark,
} from '../../hooks/useBookmarks';
import { LIST_STATUSES, LIST_STATUS_LABELS } from '../../lib/listStatus';

export function ListButton({
  entry,
  total,
  labelled = false,
}: {
  entry: ToggleableBookmark;
  total?: number;
  labelled?: boolean;
}) {
  const { bookmarks, toggleBookmark, setListStatus } = useBookmarks();
  const saved = bookmarks.find((row) => row.id === Number(entry.id));
  const [position, setPosition] = useState<{
    left: number;
    top: number;
  } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const label = saved ? 'Edit list status' : 'Add to list';
  const close = () => {
    setPosition(null);
    button.current?.focus({ preventScroll: true });
  };

  useEffect(() => {
    if (!position) return;
    panel.current?.querySelector('button')?.focus({ preventScroll: true });
    const outside = (e: Event) => {
      const target = e.target as Node;
      if (!button.current?.contains(target) && !panel.current?.contains(target))
        setPosition(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    const hide = () => setPosition(null);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', hide);
    window.addEventListener('scroll', hide);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', hide);
      window.removeEventListener('scroll', hide);
    };
  }, [position]);

  return (
    <>
      <button
        type='button'
        ref={button}
        className='saveTitle glass'
        title={label + ' · ' + entry.title}
        aria-label={label + ' · ' + entry.title}
        aria-expanded={!!position}
        onClick={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          const height = saved ? 300 : 260;
          setPosition(
            position
              ? null
              : {
                  left: Math.max(10, Math.min(innerWidth - 210, rect.left)),
                  top: Math.max(
                    8,
                    rect.bottom + height > innerHeight
                      ? rect.top - height
                      : rect.bottom + 6,
                  ),
                },
          );
        }}
      >
        {saved ? <FiCheck /> : <FiPlus />}
        {labelled && (saved?.status ? LIST_STATUS_LABELS[saved.status] : label)}
      </button>
      {position &&
        createPortal(
          <div
            className='siteMenu listChoices'
            ref={panel}
            style={position}
            role='group'
            aria-label={label}
          >
            {LIST_STATUSES.map((status) => (
              <button
                key={status}
                aria-pressed={saved?.status === status}
                onClick={() => {
                  void setListStatus(entry, status, total || null);
                  close();
                }}
              >
                {LIST_STATUS_LABELS[status]}
                {saved?.status === status && <FiCheck />}
              </button>
            ))}
            {saved && (
              <button
                onClick={() => {
                  void toggleBookmark(entry);
                  close();
                }}
              >
                <FiTrash2 />
                Remove from list
              </button>
            )}
          </div>,
          document.body,
        )}
    </>
  );
}
