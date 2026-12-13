# B's Podcasts — Upgrade Architecture

## Goals and constraints

- Keep GitHub Pages as the static frontend host and evolve the existing vanilla JavaScript app incrementally; do not replace the site wholesale.
- Preserve current discovery, playback, favorites, history, settings, and route behavior while splitting inline concerns into focused modules only when implementation starts.
- Keep all private provider credentials on a server-side runtime. The browser receives only public catalog/content and short-lived user-authentication material where required.
- Treat provider metadata, publisher-authorized transcripts, AI-generated learning aids, and demonstration fixtures as distinct data with visible provenance.
- Do not scrape captions or use undocumented YouTube endpoints.
- Design and test for iPhone Safari, touch input, safe areas, reduced motion, small screens, and constrained/unstable networks.

## Proposed system

```text
GitHub Actions catalog job
  ├─ YouTube Data API v3 ── public video metadata ─┐
  └─ Podcast Index API ── feed/episode metadata ──┼─> versioned static catalog
       publisher transcript URL (when supplied) ──┘       + authorized transcript assets
                                                              │
                                                              ▼
GitHub Pages: existing vanilla JS app ── HTTPS ──> Cloudflare Worker API
  ├─ static discovery/playback                           ├─ validates request/auth/quota
  ├─ local-first settings/progress                       ├─ reads licensed transcript
  └─ explicit source/provenance labels                   ├─ AI provider via server secret
                                                          ├─ cache generated study content
                                                          └─ D1 only for account/progress
```

GitHub Pages stays a static origin. The Worker is an optional API boundary for paid or private services; it is not a reason to put credentials in the frontend. A generated AI artifact is not a transcript and must never be shown in a transcript pane as if it were the publisher's words.

## Content contracts and provenance

### Public discovery metadata

Continue using the documented YouTube Data API v3 and Podcast Index endpoints for episode discovery. The static catalog can hold stable IDs, title, show, publication date, duration, language/category classification, thumbnail, public media/enclosure URL, and links to the source. These fields are metadata; they do not prove a transcript is available or grant rights to reproduce an episode.

Keep the existing `data/catalog.json` as a versioned, public discovery index, with a schema version and generation timestamp added in a later implementation. Make freshness and partial-provider failures explicit, and avoid silently replacing a healthy catalog with a truncated one.

### Publisher-authorized transcripts

Store transcripts only when supplied by the publisher, owned by the project, or covered by explicit permission. Preserve source URL, provider, language, retrieval time, and permission/provenance metadata alongside the transcript. A transcript remains separate from generated summaries and translations.

For YouTube, use only official documented endpoints with the required authorization and resource permissions. Captions APIs require owner-authorized access; a public Data API key does not enable downloading arbitrary videos' captions. Otherwise link to the publisher's own transcript or mark the transcript unavailable. Do not scrape captions, use undocumented APIs, or infer permission from a video being public.

### AI-generated learning content

Only generate study material from content the project is authorized to process. The client requests content by a validated episode ID; it does not submit arbitrary upstream URLs or raw provider credentials. The Worker loads the authorized transcript, applies length limits/chunking, calls the configured AI provider using a server-side secret, validates a strict JSON schema, and caches by transcript hash + prompt/schema version + model.

Label AI content with its provider/model and generated timestamp; distinguish it from the publisher description and verbatim transcript. Validate outputs and return an explicit unavailable/error state if the provider is not configured, a transcript is absent, rate/quota limits are hit, or schema validation fails. Never return success-shaped placeholder content.

Suggested generated-content contract:

