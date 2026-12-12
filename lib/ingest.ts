import { getDb, upsertItems, type NewItem } from "./db";
import { ingestIptv } from "./iptv";
import { ingestMotorsport } from "./motorsport";
import { ingestMovies } from "./movies";
import { ingestPicks } from "./picks";
import { sectionForArea, sectionForChannel, type TechSection } from "./tech-sections";
import { youtubeWatchUrl } from "./youtube";

export const CURATION_SOURCES = [
  "hackertube",
  "tristantube",
  "iptv",
  "motorsport",
  "picks",
  "movies",
] as const;
export type CurationSource = (typeof CURATION_SOURCES)[number];

/**
 * TristanTube is a static site backed by one videos.json.
 * HackerTube publishes its whole dataset as a download (ODC-By 1.0, see /data on the site);
 * its robots.txt asks bots not to crawl /api/, so we never page through that.
 * Live channels come from iptv-org (lib/iptv.ts), race videos from the series' channels (lib/motorsport.ts).
 */
const URLS = {
  tristantube: "https://karpathy.ai/tristan-tube/videos.json",
  hackertube: "https://hackertube.org/download/videos.jsonl",
};

type Log = (message: string) => void;

async function download(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: { "User-Agent": "uhf-tv/0.2 (personal library import)" },
    signal: AbortSignal.timeout(120_000),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`${url} answered ${response.status}.`);
  return response.text();
}

type VideoSource = keyof typeof URLS;

const videoItem = (source: VideoSource, id: string, section: TechSection, rank: number) => ({
  id: `${source}:${id}`,
  category: section,
  tag: section,
  source,
  type: "youtube" as const,
  url: youtubeWatchUrl(id),
  youtubeId: id,
  sortOrder: rank,
});

interface TristanData {
  channels: { name: string; tier?: string; tag?: string }[];
  videos: [id: string, title: string, duration: number | null, views: number | null, channel: number][];
}

export function parseTristanTube(text: string): NewItem[] {
  const data = JSON.parse(text) as TristanData;
  const tierRank = (tier = "") => "SABCD".indexOf(tier) + 1 || 6;
  return data.videos
    .filter(([id, title]) => id && title)
    .map(([id, title, duration, views, channelIndex]) => {
      const channel = data.channels[channelIndex];
      return { id, title, duration, views: views ?? 0, channel };
    })
    .sort((a, b) => tierRank(a.channel?.tier) - tierRank(b.channel?.tier) || b.views - a.views)
    .map((v, rank) => ({
      ...videoItem("tristantube", v.id, sectionForChannel(v.channel?.name), rank),
      title: v.title,
      channel: v.channel?.name,
      durationSeconds: v.duration || undefined,
      tier: v.channel?.tier,
      tags: [v.channel?.tier && `Tier ${v.channel.tier}`, v.channel?.tag].filter(Boolean) as string[],
    }));
}

interface HackerVideo {
  vid: string;
  title: string;
  channel?: string;
  tags?: string[];
  content_type?: string;
  categories?: { area: string }[];
  duration_s?: number;
}

/** One JSON object per line, already ordered best first. */
export function parseHackerTube(text: string): NewItem[] {
  return text
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => JSON.parse(line) as HackerVideo)
    .filter((v) => v.vid && v.title)
    .map((v, rank) => ({
      ...videoItem("hackertube", v.vid, sectionForArea(v.categories?.[0]?.area), rank),
      title: v.title,
      channel: v.channel,
      durationSeconds: v.duration_s || undefined,
      tags: [v.content_type, ...(v.tags ?? [])].filter(Boolean) as string[],
    }));
}

export interface IngestResult {
  sources: Partial<Record<CurationSource, { count: number } | { error: string }>>;
  stats: ReturnType<typeof curationStats>;
}

export function curationStats() {
  return getDb()
    .prepare(
      `SELECT source, COUNT(*) AS total FROM items
       WHERE source IN ('hackertube', 'tristantube', 'iptv', 'motorsport', 'picks', 'movies') GROUP BY source ORDER BY source`,
    )
    .all() as { source: CurationSource; total: number }[];
}

async function ingestVideos(source: VideoSource, log: Log): Promise<number> {
  log(`Downloading ${URLS[source]}`);
  const text = await download(URLS[source]);
  const items = source === "tristantube" ? parseTristanTube(text) : parseHackerTube(text);
  if (!items.length) throw new Error("The dataset was empty; the site's format may have changed.");
  upsertItems(getDb(), items);
  getDb().prepare("DELETE FROM meta WHERE key = ?").run(`resort:${source}`);
  return items.length;
}

/** Both catalogs share some videos. HackerTube's copy wins, as it has a subject for each one. */
function dropDuplicates() {
  getDb()
    .prepare(
      `DELETE FROM items WHERE source = 'tristantube' AND favorite = 0
       AND youtubeId IN (SELECT youtubeId FROM items WHERE source = 'hackertube')`,
    )
    .run();
}

async function run(sources: readonly CurationSource[], log: Log): Promise<IngestResult> {
  const result: IngestResult["sources"] = {};
  for (const source of sources) {
    try {
      const count =
        source === "iptv" ? await ingestIptv(log)
        : source === "motorsport" ? await ingestMotorsport(log)
        : source === "picks" ? await ingestPicks(log)
        : source === "movies" ? await ingestMovies(log)
        : await ingestVideos(source as VideoSource, log);
      result[source] = { count };
      log(`${source}: ${count} saved`);
    } catch (error) {
      result[source] = { error: (error as Error).message };
      log(`${source} failed: ${(error as Error).message}`);
    }
  }
  dropDuplicates();
  getDb().exec("ANALYZE");
  return { sources: result, stats: curationStats() };
}

// On globalThis because the dev server re-evaluates modules, which would otherwise allow two runs at once.
const state = globalThis as unknown as { ingestRun?: Promise<IngestResult> | null; autoIngestAt?: number };

const REFRESH_MS = 3 * 60 * 60 * 1000;

export function ingestCurations(sources: readonly CurationSource[] = CURATION_SOURCES, log: Log = () => {}) {
  state.ingestRun ??= run(sources, log).finally(() => (state.ingestRun = null));
  return state.ingestRun;
}

export const isIngesting = () => !!state.ingestRun;

/** Downloads missing catalogs and the channels' latest videos, in the background. At most every few hours. */
export function autoIngest() {
  if (state.autoIngestAt && Date.now() - state.autoIngestAt < REFRESH_MS) return;
  state.autoIngestAt = Date.now();
  const have = new Set(curationStats().map((s) => s.source));
  // Set by a migration when a catalog has to be downloaded again.
  const stale = new Set(getDb().prepare("SELECT key FROM meta WHERE key LIKE 'resort:%'").pluck().all() as string[]);
  const missing = CURATION_SOURCES.filter(
    (s) => s === "motorsport" || s === "picks" || !have.has(s) || stale.has(`resort:${s}`),
  );
  if (missing.length) void ingestCurations(missing, (m) => console.log(`[ingest] ${m}`));
}
