# Contributing

Hey, thanks for wanting to help out. This is the Zen frontend repo — a React app that talks to AniList for metadata and to our streaming backend for playback. Here's how to get started.

## Getting set up

1. Fork and clone the repo
2. `npm install`
3. `npm run dev` — that's it, you should see the site at `http://localhost:3000`

If you want auth, bookmarks, and watch history to work locally, copy `.env.example` to `.env.local` and fill it in:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

Don't have Supabase set up? No worries — browsing, searching, and watching all work without it. The app falls back to read-only mode gracefully.

If you're also running the streaming backend locally, point the Vite dev proxy to it:

```env
VITE_BACKEND_ORIGIN=http://127.0.0.1:43211/
```

Otherwise it uses the production backend through the Vite dev proxy. Production builds use `VITE_BACKEND_HOST_B64` / `VITE_PLAYBACK_HOST_B64` for direct calls.

## How the code is organized

A few files worth knowing about before you dive in:

- **`src/App.tsx`** — every route is here. Pages are lazy-loaded with `React.lazy` so they code-split.
- **`src/hooks/useApi.ts`** — the AniList GraphQL fetch wrapper, with a fallback to the backend proxy if CORS gets in the way. It also defines the API base used by playback and episode metadata.
- **`src/providers/AuthProvider.tsx`** — Supabase auth state: sign-in, password recovery, session refresh, profile sync. New account sign-ups are closed.
- **`src/lib/supabase.ts`** — the Supabase client.
- **`src/lib/watchEvents.ts`** — the ONLY way watch history gets written (`recordWatchEvent`: both episode stores + timestamp + bookmark status, pause-aware).
- **`src/lib/listStatus.ts`** — the six bookmark statuses (Watching → Completed → Rewatching…) and provider mappings.
- **`src/lib/displayLanguage.ts`** — title/character display language resolution (slugs must never use this).
- **`src/lib/sync.ts`** — Supabase transport: history merge engine, bookmarks, notifications.
- **`src/pages/Watch.tsx`** — the big one. Episode state, server pools (`serversSub`/`serversDub`), `${lang}:${name}` selection, language hide-rule + auto-fallback, fallback tracking, history recording, keyboard shortcuts.
- **`src/components/Watch/Video/Player.tsx`** — Artplayer setup, HLS/embed playback, candidate fallback chain, playing-source identity reports.
- **`src/components/Watch/Video/MediaSource.tsx`** — server/language picker (hide-absent-languages, AUTO badge), count pills, report modal.
- **`src/pages/Info.tsx`** — the title page: metadata, stats, characters, relations, recommendations.
- **`src/styles/globals.css`** — CSS custom properties for the entire dark theme (`--global-*`).
- **`src/components/global-chrome.css`** — chrome overrides (footer, legal links, nav) that must keep loading after `globals.css`.

Styles are done with styled-components plus plain CSS files next to their components.

## Branches

- Feature work targets **`main`**, which deploys to **`praisezen.cc`**.
- Metadata reads use the production mirror in `src/hooks/useApi.ts`, with official AniList as the fallback. If your change touches `useApi.ts`, `Info.tsx`, `sync.ts`, `generate-catalog.mjs` or the CSP line in `vercel.json`, call it out in the PR.
- Never commit `.env.production` or `.freebuff/` — local-only, git-ignored.

## Things to keep in mind

- The site is mobile-first. Test at 375px width. Minimum tap targets are 44px.
- Dark theme is the default. Themes are Dark, AniList, and Catppuccin.
- Storage keys follow the existing app prefix so returning users keep their saved settings, bookmarks, and history. Do not rename them casually.
- One PR per thing. Small changes are easier to review.
- Test with a few different anime — something popular and currently airing, something old, something obscure. The backend handles them differently.

## Adding a new page

1. Make your component in `src/pages/`
2. Lazy-import it in `src/App.tsx` and add a route
3. Set the page title (each page sets `document.title` in an effect)
4. If it belongs in the nav, add it to `Navbar.tsx` / `SideMenu.tsx`
5. If search engines should index it, add it to `scripts/seo/pages.mjs`
   (title, description, H1, copy, schema type, sitemap flags). If it is
   private or account-only, add it to `NOINDEX_PAGES` there instead — and call
   `useSeo({ ..., noindex: true })` on the React page so a client-side
   navigation cannot inherit the previous page's canonical.

## SEO, prerendering and the sitemap

The deployed site is not a bare SPA. `npm run build` writes a real HTML
document per indexable URL, so crawlers get that page's own title,
description, canonical, Open Graph tags and JSON-LD **before** JavaScript
runs:

```
content/anime-catalog.json   committed AniList snapshot (2,000 titles)
scripts/seo/pages.mjs        static route copy + private-route list
scripts/prerender.mjs        after vite build: writes dist/{route}.html
scripts/generate-sitemap.mjs before vite build: sitemaps + llms-full.txt
scripts/verify-seo.mjs       build gate (unique titles, self canonicals, CSP)
```

Rules that keep it working:

- Never put per-route `<title>`/`<meta>`/`canonical`/JSON-LD outside the
  `<!--seo:start-->…<!--seo:end-->` region in `index.html`; the prerenderer
  replaces that whole region per page.
- Every URL in `public/sitemaps/*.xml` must have a prerendered file behind it,
  or the build fails. Only list pages with unique content.
- Refresh the catalog with `npm run catalog` (network, ~4 min). The JSON is
  committed, so builds stay offline and reproducible. Bump
  `SEO_PRERENDER_LIMIT` only while staying under Cloudflare Pages' 20,000-file
  deployment cap (currently ~4.1k files at 2,000 titles).
- Cloudflare Pages serves `/series` from `dist/series.html` (clean URL).
  Paths with no document get `dist/404.html` with HTTP 404. That document
  still boots the app bundle, so client-side routes outside the prerendered
  catalog render normally, but crawlers see a real 404 instead of a 200 copy
  of the homepage.
- Never add a `_redirects` catch-all (`/* /something 200`). Cloudflare
  applies redirects before static assets, so a catch-all swallows every
  prerendered page and the target's clean URL creates a redirect loop.
- `dist/app.html` is only the fallback shell for the Vercel rewrite. It is
  not used by Cloudflare Pages.

## Pull requests

A quick checklist before you open one:

- `npm run dev` starts without errors
- `npm run build` completes clean
- `npm run lint` passes
- Works on mobile (375px) and desktop
- No console errors
- If it's a UI change, throw in a screenshot

## Reporting bugs

Use the [bug report template](https://github.com/zensobased/praisezen.cc/issues/new?template=bug_report.yml). Include what browser and device you're on, and if it's a playback issue, which anime and episode.

## License

By contributing you agree your stuff is licensed the same as the rest of the project — see [LICENSE](LICENSE).
