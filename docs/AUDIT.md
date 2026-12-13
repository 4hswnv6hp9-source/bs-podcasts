# B's Podcasts — Technical Audit

**Audit date:** 2026-12-13

**Scope:** Read-only review of the current `main` branch. No application code was changed during this audit.

## Executive report

The project is a GitHub Pages-hosted, single-page podcast browser with a daily GitHub Actions catalog builder. The client can play catalogued RSS audio and embed YouTube videos, search/filter episodes, save favorites and history locally, and show interface labels in English, Uzbek, and Russian. A publisher-transcript study panel has recently been added.

The study experience is necessarily sparse today: the checked-in catalog contains **500 episodes (292 RSS and 208 YouTube)**, but publisher-provided transcripts are available for only **27** (21 English and 6 Turkish). The browser can show a publisher description, select transcript excerpts, and extract English word candidates for those 27 episodes. It does **not** make an AI summary, translate content, transcribe audio, or produce quizzes. The YouTube Data API key is for public metadata discovery, not captions.

The frontend is static and contains no build manifest or application framework. `worker/episode-content.js` is an unconfigured Cloudflare Worker stub; `config.js` points to no endpoint and is not loaded by `index.html`. The manifest and service worker are present in the repository but are not linked/registered by the current page. Consequently, the current app has no working AI backend, user account, synchronized progress, or installable/offline PWA behavior.

### What works now

- GitHub Pages serves a responsive, single-page interface with Home, Explore, Library, and Settings routes.
- The catalog builder uses the YouTube Data API v3 and Podcast Index to collect public episode metadata and RSS enclosure URLs. It writes at most 500 entries to `data/catalog.json`.
- RSS episodes use the browser's native audio element; YouTube episodes use YouTube's supported iframe player.
- Search, language/category filters, favorites, listening history, local playback position, playback speed, sleep timer, light/dark theme, and English/Uzbek/Russian interface strings are implemented in browser JavaScript/local storage.
- For an episode with a successfully downloaded publisher transcript, the player offers transcript timestamps, transcript excerpts, and English vocabulary candidates linked to Wiktionary.
- Catalog credentials are passed to the GitHub Actions workflow as repository secrets, rather than embedded in the catalog builder.

### What is incomplete or missing

- Publisher transcript availability is low and varies by source. YouTube items have no transcript in the present pipeline. A discovery API key is not permission to read arbitrary YouTube captions.
- “Summary” means the publisher description plus three selected transcript excerpts. It is not a generated or faithful episode summary.
- Vocabulary is a simple English frequency heuristic. It is not CEFR-leveled, translated, or guaranteed to select useful learning words. It is not implemented for Uzbek, Russian, or Turkish transcript text.
- No demonstration lesson dataset was found. The Worker response is an explicit unavailable placeholder and the current page does not call that Worker.
- Translation, interactive quizzes, student dashboard, sign-in, cloud progress storage, and recommendations are not implemented.
- `worker/episode-content.js` returns an explicit unavailable response and never invokes an AI or transcript provider.
- `config.js` defines a YouTube key, Google OAuth client ID, and empty endpoint values, but the current `index.html` does not load or reference those globals. There is no current frontend/backend integration through this file.

### Bugs and operational risks observed

1. **PWA wiring is absent:** `index.html` has no manifest link and does not register `sw.js`. The manifest and cache logic therefore do not make this page installable or enable offline behavior as intended.
2. **Catalog freshness and quality are not guaranteed:** search queries and language/category assignments are hard-coded; query intent is used as a fallback language/category for results. The 500-item cap sorts by publication date, not popularity or learner suitability.
3. **Catalog update may publish partial results:** individual provider/search/transcript errors are caught and logged or silently ignored. If one provider has a partial outage while the other returns results, the builder can replace the catalog with that partial result set. It preserves the previous catalog only when the combined fetched result is empty.
4. **Transcript failures are opaque:** transcript fetch/parse failures are swallowed in the builder. The browser does show an unavailable/load-error state, but there is no transcript coverage report or reason code in catalog output.
5. **Study tools are limited:** the current interface labels transcript highlights as a summary tab, and vocabulary candidates are heuristic rather than level-checked. Supporting text does say the excerpts are not AI-generated, but the UI does not yet explain how word candidates are selected or their limitations prominently.
6. **Mobile/PWA capabilities are incomplete:** the layout includes responsive styles and safe-area padding, but there is no service-worker registration, install prompt, Media Session metadata/actions, or explicit iOS Safari test suite. YouTube playback is subject to YouTube iframe and iOS background restrictions.
7. **Accessibility is partial:** focus styles and some ARIA labels/roles exist, but study tabs lack the full keyboard tab pattern (roving focus/arrow-key behavior), and reduced-motion behavior is not explicitly provided for all transitions (there are few animations today).
8. **No automated app tests or dependency manifest** are tracked. There is no repeatable regression suite for catalog shape, transcript parsing, mobile layout, accessibility, or player behavior.
9. **Catalog and transcripts increase static payload/cache cost:** current catalog JSON is about 463 KB and the 27 transcript JSON files total about 903 KB. The service worker handles same-origin GETs with network-first caching and no explicit cache-size/retention policy, if it is registered later.
10. **Workflow maintenance:** the catalog workflow grants repository content write at workflow scope and uses `actions/checkout@v4` and `actions/setup-node@v4`; the latest Pages run reported that these action versions were being forced onto Node 24 after Node 20 deprecation. Review verified action versions and scope permissions as part of routine maintenance.

