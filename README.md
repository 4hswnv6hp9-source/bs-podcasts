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

## Episode endpoint

POST JSON:

```json
{"episodeId":"id","source":"youtube|rss","url":"","title":"","language":"en"}
```

Return:

```json
{"transcript":[{"start":0,"end":6,"text":""}],"summary":{"overview":"","keyPoints":[],"remember":"","vocabulary":[]},"availability":{"transcript":true,"summary":true}}
```

The frontend shows unavailable states and never invents content.

## Cloudflare Worker deployment

The included `worker/episode-content.js` is an endpoint skeleton. Add a KV namespace or provider adapter and bind secrets with Wrangler:

```bash
npm install -g wrangler
wrangler login
wrangler secret put AI_API_KEY
wrangler secret put TRANSCRIPT_PROVIDER_KEY
wrangler deploy worker/episode-content.js --name bs-podcasts-api
```

Set `window.EPISODE_API_URL` to the deployed HTTPS endpoint. No AI or transcript provider is activated until credentials and an authorised provider are configured.

## Deployment and testing

Push `main` to GitHub Pages. Service worker cache is `bsp-v6`. The RSS, Apple/iTunes discovery, Google sign-in, favourites, history and playback flows remain available without YouTube or AI configuration.
