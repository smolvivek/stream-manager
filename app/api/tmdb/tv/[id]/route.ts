import { TmdbError, tvSeasons } from "@/lib/tmdb";
import { fail } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) return fail("Invalid id.");
  try {
    return Response.json({ seasons: await tvSeasons(id) });
  } catch (error) {
    return error instanceof TmdbError ? fail(error.message, error.status) : fail("TMDB request failed.", 500);
  }
}
