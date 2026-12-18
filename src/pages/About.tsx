import { FaCheckCircle } from 'react-icons/fa';
import { useSeo, breadcrumbLd } from '../utils/seo';

const FEATURES = [
  {
    title: 'A deep catalog',
    body: 'Old classics and current seasons sit on the same shelf, powered by AniList metadata.',
  },
  {
    title: 'Sub and dub',
    body: 'Choose the audio track and subtitle language that fit the way you watch.',
  },
  {
    title: 'Built for the couch',
    body: 'A cinematic desktop layout and a thumb-friendly phone layout, from the same source.',
  },
  {
    title: 'Your list stays yours',
    body: 'Bookmarks, watch history and ratings are saved on this device, with no sign-in.',
  },
  {
    title: 'No sign-in, ever',
    body: 'Browse, search and watch right away. There is no login, profile or sign-up wall.',
  },
  {
    title: 'Open source',
    body: 'The client is public on GitHub under AGPL-3.0. Read it, run it, improve it.',
  },
];

const About = () => {
  useSeo({
    title: 'About Zen — Open-Source Anime Streaming',
    description:
      'What Zen is, how it works, and the open-source project behind it. A free anime streaming client powered by AniList metadata, with no ads and no sign-in.',
    canonicalPath: '/about',
    jsonLd: breadcrumbLd('About', '/about'),
  });

  return (
    <div className='pageShell editorialPage'>
      <header className='pageIntro editorialIntro'>
        <p className='pageKicker'>About Zen</p>
        <h1 className='pageTitle'>A quieter place to watch anime.</h1>
        <p className='pageLede'>
          Zen is a free, open-source client for finding and watching anime. It
          is built around the catalog, not the clutter: one clear shelf, a
          fast player that stays out of the way, and no sign-in to get started.
        </p>
      </header>

      <div className='editorialSplit'>
        <section className='editorialCard'>
          <h2>What this is</h2>
          <p>
            Zen is an anime streaming site where you can watch in HD with
            English subtitles or dubbing. Titles, artwork, scores and airing
            data come from AniList; playback comes from third-party sources.
          </p>
          <h2>Is it safe?</h2>
          <p>
            No payment details, no identity documents and no advertising. The
            player runs embeds with popup blocking, and guest activity stays in
            your browser. If something looks wrong, report it through the issue
            tracker or the contact address on the DMCA page.
          </p>
          <h2>Why it exists</h2>
          <p>
            The project started as a cleaner way to browse and watch anime.
            Everything you see is the public client — the interface, the
            catalog, and the open-source code behind it.
          </p>
        </section>

        <aside className='editorialCard infoCard'>
          <p className='pageKicker'>Open source</p>
          <h2>Built in public</h2>
          <p>
            The client is public on GitHub under AGPL-3.0. Read it, run it, or
            improve it.
          </p>
        </aside>
      </div>

      <section className='editorialCard featureSection'>
        <h2>What you get</h2>
        <div className='featureGrid'>
          {FEATURES.map((feature) => (
            <div className='featureRow' key={feature.title}>
              <FaCheckCircle aria-hidden='true' />
              <div>
                <strong>{feature.title}</strong>
                <p>{feature.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

export default About;
