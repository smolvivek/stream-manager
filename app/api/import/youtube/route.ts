import { addItems, userSortOrder } from "@/lib/items";
import { destination, fail, text } from "@/lib/validate";
import { youtubeWatchUrl } from "@/lib/youtube";
import { importYouTube } from "@/lib/youtube-import";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const input = text(body?.url, 4000);
  if (!input) return fail("Enter a playlist or feed URL.");
  let result;
  try {
    result = await importYouTube(input);
  } catch (error) {
    return fail(`Could not import. ${(error as Error).message}`, 502);
  }
  if (!result.videos.length) return fail("No videos found. The playlist may be private or empty.");
  const target = destination(body);
  const items = result.videos.map((video, i) => ({
    ...target,
    id: crypto.randomUUID(),
    source: "user",
    title: video.title,
    channel: video.channel,
    type: "youtube" as const,
    url: youtubeWatchUrl(video.id),
    youtubeId: video.id,
    sortOrder: userSortOrder(i),
  }));
  addItems(items, text(body.name, 100) || `YouTube: ${items[0].channel ?? "playlist"}`);
  return Response.json({ count: items.length, first: items[0].id, partial: result.partial }, { status: 201 });
}
