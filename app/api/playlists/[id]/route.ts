import { deletePlaylist } from "@/lib/items";

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  deletePlaylist((await params).id);
  return new Response(null, { status: 204 });
}
