// scripts/seo/pages.mjs — the indexable static surface of praisezen.cc.
//
// One entry per route in src/App.tsx. `title`, `description`, `h1` and the
// prose are the source used by scripts/prerender.mjs to build the HTML a
// crawler sees before React hydrates. Keep the wording aligned with the
// React page it mirrors (Faq.tsx imports src/data/faqs.json, which this
// module also reads, so those two can never drift).
//
// `collection` marks routes whose body is filled from the anime catalog
// (popular series / movies / airing titles) — that is what gives crawlers
// real, changing, internally-linked content on the hub pages.

import fs from 'node:fs';
import path from 'node:path';

/** Bump when the prose on a static page changes (sitemap lastmod). */
export const CONTENT_UPDATED = '2026-12-14';

const faqs = JSON.parse(
  fs.readFileSync(path.resolve('src/data/faqs.json'), 'utf8'),
);

export const FAQS = faqs;

export const STATIC_PAGES = [
  {
    path: '/',
    title: 'Zen — Free Anime Streaming | Watch Sub & Dub Online',
    description:
      'Watch anime online for free on Zen. Stream the latest anime episodes in HD with subtitles and dubs. Browse top airing, most popular, and trending anime series and movies.',
    h1: 'Watch anime free — sub and dub, in HD',
    kicker: 'Free anime streaming',
    lede: 'Zen is a free, open-source anime streaming site. Browse airing series, movies and complete classics, then watch in HD with subtitles or an English dub. No sign-in is required.',
    schema: 'WebPage',
    ogType: 'website',
    changefreq: 'daily',
    priority: '1.0',
    collection: 'trending',
    collectionHeading: 'Most-watched anime on Zen',
    sections: [
      {
        h2: 'What can you watch on Zen?',
        html: '<p>The catalog is built from AniList metadata: currently airing TV anime, finished series, movies, OVAs, ONAs and specials. Every title page lists the synopsis, episode count, genres, score and airing status, and links to the episode player.</p>',
      },
      {
        h2: 'Is Zen free to use?',
        html: '<p>Yes. There is no subscription, no paywall and no payment details. There is no sign-in; watch history, ratings and preferences are saved on your device.</p>',
      },
      {
        h2: 'How does streaming work?',
        html: '<p>Open a title, pick an episode, and Zen resolves the available playback sources for that episode. Subtitled and dubbed versions are listed separately whenever a source provides them. If one server is unavailable, the player offers the other available options.</p>',
      },
      {
        h2: 'Where does the anime data come from?',
        html: '<p>Titles, cover art, descriptions, scores and airing schedules come from <a href="https://anilist.co" rel="noopener">AniList</a>, with TMDB-backed enrichment for some episode details. The Zen client itself is open source under the GNU AGPL-3.0 license.</p>',
      },
      {
        h2: 'Can I install Zen on my phone?',
        html: '<p>Yes. Zen is a Progressive Web App: open it in a modern browser and choose “Add to Home Screen” (iOS) or “Install app” (Android/Chrome) to get a full-screen, app-like experience without an app store.</p>',
      },
    ],
  },

  {
    path: '/series',
    title: 'Anime Series — Watch TV Anime Online Free | Zen',
    description:
      'Browse ongoing and complete anime series on Zen. Ongoing shows and finished classics, ordered by popularity, score or release date, streaming free in HD with subtitles and dubs.',
    h1: 'Anime series',
    kicker: 'Browse shows',
    lede: 'Ongoing and complete series, ordered by what people are watching now. Open any title for its synopsis, episode list and player.',
    schema: 'CollectionPage',
    ogType: 'website',
    changefreq: 'daily',
    priority: '0.8',
    collection: 'series',
    collectionHeading: 'Popular anime series',
  },

  {
    path: '/movies',
    title: 'Anime Movies — Watch Anime Films Online Free | Zen',
    description:
      'Browse anime films on Zen — feature-length stories from the AniList catalog, streaming free in HD with subtitles and dubs. Every film links to its synopsis and player.',
    h1: 'Anime movies',
    kicker: 'Browse films',
    lede: 'Feature films from the Zen catalog — long-form stories, one sitting. Open any film for its synopsis, runtime and player.',
    schema: 'CollectionPage',
    ogType: 'website',
    changefreq: 'daily',
    priority: '0.8',
    collection: 'movies',
    collectionHeading: 'Popular anime movies',
  },

  {
    path: '/trending',
    title: 'Trending Anime — Most Popular This Season | Zen',
    description:
      'Browse the top trending anime by season and year on Zen. Discover the most popular airing, upcoming, and classic titles — watch online free in HD with subtitles and dubs.',
    h1: 'Trending and most popular anime',
    kicker: 'What people watch',
    lede: 'The titles drawing the most attention on Zen right now, ranked by AniList popularity. Updated as the season and the catalog change.',
    schema: 'CollectionPage',
    ogType: 'website',
    changefreq: 'daily',
    priority: '0.8',
    collection: 'trending',
    collectionHeading: 'Trending anime',
  },

  {
    path: '/schedule',
    title: 'Anime Schedule — Airing Calendar | Zen',
    description:
      'Check the latest anime airing schedule on Zen. Find out what anime episodes are airing today and this season, grouped by weekday and linked to each series.',
    h1: 'Anime airing schedule',
    kicker: 'Airing calendar',
    lede: 'What is airing today and this season. The live schedule groups episodes by weekday and refreshes from AniList as episodes air.',
    schema: 'CollectionPage',
    ogType: 'website',
    changefreq: 'daily',
    priority: '0.7',
    collection: 'airing',
    collectionHeading: 'Currently airing anime',
    sections: [
      {
        h2: 'How the schedule works',
        html: '<p>AniList publishes the next airing episode for every ongoing series. Zen reads that feed, groups it by day and shows the broadcast time. Times are shown in your local timezone, so the list matches the clock on your device.</p>',
      },
      {
        h2: 'Where to watch an episode after it airs',
        html: '<p>Open any series from the schedule to see its episode list. New episodes normally appear shortly after they air; if a source has not published yet, the episode page will offer the servers that are available.</p>',
      },
    ],
  },

  {
    path: '/faq',
    title: 'Frequently Asked Questions — Zen',
    description:
      'Answers to common questions about Zen: what it is, whether it is free and safe, English sub and dub support, where the data comes from, devices, privacy and how to report a broken video.',
    h1: 'Frequently asked questions',
    kicker: 'Q&A',
    lede: 'Quick answers about Zen — what the site is, how it stays free, which languages it streams, where the data comes from and how to report a problem.',
    schema: 'FAQPage',
    ogType: 'website',
    changefreq: 'monthly',
    priority: '0.6',
    faq: true,
  },

  {
    path: '/privacy',
    title: 'Privacy Policy | Zen',
    description:
      'Privacy policy for Zen — what information the client may handle, why it is needed, which parts stay in your browser, and the choices you have.',
    h1: 'Privacy Policy',
    kicker: 'Privacy & data controls',
    lede: 'This policy describes the information Zen’s hosted client may handle, why it is needed, which parts stay in your browser, and which parts are processed by providers.',
    revision: 'August 29, 2026',
    schema: 'WebPage',
    ogType: 'website',
    changefreq: 'monthly',
    priority: '0.3',
    sections: [
      {
        h2: 'What stays in your browser',
        html: '<p>Watch history, settings and episode ratings are stored in your own browser’s local storage. They stay on this device and are not uploaded to a Zen profile.</p>',
      },
      {
        h2: 'No sign-in',
        html: '<p>Zen has no login, profile or cloud sync. Clearing site data or using the controls in Settings removes your local history and preferences.</p>',
      },
      {
        h2: 'Third-party requests',
        html: '<p>Metadata requests go to AniList (and TMDB-backed enrichment for some episode details). Loading a page may therefore disclose your IP address and request headers to those providers, as with any website that embeds remote data.</p>',
      },
      {
        h2: 'Your choices',
        html: '<p>You can clear watch history from Settings or clear local storage at any time from your browser settings. The site runs no advertising and sets no advertising cookies.</p>',
      },
    ],
  },

  {
    path: '/terms',
    title: 'Terms of Service | Zen',
    description:
      'Terms of service for Zen — how the open-source anime client, local data, community tools, and third-party metadata sources fit together.',
    h1: 'Terms of Service',
    kicker: 'Using Zen',
    lede: 'These terms explain how Zen’s hosted web experience, open-source client, local data, community tools, and third-party data sources fit together.',
    revision: 'December 18, 2026',
    schema: 'WebPage',
    ogType: 'website',
    changefreq: 'monthly',
    priority: '0.3',
    sections: [
      {
        h2: 'The hosted site and the source code',
        html: '<p>The Zen client is free software under the GNU AGPL-3.0. These terms cover the hosted experience at praisezen.cc; the license governs the source code itself.</p>',
      },
      {
        h2: 'Local data and community features',
        html: '<p>Zen has no sign-in or login. Watch history and ratings stay in your browser on this device. You are responsible for content you post in ratings. Community contributions are subject to the <a href="/community-guidelines">community guidelines</a>.</p>',
      },
      {
        h2: 'Third-party data and playback',
        html: '<p>Titles, images and schedules come from AniList, with TMDB-backed enrichment for some episode details. Playback is resolved from third-party sources whose availability Zen does not control. The project is an independent media client and is not affiliated with any studio or streaming service.</p>',
      },
      {
        h2: 'Changes',
        html: '<p>The service and these terms may change as the project develops. The revision date on this page shows when the text last changed; continuing to use the site after a change means you accept the updated terms.</p>',
      },
    ],
  },

  {
    path: '/license',
    title: 'AGPL-3.0 License | Zen',
    description:
      'Zen is free software under the GNU AGPL-3.0 — what the license permits, how network use applies, and third-party notices.',
    h1: 'Open Source License',
    kicker: 'Code & attribution',
    lede: 'The Zen source code is offered under the GNU Affero General Public License v3.0. This page summarises the practical meaning of that license; the repository’s license file and the official GNU text control if this summary differs.',
    revision: 'August 29, 2026',
    schema: 'WebPage',
    ogType: 'website',
    changefreq: 'yearly',
    priority: '0.2',
    sections: [
      {
        h2: 'What you can do',
        html: '<p>You can read, run, modify and redistribute the source code under the terms of the AGPL-3.0. If you run a modified version as a network service, the license requires you to offer the corresponding source to its users.</p>',
      },
      {
        h2: 'No warranty',
        html: '<p>The software is provided as-is, without warranty of any kind. The project is not liable for how third parties deploy or modify it.</p>',
      },
      {
        h2: 'Third-party notices',
        html: '<p>Zen depends on open-source libraries and on metadata from AniList and TMDB. Their licenses and terms apply to their own components. AniList and TMDB are not affiliated with this project.</p>',
      },
    ],
  },

  {
    path: '/cookies',
    title: 'Cookie Policy | Zen',
    description:
      'What Zen stores in your browser: one cookie for player preferences, local storage for your watch history and settings, no advertising or tracking cookies, and how to clear it.',
    h1: 'Cookie Policy',
    kicker: 'Cookies & browser storage',
    lede: 'This page lists what Zen itself stores in your browser, why it is there, and how long it stays. In short: one cookie for player settings, and no advertising or tracking cookies.',
    revision: 'December 13, 2026',
    schema: 'WebPage',
    ogType: 'website',
    changefreq: 'monthly',
    priority: '0.3',
    sections: [
      {
        h2: 'The one cookie',
        html: '<p>Zen sets a single cookie that remembers your player settings. It is not used for advertising, profiling or cross-site tracking.</p>',
      },
      {
        h2: 'Local storage',
        html: '<p>Watch history, theme and preferences are kept in local storage on your device. Zen has no sign-in and does not sync this data to a server.</p>',
      },
      {
        h2: 'Clearing it',
        html: '<p>You can clear the cookie and local storage at any time from your browser’s site-data settings. Clearing local storage also removes your watch history from that device.</p>',
      },
    ],
  },

  {
    path: '/community-guidelines',
    title: 'Community Guidelines | Zen',
    description:
      'Community guidelines for Zen — how to take part in ratings, what is not allowed, and how reports work.',
    h1: 'Community Guidelines',
    kicker: 'Community & safety',
    lede: 'Zen’s community should make it easier to talk about anime, not harder to feel safe. These guidelines apply to ratings and any other community contribution.',
    revision: 'August 29, 2026',
    schema: 'WebPage',
    ogType: 'website',
    changefreq: 'monthly',
    priority: '0.3',
    sections: [
      {
        h2: 'Be respectful',
        html: '<p>Disagree with the take, not the person. Harassment, hate speech, threats, doxxing and targeted abuse are not allowed.</p>',
      },
      {
        h2: 'Keep it on topic and spoiler-safe',
        html: '<p>Use the spoiler controls for plot details. Spam, repetitive self-promotion and unrelated links will be removed.</p>',
      },
      {
        h2: 'Reporting and enforcement',
        html: '<p>Reports are reviewed against these guidelines; repeated violations can lead to community features being limited.</p>',
      },
    ],
  },

  {
    path: '/search',
    title: 'Search Anime — Browse the Catalog | Zen',
    description:
      'Search the Zen anime catalog by title, genre, season, and year. Watch anime online for free in HD with subtitles and dubs.',
    h1: 'Search anime',
    kicker: 'Catalog search',
    lede: 'Search the Zen catalog by title, genre, season and year. Result pages are generated on demand and are kept out of the search index.',
    schema: 'WebPage',
    ogType: 'website',
    changefreq: 'weekly',
    priority: '0.5',
    // Utility landing page: indexable, but never submitted in the sitemap
    // (query states are noindexed by the React page).
    sitemap: false,
  },
];

/**
 * Auth / private routes. They are generated as static documents too, but
 * always with `noindex, nofollow` and never in the sitemap — otherwise the
 * sitewide SPA fallback made every one of them look like an indexable copy
 * of the homepage.
 */
export const NOINDEX_PAGES = [
  {
    path: '/history',
    title: 'Watch history | Zen',
    description: 'Your Zen watch history.',
    h1: 'Your watch history',
    body: '<p>Your watch history is stored on this device only.</p>',
  },
  {
    path: '/settings',
    title: 'Settings | Zen',
    description: 'Zen settings.',
    h1: 'Settings',
    body: '<p>Playback, caption, theme and local storage settings live here.</p>',
  },
];

export const INDEXABLE_STATIC_PAGES = STATIC_PAGES.filter(
  (page) => page.sitemap !== false && page.noindex !== true,
);