```json
{
  "schemaVersion": 1,
  "source": {
    "kind": "publisher-transcript",
    "transcriptHash": "sha256:...",
    "language": "en"
  },
  "generated": {
    "provider": "configured-provider",
    "model": "configured-model",
    "createdAt": "ISO-8601",
    "promptVersion": 1
  },
  "summary": {
    "overview": "...",
    "keyPoints": ["..."],
    "timestamps": [{"start": 10, "text": "..."}]
  },
  "translations": {
    "uz": {"overview": "...", "keyPoints": ["..."]},
    "ru": {"overview": "...", "keyPoints": ["..."]}
  },
  "vocabulary": [
    {"term": "...", "definition": "...", "translationUz": "...",
     "translationRu": "...", "example": "...", "timestamp": 10, "level": "B1"}
  ],
  "quiz": [
    {"type": "multiple-choice", "question": "...", "options": ["..."],
     "answerIndex": 0, "explanation": "...", "timestamp": 10}
  ]
}
```

This is a target contract, not currently implemented data. Do not generate any of it until the provider, rights, budget, retention, and quality requirements are approved.

## Feature architecture

1. **Premium dark UI:** retain the current CSS-variable theme foundation. Improve typography, contrast, responsive player layout, skeleton/loading/error/empty states, and subtle motion while honoring `prefers-reduced-motion`. Keep light theme and all current routes/settings.
2. **YouTube podcast discovery:** keep documented Data API v3 search/videos metadata in the catalog workflow. Present video as video, link back to YouTube, and disclose that background playback/captions follow YouTube's player and platform rules. Measure quotas and query costs.
3. **Synchronized transcripts:** use timestamped, authorized publisher transcript segments. Associate each with its media time; update active segment during playback, allow tap-to-seek, and keep the active cue visible. Provide a clear unavailable state if no licensed transcript exists.
4. **AI summaries:** generate only from an authorized transcript (or an explicitly licensed source). Show a real generated summary separately from the publisher description and transcript excerpts, with provenance, retry/error state, and caching.
5. **English-to-Uzbek/Russian translation:** use the approved AI/translation provider server-side. Translate summary/vocabulary first; translate full transcripts only if rights, cost, latency, and retention are approved. Preserve timestamps and source text association.
6. **Vocabulary builder:** ground entries in the transcript with definition, UZ/RU translation, example/context, timestamp, and optionally reviewed CEFR level. Let learners save/mark terms and filter; do not call raw word-frequency output a vocabulary lesson.
7. **Interactive listening quizzes:** generate transcript-grounded questions with answer rationale and timestamps. Validate output schema and support keyboard/touch. Keep answer keys out of student-visible prompts until submission.
8. **Student dashboard:** begin local-first with learning streak, minutes, saved vocabulary, quiz results, and history. For sync across devices, add opt-in authentication, a Worker API, and a D1 schema with data export/deletion and privacy disclosure.
9. **Personalized recommendations:** initially compute on-device from explicit language/topic preferences and local completion/favorites. Server-side personalization is a later opt-in feature after a privacy model and account storage exist. Do not send sensitive listening history to an AI model by default.
10. **English, Uzbek, Russian interface:** keep the existing three UI locales and centralize all strings. Add locale tests and fallbacks; distinguish interface language from episode/transcript language. Turkish may remain a content language without being an interface locale.

## Services and secret boundaries

### Current GitHub Actions secrets

- `YOUTUBE_API_KEY` — catalog metadata discovery; restrict in Google Cloud to YouTube Data API v3, required referrers where applicable, and a conservative quota. Never assume a key is private if placed in frontend assets.
- `PODCASTINDEX_KEY`
- `PODCASTINDEX_SECRET`

These are already wired into `.github/workflows/update-catalog.yml`. Use secrets only in the job that needs them.

### Future server-side configuration

- `AI_API_KEY` (or provider-specific secret name) — only if the owner selects and funds an AI service for summaries, translation, vocabulary, and quizzes. Store as a Cloudflare Worker secret, not a Pages variable or GitHub-committed file.
- `TRANSCRIPT_PROVIDER_KEY` — only if a separately licensed transcript provider is selected. It is not a way to bypass YouTube owner authorization or publisher rights.
- Cloudflare bindings/IDs for KV and/or D1 are configuration identifiers, not credentials; keep deployment configuration in a reviewed Wrangler config, but bind actual secrets with Wrangler secret management.

