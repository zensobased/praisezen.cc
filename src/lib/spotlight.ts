import lineup from '../assets/spotlight/titles.json';

const artwork = import.meta.glob<string>('../assets/spotlight/*.{jpg,png}', {
  import: 'default',
  eager: true,
});

export const picks = lineup.map(({ key, ...title }) => ({
  ...title,
  cover: artwork['../assets/spotlight/' + key + '.jpg'],
  logo: artwork['../assets/spotlight/' + key + '.png'],
}));
