import { useState } from 'react';
import { FiChevronLeft, FiChevronRight } from 'react-icons/fi';

export type LatestFilter = 'all' | 'sub' | 'dub';

export function AudioSwitch({
  activeTab,
  onTabChange,
  label,
}: {
  activeTab: LatestFilter;
  onTabChange: (tab: LatestFilter) => void;
  label: string;
}) {
  return (
    <div className='audioSwitch glass' role='group' aria-label={label}>
      {(['all', 'sub', 'dub'] as const).map((tab) => (
        <button
          key={tab}
          aria-pressed={activeTab === tab}
          onClick={() => onTabChange(tab)}
        >
          {tab.charAt(0).toUpperCase() + tab.slice(1)}
        </button>
      ))}
    </div>
  );
}

export function HomeTabs({
  activeTab,
  onTabChange,
  page,
  onPageChange,
  hasNextPage,
  totalPages,
}: {
  activeTab: LatestFilter;
  onTabChange: (tab: LatestFilter) => void;
  page: number;
  onPageChange: (page: number) => void;
  hasNextPage: boolean;
  totalPages: number | null;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    const value = Number(draft);
    if (Number.isSafeInteger(value) && value > 0)
      onPageChange(Math.min(value, totalPages ?? value));
    setDraft(null);
  };
  return (
    <div className='episodeControls'>
      <AudioSwitch
        activeTab={activeTab}
        onTabChange={onTabChange}
        label='Latest Episodes audio'
      />
      <nav className='episodePager glass' aria-label='Latest Episodes pages'>
        <button
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          aria-label='Previous page'
        >
          <FiChevronLeft />
        </button>
        <input
          inputMode='numeric'
          aria-label='Go to page'
          value={draft ?? page}
          title={totalPages ? 'Page ' + page + ' of ' + totalPages : 'Page ' + page}
          onChange={(e) => setDraft(e.target.value.replace(/\D/g, ''))}
          onBlur={commit}
          onFocus={(e) => e.target.select()}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
            if (e.key === 'Escape') setDraft(null);
          }}
        />
        <button
          onClick={() => onPageChange(page + 1)}
          disabled={!hasNextPage}
          aria-label='Next page'
        >
          <FiChevronRight />
        </button>
      </nav>
    </div>
  );
}
