import { FC } from 'react';
import styled from 'styled-components';

/* Browse header band — the full-bleed page header: deep gradient field with
   an ember glow, huge title, optional sub. */
const Band = styled.div`
  position: relative;
  width: 100vw;
  margin-left: calc(50% - 50vw);
  padding: clamp(1.75rem, 4.5vw, 3.5rem) 0 clamp(1.25rem, 2.4vw, 2rem);
  background: transparent;
  border-bottom: 1px solid var(--line-soft);
`;

const Inner = styled.div`
  max-width: var(--page-max, 104rem);
  margin: 0 auto;
  padding: 0 var(--page-gutter, 1.25rem);
`;

const Title = styled.h1`
  margin: 0;
  font-size: clamp(2.4rem, 5.6vw, 4.8rem);
  font-weight: 780;
  letter-spacing: -0.055em;
  line-height: 0.98;
  color: var(--global-text);
  text-wrap: balance;

  span {
    display: inline-block;
    margin-left: 0.75rem;
    font-size: clamp(0.95rem, 1.6vw, 1.15rem);
    font-weight: 600;
    letter-spacing: 0;
    color: var(--global-text-muted);
  }
`;

const Sub = styled.p`
  margin: 0.85rem 0 0;
  max-width: 58ch;
  font-size: clamp(0.92rem, 1.15vw, 1.02rem);
  line-height: 1.62;
  color: var(--global-text-muted);
`;

interface PageHeroProps {
  title: string;
  /** Muted suffix inside the title line (season, year, count…). */
  titleSuffix?: string;
  sub?: string;
}

export const PageHero: FC<PageHeroProps> = ({ title, titleSuffix, sub }) => (
  <Band className='pageHeroBand'>
    <Inner className='pageHeroInner'>
      <Title className='pageHeroTitle'>
        {title}
        {titleSuffix ? <span>{titleSuffix}</span> : null}
      </Title>
      {sub ? <Sub className='pageHeroSub'>{sub}</Sub> : null}
    </Inner>
  </Band>
);

export default PageHero;
