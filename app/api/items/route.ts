import { autoIngest } from "@/lib/ingest";
import { addItems, getItem, listChannels, listItems, parseFilters, userSortOrder } from "@/lib/items";
import { fail, parseStreamInput } from "@/lib/validate";

export const dynamic = "force-dynamic";

/** GET ?category&tag&q&quick=1&favorites=1&offset&limit, or &random=1 to channel surf. */
export async function GET(request: Request) {
  autoIngest();
  const params = new URL(request.url).searchParams;
  const filters = parseFilters(params);
  // The TV app asks for the newest upload first; the web library keeps its curated order.
  const newest = params.get("order") === "newest";
  if (params.get("channels") === "1") return Response.json(listChannels(filters));
  if (params.get("random") === "1") {
    const { total } = listItems(filters, 0, 0, newest);
    if (!total) return Response.json({ item: null, index: 0, total });
    let index = Math.floor(Math.random() * total);
    let item = listItems(filters, index, 1, newest).items[0];
    // Don't "change channel" to the one already on.
    if (total > 1 && item.id === params.get("exclude")) {
      index = (index + 1) % total;
      item = listItems(filters, index, 1, newest).items[0];
    }
    return Response.json({ item, index, total });
  }
  const offset = Math.max(0, Math.floor(Number(params.get("offset")) || 0));
  const limit = Math.min(200, Math.max(0, Math.floor(Number(params.get("limit") ?? 100) || 0)));
  return Response.json(listItems(filters, offset, limit, newest));
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const input = body ? parseStreamInput(body) : "Invalid request body.";
  if (typeof input === "string") return fail(input);
  const id = crypto.randomUUID();
  addItems([{ ...input, id, sortOrder: userSortOrder() }]);
  return Response.json(getItem(id), { status: 201 });
}
