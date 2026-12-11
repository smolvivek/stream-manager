import { listPlaylists } from "@/lib/items";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(listPlaylists());
}
