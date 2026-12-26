import type { Anime } from '../../hooks/animeInterface';
import CardItem from '../Cards/CardItem';
import type { LatestFilter } from './HomeTabs';

export function LatestEpisodesGrid({
  animeData,
  filter,
}: {
  animeData: Anime[];
  filter: LatestFilter;
}) {
  return (
    <div className='posterGrid'>
      {animeData.map((anime) => (
        <CardItem
          key={anime.id}
          anime={anime}
          posterOnly
          episodeFilter={filter}
        />
      ))}
    </div>
  );
}
