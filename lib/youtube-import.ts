import { fetchText } from "./fetch-text";
import { youtubeId } from "./youtube";

export interface FoundVideo {
  id: string;
  title: string;
  channel?: string;
}

const decode = (value: string) =>
  value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

/** Reads an Atom or RSS feed, keeping the entries that point at YouTube videos. */
export function parseFeed(xml: string): FoundVideo[] {
  const videos = new Map<string, FoundVideo>();
  for (const [, entry] of xml.matchAll(/<(?:entry|item)[\s>]([\s\S]*?)<\/(?:entry|item)>/g)) {
    const link =
      entry.match(/<yt:videoId>([\w-]{11})</)?.[1] ??
      entry.match(/https?:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)[\w-]{11}/)?.[0];
    const id = link && youtubeId(decode(link));
    if (!id) continue;
    const title = decode(entry.match(/<title[^>]*>([\s\S]*?)<\/title>/)?.[1] ?? id).trim();
    const channel = entry.match(/<name>([\s\S]*?)<\/name>/)?.[1];
    videos.set(id, { id, title, channel: channel && decode(channel).trim() });
  }
  return [...videos.values()];
}

async function playlistViaApi(playlistId: string, key: string): Promise<FoundVideo[]> {
  const videos: FoundVideo[] = [];
  let pageToken = "";
  do {
    const params = new URLSearchParams({ part: "snippet", maxResults: "50", playlistId, key, pageToken });
    const response = await fetch(`https://www.googleapis.com/youtube/v3/playlistItems?${params}`, {
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) throw new Error(`YouTube API answered ${response.status}.`);
    const data = await response.json();
    for (const { snippet } of data.items ?? []) {
      if (snippet.title === "Private video" || snippet.title === "Deleted video") continue;
      videos.push({ id: snippet.resourceId.videoId, title: snippet.title, channel: snippet.videoOwnerChannelTitle });
    }
    pageToken = data.nextPageToken ?? "";
  } while (pageToken && videos.length < 5000);
  return videos;
}

/**
 * Accepts a playlist URL or id, a channel URL with /channel/UC…, or any RSS/Atom feed URL.
 * With YOUTUBE_API_KEY a playlist is read in full; YouTube's public feed only lists 15 videos.
 */
export async function importYouTube(input: string): Promise<{ videos: FoundVideo[]; partial: boolean }> {
  const value = input.trim();
  let url: URL | undefined;
  try {
    url = new URL(value);
  } catch {}
  const isYouTube = url && /(^|\.)(youtube\.com|youtu\.be)$/.test(url.hostname);
  const playlistId = isYouTube ? url!.searchParams.get("list") : /^(PL|UU|OL|FL)[\w-]{10,}$/.test(value) ? value : null;
  const channelId = isYouTube ? url!.pathname.match(/\/channel\/(UC[\w-]{22})/)?.[1] : /^UC[\w-]{22}$/.test(value) ? value : null;

  if (playlistId && process.env.YOUTUBE_API_KEY) {
    return { videos: await playlistViaApi(playlistId, process.env.YOUTUBE_API_KEY), partial: false };
  }
  const isFeed = url?.pathname === "/feeds/videos.xml";
  let feed: string;
  if (playlistId) feed = `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(playlistId)}`;
  else if (channelId) feed = `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`;
  else if (url && (!isYouTube || isFeed) && ["http:", "https:"].includes(url.protocol)) feed = url.href;
  else throw new Error("Enter a playlist URL, a /channel/UC… URL, or an RSS feed URL.");
  const videos = parseFeed((await fetchText(feed)).text);
  return { videos, partial: new URL(feed).hostname.endsWith("youtube.com") && videos.length >= 15 };
}