## Architecture and dependency inventory

| Area | Current implementation | Dependency / status |
|---|---|---|
| Hosting | GitHub Pages, static files | No application server or frontend build |
| UI | `index.html`, inline CSS and vanilla JavaScript | No npm/package manifest, framework, or bundled UI dependency |
| Catalog | `scripts/build-catalog.mjs` | Node 22 built-ins (`node:crypto`, `node:fs/promises`) and native `fetch` |
| YouTube discovery | YouTube Data API v3 search/videos endpoints | `YOUTUBE_API_KEY` GitHub Actions secret; public metadata only |
| Podcast discovery | Podcast Index API v1 | `PODCASTINDEX_KEY` and `PODCASTINDEX_SECRET` Actions secrets |
| Playback | Native `Audio` for RSS; YouTube IFrame Player API for video | Remote publisher media; YouTube's supported iframe script loaded on demand |
| Transcript | Podcast Index `transcriptUrl`, VTT/JSON parser, static JSON in `data/tx/` | Publisher-provided content only; 27 catalog entries currently marked with transcripts |
| Episode API | `worker/episode-content.js` | Cloudflare Worker-shaped stub; no `wrangler.toml`/JSON config, provider adapter, or deployment workflow found |
| Client settings | `localStorage` | Per-browser/device; best-effort writes, no account sync |
| PWA | `manifest.json`, `sw.js`, icons | Files exist, but page does not link the manifest or register the service worker |
| Configuration | `config.js` | Contains public client config; not loaded or consumed by current app |

No build/test package manifest, Cloudflare Worker deployment configuration, database schema, authentication implementation, or AI provider integration was found in the repository.

## Security review

- **A YouTube API key is committed in the public `config.js`.** A YouTube Data API key is a client credential, not an AI secret, but it is visible to anyone who can read the repository. Restrict it in Google Cloud to the required API and website referrers/quotas; rotate it if restrictions are absent or exposure is suspected. Do not copy its value into audit documentation or browser code for private providers.
- The same key is also read by the catalog builder from `YOUTUBE_API_KEY` in GitHub Actions. Prefer the Actions secret for catalog jobs. If browser-side use is ever required, make a distinct, tightly restricted public key rather than reusing a credential with broader permissions.
- The Google OAuth **client ID** is public by design; it is not an OAuth client secret. No sign-in flow or token validation is currently wired into this app.
- The catalog workflow correctly passes Podcast Index credentials as GitHub Actions secrets. Never move them into `config.js`, static JSON, or generated catalog files.
- The Worker currently has no provider integrations and makes no upstream requests. Its origin check is a browser CORS boundary, **not authentication**: non-browser clients can call an endpoint directly. Before enabling paid AI calls, implement request/schema and size limits, abuse protection/rate limits, timeouts, safe error responses, and server-side authorization or quotas.
- Store future AI/transcript provider credentials only as Cloudflare Worker secrets (or the chosen backend's secret manager); never in Git, GitHub Pages assets, HTML, local storage, or client environment variables.
- Minimize workflow write permissions to the job/step that commits catalog changes. Keep logs free of credentials, full authorization headers, and private provider responses.

## Evidence and scope notes

- Repository snapshot reviewed at the current `main` HEAD during the audit.
- Catalog counts and payload sizes above are measured from the checked-in `data/catalog.json` and `data/tx/` snapshot; the scheduled workflow can change these values.
- This is a source and configuration audit, not a penetration test, legal review, provider-contract review, or cross-device/iOS device-lab test.
- Do not infer access rights to copyrighted episodes from discoverability. Use only transcripts and other content the publisher makes available for reuse, content the project owns, or content with explicit permission.
