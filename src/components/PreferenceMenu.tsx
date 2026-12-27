import { useId, useRef, useState } from 'react';
import { FiCheck, FiChevronDown } from 'react-icons/fi';

interface Props<T extends string> {
  label: string;
  value: T;
  options: Record<T, string>;
  onChange: (next: T) => void;
  disabled?: boolean;
}

export function PreferenceMenu<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled,
}: Props<T>) {
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const [direction, setDirection] = useState<'up' | 'down' | null>(null);
  const keys = Object.keys(options) as T[];

  function open() {
    const el = trigger.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const bounds = el.closest('.prefsMain')?.getBoundingClientRect();
    const below =
      Math.min(bounds?.bottom ?? innerHeight, innerHeight) - rect.bottom;
    const above = rect.top - Math.max(bounds?.top ?? 0, 0);
    setDirection(
      below < 24 + keys.length * 38 && above > below ? 'up' : 'down',
    );
  }

  function close() {
    setDirection(null);
    trigger.current?.focus({ preventScroll: true });
  }

  return (
    <div
      className='prefMenu'
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          setDirection(null);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && direction) {
          event.preventDefault();
          event.stopPropagation();
          close();
          return;
        }
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key))
          return;
        event.preventDefault();
        if (!direction) return open();
        const items = Array.from(
          event.currentTarget.querySelectorAll<HTMLButtonElement>(
            '[role=menuitem]',
          ),
        );
        const current = items.findIndex(
          (item) => item === document.activeElement,
        );
        const next =
          event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? items.length - 1
              : (current +
                  (event.key === 'ArrowDown' ? 1 : -1) +
                  items.length) %
                items.length;
        items[next]?.focus();
      }}
    >
      <button
        type='button'
        aria-label={label}
        ref={trigger}
        disabled={disabled}
        aria-expanded={!!direction}
        aria-haspopup='menu'
        aria-controls={direction ? id : undefined}
        onClick={() => (direction ? close() : open())}
      >
        <span>{options[value]}</span>
        <FiChevronDown aria-hidden />
      </button>
      {direction && (
        <div role='menu' aria-label={label} id={id} data-direction={direction}>
          {keys.map((key, index) => (
            <button
              type='button'
              key={key}
              role='menuitem'
              tabIndex={-1}
              autoFocus={index === 0}
              onClick={() => {
                onChange(key);
                close();
              }}
            >
              {options[key]}
              {value === key && <FiCheck aria-hidden />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
