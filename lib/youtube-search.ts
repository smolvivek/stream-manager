import type { Item } from "./types";

/**
 * Searches YouTube itself, for the queries the library has nothing good for.
 *
 * The results page carries its data as `ytInitialData`, so this reads that rather than scraping
 * the rendered HTML. Nothing is stored: results are built as items for the reply and played
 * straight from the list.
 */

export interface YouTubeHit {
  id: string;
  title: string;
  channel: string;
  seconds: number;
}

const UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

/** Ten minutes of answers per query: a remote that repeats a letter must not hammer YouTube. */
const CACHE_MS = 10 * 60_000;
const cache = new Map<string, { at: number; hits: YouTubeHit[] }>();

interface Renderer {
  videoId?: string;
  title?: { runs?: { text?: string }[] };
  ownerText?: { runs?: { text?: string }[] };
  lengthText?: { simpleText?: string };
  badges?: { metadataBadgeRenderer?: { style?: string } }[];
}

export async function searchYouTube(query: string, limit = 12): Promise<YouTubeHit[]> {
  const key = query.toLowerCase();
  const cached = cache.get(key);
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.hits.slice(0, limit);

  const url =
    "https://www.youtube.com/results?search_query=" +
    encodeURIComponent(query) +
    "&sp=EgIQAQ%253D%253D";

  try {
    const response = await fetch(url, {
      headers: { "user-agent": UA, "accept-language": "en-US,en;q=0.9" },
      signal: AbortSignal.timeout(12_000),
      cache: "no-store",
    });
    if (!response.ok) return failed(query);
    const html = await response.text();
    const data = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/)?.[1];
    if (!data) return failed(query);

    const hits: YouTubeHit[] = [];
    const seen = new Set<string>();
    const walk = (node: unknown) => {
      if (!node || typeof node !== "object" || hits.length >= 40) return;
      const videos = (node as { videoRenderer?: Renderer }).videoRenderer;
      if (videos?.videoId && !seen.has(videos.videoId)) {
        seen.add(videos.videoId);
        const title = videos.title?.runs?.map((r) => r.text ?? "").join("") ?? "";
        if (title) {
          hits.push({
            id: videos.videoId,
            title,
            channel: videos.ownerText?.runs?.[0]?.text ?? "",
            seconds: clock(videos.lengthText?.simpleText),
          });
        }
      }
      for (const value of Object.values(node as Record<string, unknown>)) walk(value);
    };
    walk(JSON.parse(data));

    cache.set(key, { at: Date.now(), hits });
    return hits.slice(0, limit);
  } catch {
    return failed(query);
  }
}

/** An empty list is cached too, so a dead network is not retried on every keystroke. */
function failed(query: string): YouTubeHit[] {
  cache.set(query.toLowerCase(), { at: Date.now(), hits: [] });
  return [];
}

/** "1:02:03" or "12:37" as seconds. */
function clock(text?: string): number {
  if (!text) return 0;
  const parts = text.split(":").map((part) => Number(part));
  if (parts.some((part) => !Number.isFinite(part))) return 0;
  return parts.reduce((total, part) => total * 60 + part, 0);
}

/** Search hits as items the television can play, marked so the shelf can say where they came from. */
export function asItems(hits: YouTubeHit[]): Item[] {
  return hits.map(
    (hit) =>
      ({
        id: `yt:${hit.id}`,
        category: "movies",
        tag: "movie",
        source: "youtube",
        title: hit.title,
        channel: hit.channel ? `YouTube · ${hit.channel}` : "YouTube",
        type: "youtube",
        url: `https://www.youtube.com/watch?v=${hit.id}`,
        youtubeId: hit.id,
        durationSeconds: hit.seconds || undefined,
        external: true,
      }) as unknown as Item,
  );
}
