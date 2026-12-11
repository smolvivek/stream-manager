import { fetchText } from "@/lib/fetch-text";
import { addItems, userSortOrder } from "@/lib/items";
import { isHlsManifest, parseM3U } from "@/lib/m3u";
import { destination, fail, guessType, isHttpUrl, text } from "@/lib/validate";
import { youtubeId } from "@/lib/youtube";

const MAX_CHANNELS = 20000;

/** M3U / M3U8 channel list: { url } or { text }, plus name, category, tag. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body) return fail("Invalid request body.");
  const url = text(body.url, 4000);
  let playlist = typeof body.text === "string" ? body.text : "";
  let baseUrl: string | undefined;

  if (url) {
    if (!isHttpUrl(url)) return fail("URL must start with http:// or https://");
    try {
      ({ text: playlist, finalUrl: baseUrl } = await fetchText(url));
    } catch (error) {
      return fail(`Could not fetch the playlist. ${(error as Error).message}`, 502);
    }
  }
  if (!playlist.trim()) return fail("Paste M3U text or enter a playlist URL.");
  if (isHlsManifest(playlist)) return fail("That is a single HLS stream, not a channel list. Use the Single stream tab.");

  const entries = parseM3U(playlist, baseUrl).slice(0, MAX_CHANNELS);
  if (!entries.length) return fail("No channels found. Expected #EXTINF lines followed by URLs.");

  const name = text(body.name, 100) || (url ? new URL(url).pathname.split("/").pop() || new URL(url).hostname : "Pasted playlist");
  const target = destination(body);
  const items = entries.map((entry, i) => {
    const guessed = guessType(entry.url);
    // Channel lists are mostly HLS, even when the URL doesn't end in .m3u8.
    const type = guessed === "iframe" ? ("hls" as const) : guessed;
    return {
      ...target,
      id: crypto.randomUUID(),
      source: "user",
      title: entry.title,
      channel: entry.category,
      type,
      url: entry.url,
      youtubeId: type === "youtube" ? youtubeId(entry.url) : undefined,
      logo: entry.logo,
      referer: entry.referer,
      userAgent: entry.userAgent,
      useProxy: Boolean(entry.referer || entry.userAgent),
      isLive: type === "hls",
      sortOrder: userSortOrder(i),
    };
  });
  addItems(items, name);
  return Response.json({ count: items.length, first: items[0].id }, { status: 201 });
}
