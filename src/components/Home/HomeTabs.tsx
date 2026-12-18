import React, { useEffect, useState } from 'react';
import styled from 'styled-components';
import { IoChevronBack, IoChevronForward } from 'react-icons/io5';

// HomeTabs — Newest / Popular / Top Rated sort tabs with a ‹ page ›
// stepper. Text tabs with an ember underline; the page number between the
// arrows is still the digits-only go-to-page field (commits onBlur/Enter).

const TabsRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 0.75rem;
  align-items: center;
  justify-content: flex-end;
  min-width: 0;

  @media (max-width: 720px) {
    justify-content: flex-start;
  }
`;

/* Only the narrowest phones scroll the tabs; the padding keeps the focus
   ring inside the clip box without changing the layout. */
const ScrollableTabContainer = styled.div`
  flex-grow: 1;
  min-width: 0;
  padding: 0.25rem 0;
  margin: -0.25rem 0;
  overflow-x: auto;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
`;

const TabsContainer = styled.div`
  display: flex;
  gap: 0.1rem;
  align-items: center;
  width: max-content;
  padding: 0.2rem;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid var(--line-soft);
  border-radius: 999px;
`;

/* Pill tab — the active sort gets the white Miruro-style pill. */
const Tab = styled.button<{ $isActive: boolean }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 2rem;
  padding: 0 0.85rem;
  margin: 0;
  font-family: var(--app-font-family);
  font-size: 0.8rem;
  font-weight: 500;
  white-space: nowrap;
  color: ${({ $isActive }) =>
    $isActive ? '#080808' : 'var(--global-text-muted)'};
  cursor: pointer;
  background: ${({ $isActive }) => ($isActive ? '#f5f5f5' : 'transparent')};
  border: 0;
  border-radius: 999px;
  transition: color 0.16s ease, background 0.16s ease;

  &:hover {
    color: ${({ $isActive }) =>
      $isActive ? '#080808' : 'var(--global-text)'};
    background: ${({ $isActive }) =>
      $isActive ? '#f5f5f5' : 'rgba(255, 255, 255, 0.06)'};
  }
  &:focus-visible {
    outline: 2px solid var(--primary-accent);
    outline-offset: 2px;
  }

  @media (pointer: coarse) {
    min-height: 2.35rem;
  }
`;

const Pager = styled.div`
  display: flex;
  flex: 0 0 auto;
  gap: 0.05rem;
  align-items: center;
  min-height: 2.4rem;
  padding: 0.15rem 0.35rem;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid var(--line-soft);
  border-radius: 999px;
`;

const PageButton = styled.button`
  display: grid;
  place-items: center;
  width: 1.9rem;
  height: 1.9rem;
  padding: 0;
  color: var(--global-text);
  font-size: 0.95rem;
  cursor: pointer;
  background-color: transparent;
  border: 1px solid transparent;
  border-radius: 50%;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    opacity 0.15s ease;

  &:hover:not(:disabled) {
    background-color: rgba(255, 255, 255, 0.1);
    border-color: transparent;
  }
  &:active:not(:disabled) {
    transform: scale(0.94);
  }
  &:focus-visible {
    outline: 2px solid var(--primary-accent);
    outline-offset: 2px;
  }
  &:disabled {
    opacity: 0.3;
    cursor: not-allowed;
  }

  @media (pointer: coarse) {
    width: 2.75rem;
    height: 2.75rem;
  }
`;

/* No box: the number reads as a label. The width follows the digits (set
   inline in ch) so a three-digit page is never clipped. */
const PageInput = styled.input`
  box-sizing: content-box;
  padding: 0;
  color: var(--global-text-muted);
  font-family: var(--app-font-family);
  font-size: 0.82rem;
  font-variant-numeric: tabular-nums;
  text-align: center;
  background-color: transparent;
  border: none;
  border-radius: 2px;
  outline: none;
  transition: color 0.15s ease;

  &:hover,
  &:focus {
    color: var(--global-text);
  }
  &:focus-visible {
    outline: 2px solid var(--primary-accent);
    outline-offset: 2px;
  }
`;

export const HomeTabs: React.FC<{
  activeTab: string;
  onTabChange: (tab: string) => void;
  page: number;
  onPageChange: (page: number) => void;
  hasNextPage: boolean;
}> = ({ activeTab, onTabChange, page, onPageChange, hasNextPage }) => {
  const [inputValue, setInputValue] = useState(String(page));

  useEffect(() => {
    setInputValue(String(page));
  }, [page]);

  const commitPage = () => {
    const digits = inputValue.replace(/\D/g, '');
    const parsed = parseInt(digits, 10);
    if (Number.isNaN(parsed)) {
      setInputValue(String(page));
      return;
    }
    const clamped = Math.max(1, Math.min(parsed, 500));
    setInputValue(String(clamped));
    if (clamped !== page) onPageChange(clamped);
  };

  const showPager = page > 1 || hasNextPage;

  return (
    <TabsRow>
      <ScrollableTabContainer>
        <TabsContainer>
          <Tab
            $isActive={activeTab === 'newest'}
            onClick={() => onTabChange('newest')}
            title='Newest Tab'
          >
            Newest
          </Tab>
          <Tab
            $isActive={activeTab === 'popular'}
            onClick={() => onTabChange('popular')}
            title='Popular Tab'
          >
            Popular
          </Tab>
          <Tab
            $isActive={activeTab === 'topRated'}
            onClick={() => onTabChange('topRated')}
            title='Top Rated Tab'
          >
            Top Rated
          </Tab>
        </TabsContainer>
      </ScrollableTabContainer>
      {showPager && (
        <Pager>
          <PageButton
            type='button'
            onClick={() => onPageChange(Math.max(1, page - 1))}
            disabled={page <= 1}
            title='Previous Page'
          >
            <IoChevronBack />
          </PageButton>
          <PageInput
            type='text'
            inputMode='numeric'
            value={inputValue}
            title='Go to page'
            aria-label='Go to page'
            style={{ width: `${Math.max(1, inputValue.length)}ch` }}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, '');
              setInputValue(v);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                // IME safety: the Enter that confirms a CJK composition must
                // not commit the page (isComposing is false in Safari by the
                // time the confirming keydown lands — keyCode 229 catches it).
                if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                commitPage();
              }
            }}
            onBlur={commitPage}
          />
          <PageButton
            type='button'
            onClick={() => onPageChange(page + 1)}
            disabled={!hasNextPage}
            title='Next Page'
          >
            <IoChevronForward />
          </PageButton>
        </Pager>
      )}
    </TabsRow>
  );
};
