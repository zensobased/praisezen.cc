<div align="center">

<img src="./public/icons/icon-512.png" width="96" alt="Zen icon" />

# Zen

Open-source anime discovery and viewing for people who want to find something, watch it, and come back without losing their place.

<a href="https://praisezen.cc/">Open the web app</a>
&nbsp; · &nbsp;
<a href="https://github.com/zensobased/praisezen.cc">GitHub</a>
&nbsp; · &nbsp;
<a href="CONTRIBUTING.md">Contribute</a>

</div>

---

> [!NOTE]
> **missing an anime?** Email [`sho.islam0311@proton.me`](mailto:sho.islam0311@proton.me) and it'll get added.

## What Zen is

Zen keeps discovery, playback, watch history, ratings, bookmarks, comments, and recommendations close to the title you are watching. The goal is simple: spend less time moving between pages and more time watching.

The main flow is:

`discover` → `watch` → `remember`

## Open the project

<a href="https://praisezen.cc/"><img src="https://img.shields.io/badge/OPEN%20ZEN-Visit%20the%20live%20site-3B82F6?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Open Zen live site" /></a>

## Main areas

| Area | What it covers |
|:--|:--|
| Discovery | Catalog browsing, schedules, recommendations, filters, and search. |
| Playback | Adaptive quality, provider fallback, subtitles, dubs, and player controls. |
| Personal context | Watch history, ratings, bookmarks, comments, and Continue Watching. |
| Title pages | Watched state, next episode, ratings, metadata, and a Rewatch path. |
| Responsive UI | Desktop, tablet, iOS, Android, and touch-friendly layouts. |

## Built with

`React` · `Vite` · `styled-components` · `Artplayer` · `HLS.js` · `AniList` · `Supabase`

The frontend lives in `src/`. Playback and episode metadata come from a separate backend service.

## Run locally

```bash
git clone https://github.com/zensobased/praisezen.cc.git
cd praisezen.cc
npm install
npm run dev
```

Browsing, searching, and watching work without any configuration. To enable auth, history, and bookmarks locally, copy `.env.example` to `.env.local` and fill in your Supabase keys.

## Checks

| Command | Purpose |
|:--|:--|
| `npm run dev` | Start the local dev server (`http://localhost:3000`). |
| `npm run build` | Build the production bundle. |
| `npm run preview` | Preview the production build. |
| `npm run lint` | Run ESLint checks. |
| `npm run format` | Format the codebase with Prettier. |
| `npm run sitemap` | Regenerate the XML sitemap from AniList. |

Before opening a pull request, `npm run lint` and `npm run build` must both pass.

## Contributing

Contributions are welcome when they make the experience faster, clearer, more accessible, or more reliable. Read [CONTRIBUTING.md](CONTRIBUTING.md) before changing player, authentication, sync, or upstream integrations.

For issues, include the route, device/browser, a short reproduction path, and any useful console or network details. For visual changes, screenshots of both desktop and mobile states make review much easier.

<div align="center"><sub>Find it. Watch it. Keep your place.</sub></div>
