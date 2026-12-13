// Builds data/catalog.json from YouTube Data API v3 and Podcast Index.
// Run in GitHub Actions (Node 22, no dependencies); credentials are environment secrets.
import { createHash } from "node:crypto";
import { mkdir, writeFile, readFile } from "node:fs/promises";

const YT_KEY = process.env.YOUTUBE_API_KEY;
const PI_KEY = process.env.PODCASTINDEX_KEY;
const PI_SECRET = process.env.PODCASTINDEX_SECRET;
const LANGS = ["en", "uz", "ru", "tr"];
const YT_QUERIES = [
  ["oʻzbek podcast", "uz", "UZ", "other"], ["biznes podkast", "uz", "UZ", "business"],
  ["psixologiya podkast", "uz", "UZ", "psychology"], ["подкаст узбекистан", "ru", "UZ", "other"],
  ["подкаст психология", "ru", "RU", "psychology"], ["подкаст наука", "ru", "RU", "science"],
  ["learn english podcast", "en", "US", "education"], ["IELTS listening podcast", "en", "US", "education"],
  ["business podcast interview", "en", "US", "business"], ["technology podcast", "en", "US", "technology"],
  ["türkçe podcast", "tr", "TR", "other"],
];
const PI_QUERIES = [
  ["uzbek", "uz", "other"], ["oʻzbek podkast", "uz", "other"],
  ["подкаст узбекистан", "ru", "other"], ["подкаст психология", "ru", "psychology"],
  ["подкаст наука", "ru", "science"], ["learn english", "en", "education"],
  ["IELTS", "en", "education"], ["business", "en", "business"],
  ["technology", "en", "technology"], ["psychology", "en", "psychology"], ["türkçe podcast", "tr", "other"],
];
const MAX_TRANSCRIPTS = 40;
const strip = h => String(h || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const iso = d => { const m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(d || ""); return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0; };
const lang2 = (l, fb) => { const c = String(l || "").slice(0, 2).toLowerCase(); return LANGS.includes(c) ? c : fb; };

async function getJson(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error(`${response.status} ${url.split("?")[0]}`);
  return response.json();
}

async function youtube() {
  if (!YT_KEY) { console.log("No YOUTUBE_API_KEY; skipping YouTube"); return []; }
  const found = new Map();
  for (const [q, lang, region, cat] of YT_QUERIES) {
    try {
      const url = new URL("https://www.googleapis.com/youtube/v3/search");
      for (const [key, value] of Object.entries({ part: "snippet", type: "video", videoDuration: "long", videoEmbeddable: "true", maxResults: "20", q, relevanceLanguage: lang, regionCode: region, key: YT_KEY })) url.searchParams.set(key, value);
      const result = await getJson(url);
      for (const item of result.items || []) if (!found.has(item.id.videoId)) found.set(item.id.videoId, { lang, cat });
    } catch (error) { console.warn("YouTube search failed:", error.message); }
  }
  const ids = [...found.keys()], output = [];
  for (let i = 0; i < ids.length; i += 50) {
    try {
      const url = new URL("https://www.googleapis.com/youtube/v3/videos");
      url.searchParams.set("part", "snippet,contentDetails,status");
      url.searchParams.set("id", ids.slice(i, i + 50).join(","));
      url.searchParams.set("key", YT_KEY);
      const result = await getJson(url);
      for (const video of result.items || []) {
        const meta = found.get(video.id), duration = iso(video.contentDetails?.duration);
        if (video.status?.embeddable === false || duration < 1200) continue;
        const snippet = video.snippet;
        output.push({
          id: "yt_" + video.id, type: "yt", yt: video.id, title: snippet.title, show: snippet.channelTitle,
          lang: lang2(snippet.defaultAudioLanguage || snippet.defaultLanguage, meta.lang), cat: meta.cat,
          desc: strip(snippet.description).slice(0, 500),
          thumb: snippet.thumbnails?.high?.url || snippet.thumbnails?.medium?.url || "",
          pub: snippet.publishedAt, dur: duration,
        });
      }
    } catch (error) { console.warn("YouTube videos failed:", error.message); }
  }
  console.log("YouTube items:", output.length);
  return output;
}

async function podcastIndex(path) {
  const timestamp = Math.floor(Date.now() / 1000);
  const authorization = createHash("sha1").update(PI_KEY + PI_SECRET + timestamp).digest("hex");
  return getJson("https://api.podcastindex.org/api/1.0" + path, {
    headers: { "User-Agent": "bs-podcasts/1.0", "X-Auth-Date": String(timestamp), "X-Auth-Key": PI_KEY, Authorization: authorization },
  });
}

async function podcasts() {
  if (!PI_KEY || !PI_SECRET) { console.log("No Podcast Index keys; skipping"); return []; }
  const feeds = new Map();
  for (const [query, lang, cat] of PI_QUERIES) {
    try {
      const result = await podcastIndex(`/search/byterm?q=${encodeURIComponent(query)}&max=10`);
      for (const feed of result.feeds || []) {
        const feedLang = String(feed.language || "").slice(0, 2).toLowerCase();
        if (feedLang !== lang && !(lang === "uz" && !feedLang)) continue;
        if (!feeds.has(feed.id)) feeds.set(feed.id, { feed, lang, cat });
      }
    } catch (error) { console.warn("Podcast Index search failed:", error.message); }
  }
  const output = [];
  for (const [id, { feed, lang, cat }] of feeds) {
    try {
      const result = await podcastIndex(`/episodes/byfeedid?id=${id}&max=6`);
      for (const episode of result.items || []) {
        if (!episode.enclosureUrl?.startsWith("https://")) continue;
        if (episode.enclosureType && !episode.enclosureType.startsWith("audio")) continue;
        output.push({
          id: "rss_" + episode.id, type: "rss", audio: episode.enclosureUrl, title: strip(episode.title),
          show: feed.title, lang, cat, desc: strip(episode.description).slice(0, 500),
          thumb: (episode.image || episode.feedImage || feed.image || feed.artwork || "").replace(/^http:/, "https:"),
          pub: episode.datePublished ? new Date(episode.datePublished * 1000).toISOString() : "",
          dur: episode.duration || 0, txUrl: episode.transcriptUrl || "",
        });
      }
    } catch (error) { console.warn("Podcast Index episodes failed:", error.message); }
  }
  console.log("Podcast Index items:", output.length);
  return output;
}

function parseCues(source) {
  const output = [];
  for (const block of source.replace(/\r/g, "").split(/\n\n+/)) {
    const match = block.match(/(\d{1,2}:)?(\d{2}):(\d{2})[.,]\d{3}\s+-->/);
    if (!match) continue;
    const start = (match[1] ? parseInt(match[1]) : 0) * 3600 + +match[2] * 60 + +match[3];
    const text = block.split("\n").filter(line => !line.includes("-->") && !/^\d+$/.test(line.trim()) && !/^WEBVTT/.test(line))
      .join(" ").replace(/<[^>]+>/g, "").trim();
    if (text) output.push([start, text]);
  }
  return output;
}

async function fetchTranscript(url) {
  if (!url.startsWith("https://")) return null;
  const response = await fetch(url, { signal: AbortSignal.timeout(10000), headers: { "User-Agent": "bs-podcasts/1.0" } });
  if (!response.ok) return null;
  const source = await response.text();
  if (source.length > 2_000_000) return null;
  if (source.includes("-->")) return parseCues(source);
  try {
    const json = JSON.parse(source);
    if (Array.isArray(json.segments)) return json.segments.map(item => [Math.floor(item.startTime || 0), String(item.body || "")]).filter(item => item[1]);
  } catch {}
  return null;
}

const [yt, rss] = await Promise.all([youtube(), podcasts()]);
const seen = new Set(), items = [];
for (const item of [...rss, ...yt].sort((a, b) => String(b.pub).localeCompare(String(a.pub)))) {
  const key = item.id + "|" + (item.show + item.title).toLowerCase();
  if (seen.has(item.id) || seen.has(key)) continue;
  seen.add(item.id); seen.add(key); items.push(item);
}
let previous = [];
try { previous = JSON.parse(await readFile("data/catalog.json", "utf8")).items || []; } catch {}
if (!items.length && previous.length) { console.log("No new data; keeping previous catalog"); process.exit(0); }

await mkdir("data/tx", { recursive: true });
let transcripts = 0;
for (const item of items) {
  if (item.txUrl && transcripts < MAX_TRANSCRIPTS) {
    try {
      const segments = await fetchTranscript(item.txUrl);
      if (segments && segments.length > 3) {
        await writeFile(`data/tx/${item.id}.json`, JSON.stringify(segments));
        item.tx = true; transcripts++;
      }
    } catch {}
  }
  delete item.txUrl;
}
await writeFile("data/catalog.json", JSON.stringify({ updated: new Date().toISOString(), items: items.slice(0, 500) }));
console.log(`Wrote ${Math.min(items.length, 500)} items, ${transcripts} transcripts`);
