# B's Podcasts — Implementation Roadmap

This roadmap is staged to preserve the existing GitHub Pages app and deliver working, accurately labeled improvements at each checkpoint. Do not begin paid AI, user accounts, or transcript acquisition until the required provider, content rights, privacy, and cost decisions are approved.

## Stage 0 — Decisions and credential hygiene

- Restrict the existing YouTube Data API key to the required API and minimum quota; rotate it if it was unrestricted or exposed beyond intended use. Keep the Actions copy in GitHub Secrets. Do not publish credential values.
- Confirm which publisher transcript sources may be reused and whether generated summaries/translations/quizzes are permitted for those sources.
- Select an AI/translation provider, model, spending limit, data-retention policy, and whether transcript text may be sent to that provider.
- Decide whether accounts and cross-device progress are in scope. Begin with local-only learning data unless sync is explicitly approved.
- Document which content is public metadata, publisher-provided content, AI-generated content, and demo fixtures.

**Exit criteria:** approved service/provider and cost, documented content permissions, key restrictions, and feature scope.

## Stage 1 — Stabilize and expose existing capabilities

**Files:** `index.html`, `config.js`, `sw.js`, `manifest.json`, `README.md`, new `tests/`.

- Fix PWA wiring: link the manifest and register the service worker; validate GitHub Pages subpath behavior, update cache version, and test installation/update/offline on iPhone Safari.
- Remove unused or duplicate public configuration from the page path; ensure no private key is in static assets.
- Make transcript availability a first-class Explore filter/badge and clearly show the current transcript coverage. Make “summary” and “vocabulary” labels accurately explain their current extractive/heuristic behavior.
- Preserve all routes, RSS/YouTube playback, local favorites/history/settings, and theme behavior.
- Add a lightweight test harness without introducing a build system unless the project needs one.

**Exit criteria:** regression checks pass; the user can filter directly to publisher-transcript episodes; site clearly distinguishes missing data from errors.

## Stage 2 — Catalog reliability and rights-aware transcripts

**Files:** `scripts/build-catalog.mjs`, `.github/workflows/update-catalog.yml`, `data/catalog.json`, `data/tx/`, new `tests/`.

- Define and validate a versioned catalog/transcript schema including source URL, transcript provider, language, retrieval time, and authorization/provenance.
- Add API timeouts, bounded retries/concurrency, provider-level success metrics, deduplication tests, transcript parsing fixtures, and a safe minimum/partial-result policy.
- Preserve last-known-good catalog content when a provider fails; do not turn one provider's partial outage into a destructive catalog replacement.
- Produce a workflow summary with catalog counts by source/language/transcript availability and clear errors for malformed content; keep credentials masked and minimize workflow write scope.
- Increase transcript coverage only through publisher-provided/authorized sources or project-owned recordings. For YouTube, use only official owner-authorized documented access; otherwise leave captions unavailable and link to YouTube.

**Exit criteria:** repeatable catalog builds, observable source coverage, no scraping, and verified transcript provenance for every stored transcript.

## Stage 3 — Real transcript learning experience

**Files:** `index.html`, new `src/` modules and `assets/css/`, `data/tx/`, new `tests/`.

- Extract the current inline UI into small vanilla ES modules while retaining the current app and GitHub Pages deployment.
- Implement synchronized transcript cues: active cue follows audio time, transcript taps seek audio, playback scrolls the active line into view, and mobile controls remain reachable.
- Improve learner UX for transcript availability, source provenance, loading/retry states, transcript search, and accessibility.
- Upgrade English vocabulary selection with normalization, common-word filtering, deduplication/word families, contextual examples, learner-save controls, and an explicitly heuristic label until validated.
- Use clear descriptions and transcripts already supplied by publishers; do not fabricate missing content.

**Exit criteria:** publisher transcript is readable and synchronized on desktop/iPhone; navigation and keyboard/screen-reader behavior are tested.

## Stage 4 — Server-side AI summaries, translation, vocabulary, and quizzes

