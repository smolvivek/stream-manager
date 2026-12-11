import { parseBulk, validateBulk } from "@/lib/bulk";
import { addItems, userSortOrder } from "@/lib/items";
import { destination, fail, text } from "@/lib/validate";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const input = typeof body?.text === "string" ? body.text : "";
  if (!input.trim()) return fail("Paste some links or JSON.");
  const { entries, error } = parseBulk(input);
  if (error) return fail(error);
  const { valid, skipped } = validateBulk(entries.slice(0, 20000), destination(body));
  if (!valid.length) return fail("No valid links found.");
  const items = valid.map((item, i) => ({ ...item, id: crypto.randomUUID(), sortOrder: userSortOrder(i) }));
  addItems(items, text(body.name, 100) || `Bulk import (${items.length})`);
  return Response.json({ count: items.length, skipped, first: items[0].id }, { status: 201 });
}
