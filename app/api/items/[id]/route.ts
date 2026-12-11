import { deleteItem, getItem, updateItem } from "@/lib/items";
import { fail } from "@/lib/validate";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  const item = getItem((await params).id);
  return item ? Response.json(item) : fail("Not found.", 404);
}

export async function PATCH(request: Request, { params }: Context) {
  const { id } = await params;
  const body = await request.json().catch(() => null);
  if (!body) return fail("Invalid request body.");
  const item = updateItem(id, body);
  return item ? Response.json(item) : fail("Not found.", 404);
}

export async function DELETE(_request: Request, { params }: Context) {
  deleteItem((await params).id);
  return new Response(null, { status: 204 });
}