**Files:** `worker/episode-content.js`, new `wrangler.toml`/`wrangler.jsonc`, new `src/` study modules, optional KV binding, new provider contract tests.

- Deploy the Worker and bind `AI_API_KEY` (or selected provider secret) through Cloudflare secret management only. Add `TRANSCRIPT_PROVIDER_KEY` only if a licensed provider is approved and required.
- Validate the request against known catalog IDs; never accept arbitrary remote URLs. Require an authorized transcript before generating transcript-grounded learning content.
- Generate schema-validated summaries, English-to-Uzbek/Russian translations, contextual vocabulary, and transcript-grounded listening quizzes. Attribute provider/model and generated time; mark all output as AI-generated.
- Chunk long transcripts, limit input/output size, set provider timeouts, cache results by transcript hash/model/prompt version, and use per-user/IP abuse limits and a spend ceiling.
- Return explicit unavailable/error responses when configuration, permission, transcript, quota, or schema validation is missing. Never return empty/success-shaped mock content as a real result.
- Avoid sending full audio or copyrighted source content to a third party unless the applicable rights and provider terms allow it.

**Exit criteria:** end-to-end tests prove permitted transcript → worker → validated artifact → UI; unconfigured/provider-failure paths remain honest; no provider secret reaches the browser.

## Stage 5 — Student dashboard and progress

**Files:** `src/` dashboard modules, `worker/episode-content.js` or a separate account route, new D1 migrations, privacy documentation, new tests.

- Deliver local-only daily goal, listening minutes, saved words, quiz results, and recently studied episodes first.
- Add Google sign-in only if sync is needed: use the client ID for browser initiation, validate identity tokens server-side, protect routes, and do not treat CORS as authorization.
- If account sync is approved, store minimal progress in Cloudflare D1; add user export/deletion, retention controls, consent, and privacy disclosure. Keep secrets in Worker secret bindings.

**Exit criteria:** the local dashboard works without an account; account sync is opt-in and authorization/privacy-tested before release.

## Stage 6 — Recommendations, polish, and release gates

**Files:** `src/` recommendation and locale modules, `assets/css/`, `index.html`, `sw.js`, `manifest.json`, `README.md`, test suite.

- Start with transparent on-device recommendations from chosen level/language/topics and local completion/favorites. Explain why an episode is suggested.
- Do not use third-party behavioral profiling or transmit listening history without explicit consent and a documented purpose.
- Complete English/Uzbek/Russian interface coverage and tests; keep episode language, interface language, and translation language distinct.
- Refine premium dark/light visuals, motion, responsive states, safe areas, reduced motion, contrast, and touch targets without removing current features.
- Run catalog integrity, security, accessibility, mobile Safari, offline, API quota, provider outage, and deployment smoke tests.

**Exit criteria:** release checklist passes, all features shown as available are actually configured, and the published site has no demo/placeholder content presented as real learner content.

## Release checklist

- [ ] Existing homepage, discovery, filters, RSS playback, YouTube embed, favorites, history, and settings are preserved.
- [ ] GitHub Pages subpath, refresh/deep links, mobile Safari, safe areas, and audio behavior are tested.
- [ ] Manifest and service worker are wired, versioned, and tested; private API responses are not cached publicly.
- [ ] Every transcript is publisher-provided, project-owned, or otherwise explicitly authorized and has provenance.
- [ ] Generated summaries/translations/vocabulary/quizzes are labeled and linked to source transcript/provider/model/version.
- [ ] No private AI/transcript credential appears in frontend assets, catalog JSON, commits, logs, or repository docs.
- [ ] Missing services/transcripts and quota failures show explicit unavailable/error states.
- [ ] API limits, rate limits, privacy, retention, and spend controls are tested before enabling production AI.
- [ ] Workflow permissions are least privilege and catalog failures preserve known-good data.
- [ ] Docs, data contract, and user-facing claims match the deployed behavior.