### Optional identity and persistence services

- Google OAuth requires an actual OAuth flow, authorized origins/redirects, token verification on the backend, and careful handling of tokens. `G_CLIENT_ID` alone does not implement sign-in and is not a secret.
- Cloudflare D1 can store accounts/progress if account sync is approved. KV is appropriate for generated, cacheable study artifacts keyed by transcript hash; do not store secrets in KV.
- A provider is not “configured” merely because a secret name exists. Add a health/configuration status and return explicit unavailable errors when secrets, rights, or provider access are absent.

## Mobile, accessibility, and performance

- Keep `viewport-fit=cover`, safe-area offsets, responsive CSS, large touch targets, and iPhone Safari layout tests. Test HTML audio lifecycle/background behavior on actual iOS; do not promise background video playback.
- Register the manifest/service worker deliberately; use versioned static shell caching and bounded cache rules. Avoid caching authenticated responses or private learning data in a shared service-worker cache.
- Load large transcripts on demand. Paginate/virtualize very long transcript lists; keep the ~463 KB catalog response and downloaded transcript totals under measurement.
- Add keyboard-operable tabs, visible focus, screen-reader labels/state, contrast checks, reduced-motion handling, and error/loading announcements.
- Add offline and flaky-network tests, quota/provider failure tests, and iPhone Safari checks before claiming PWA/offline support.

## Files and responsibilities in the planned implementation

| File/path | Planned change and reason |
|---|---|
| `index.html` | Preserve current shell and behavior; progressively extract semantic markup and app entry point, add feature UI and accessibility, link the manifest, and load only public config if still needed. |
| `assets/css/` (new) | Move/tune theme, responsive layout, motion, and accessible component styles out of the oversized inline stylesheet. |
| `src/` (new, vanilla ES modules) | Separate routing, catalog client, player, transcript/study views, local preferences, locale strings, dashboard, and recommendation logic without requiring a framework/build step. |
| `config.js` | Remove unused/duplicate public credentials or keep only non-secret deployment settings; never put AI/transcript provider keys here. |
| `data/catalog.json` | Add a versioned metadata schema, provenance/source links, and explicit transcript-availability metadata; preserve the static discovery contract. |
| `data/tx/` | Store only authorized publisher/project transcripts, validated and sized; retain source/provenance information. |
| `data/study/` (optional static/cache artifacts) | Only for approved, non-sensitive, reusable generated study artifacts; otherwise serve/cache via Worker KV with transcript hash and prompt/model version. |
| `scripts/build-catalog.mjs` | Add schema validation, bounded concurrency/timeouts, coverage/provider diagnostics, quality/deduping safeguards, and stale transcript cleanup without scraping. |
| `.github/workflows/update-catalog.yml` | Scope write permissions to the catalog commit step, pin/maintain trusted actions, validate build artifacts, and fail safely on partial/corrupt results. |
| `worker/episode-content.js` | Implement strict routes, episode allowlist/source lookup, licensed-transcript loading, AI/translation adapters, response validation, caching, auth/quota controls, and safe observability. |
| `wrangler.toml` or `wrangler.jsonc` (new) | Define Worker entry, routes, non-secret bindings, and KV/D1 resources; never place secret values in it. |
| `migrations/` (new, only if sync is approved) | Version D1 tables for users, progress, saved vocabulary, quiz attempts, and retention/deletion requirements. |
| `sw.js` and `manifest.json` | Register, version, and bound offline caching; align install metadata with actual capabilities and avoid caching private API responses. |
| `README.md` and `docs/` | Keep setup/security instructions aligned with implemented services, permissions, and user-facing behavior. |
| `tests/` (new) | Add unit/contract tests for catalog/parser/study content and browser tests for routes, player, mobile layouts, accessibility, and provider failures. |
