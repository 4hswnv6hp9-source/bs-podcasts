# b’s podcasts — configuration

## Static site

Set public values in `config.js`:

- `YT_KEY`: optional browser YouTube Data API v3 key. Restrict it to `https://4hswnv6hp9-source.github.io/*` and YouTube Data API v3 in Google Cloud.
- `G_CLIENT_ID`: existing Google OAuth web client ID.
- `EPISODE_API_URL`: HTTPS serverless `/api/episode-content` endpoint.
- `LOG_URL`: optional existing logging endpoint.

Never place AI keys or private provider credentials in `config.js`.

## Podcast catalog

The `Update catalog` workflow builds `data/catalog.json` daily or on demand. Add
the following repository Actions secrets under **Settings → Secrets and
variables → Actions** to enable the corresponding providers:

- `YOUTUBE_API_KEY`
- `PODCASTINDEX_KEY`
- `PODCASTINDEX_SECRET`

The workflow can run with either provider configured. Do not commit these
credentials or add them to the browser-facing `config.js`.

## Transcripts and study tools

The catalog includes transcripts only when a podcast publisher supplies one.
The app shows an extractive summary and transcript-based vocabulary in context
for those episodes; it does not generate or invent transcripts or AI content.
Vocabulary links open Wiktionary. Episodes without a publisher transcript show
the publisher description when available and explain why the study tools are
unavailable. The YouTube Data API key used for discovery does not grant access
to YouTube captions.

## Deployment and testing

Push `main` to GitHub Pages. The service worker cache is `bsp-v8`. Podcast
discovery and playback continue to work without AI credentials.
