import { useEffect, useRef, type ReactNode } from 'react';
import { FiChevronLeft, FiChevronRight, FiX } from 'react-icons/fi';

export function PageArt({ src }: { src?: string }) {
  return (
    <div className='pageArt' aria-hidden='true'>
      {src && <img src={src} alt='' />}
    </div>
  );
}

export function Overlay({
  title,
  children,
  close,
  variant = '',
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  variant?: string;
}) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = box.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={box}
      className={'zenOverlay exploreUI ' + variant}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className='dialogInterior'>
        <header>
          <h2>{title}</h2>
          <button
            className='roundBtn'
            onClick={close}
            type='button'
            aria-label='Close'
          >
            <FiX />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function PageControls({
  page,
  total,
  next,
  change,
  mode,
}: {
  page: number;
  total?: number;
  next: boolean;
  change: (p: number) => void;
  mode?: string;
}) {
  return (
    <nav
      className={'catalogPages' + (mode ? ' compactPages' : '')}
      aria-label={mode ? mode + ' pages' : 'Trending pages'}
    >
      {mode && (
        <span role='status'>
          {mode === 'Anime' ? '' : mode + ' · '}Page {page}
        </span>
      )}
      <button
        className='softBtn'
        aria-label={mode ? 'Previous page' : 'Previous'}
        disabled={page <= 1}
        onClick={() => change(page - 1)}
      >
        <FiChevronLeft />
        {!mode && 'Previous'}
      </button>
      {!mode && (
        <span>
          {page} / {Math.max(page, total || 1)}
        </span>
      )}
      <button
        className='softBtn'
        aria-label={mode ? 'Next page' : 'Next'}
        disabled={!next}
        onClick={() => change(page + 1)}
      >
        {!mode && 'Next'}
        <FiChevronRight />
      </button>
    </nav>
  );
}
