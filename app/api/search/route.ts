import { listItems } from "@/lib/items";
import { asItems, searchYouTube } from "@/lib/youtube-search";

export const dynamic = "force-dynamic";

/**
 * GET ?q= — one box for the whole library, and YouTube behind it.
 *
 * Anything the library holds comes first, live channels included. If that is thin, YouTube is
 * asked too and its hits are returned as playable items, marked external so the client can say so.
 */
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q")?.trim().slice(0, 100) ?? "";
  if (query.length < 2) {
    return Response.json({ query, items: [], total: 0, library: 0, external: 0 });
  }

  const library = listItems({ q: query }, 0, 40, true);
  // Films lead: the YouTube answers behind them are films too, so the shelf reads as one thing.
  // The sort is stable, so everything else keeps the order the library gave it.
  const ordered = [...library.items].sort(
    (a, b) => (a.category === "movies" ? 0 : 1) - (b.category === "movies" ? 0 : 1),
  );
  const external = library.total < 20 ? await searchYouTube(query, 12) : [];
  const extra = asItems(external);

  return Response.json({
    query,
    items: [...ordered, ...extra],
    total: library.total + extra.length,
    library: library.total,
    external: extra.length,
  });
}
