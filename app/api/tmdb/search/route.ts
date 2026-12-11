import { TmdbError, searchTmdb } from "@/lib/tmdb";
import type { TmdbFilter } from "@/lib/types";
import { fail } from "@/lib/validate";

export const dynamic = "force-dynamic";

const FILTERS: TmdbFilter[] = ["all", "movie", "tv", "documentary", "anime"];

/** GET ?q=…&type=all|movie|tv|documentary|anime&page=1. Without q, returns what's popular. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const filter = FILTERS.find((f) => f === params.get("type")) ?? "all";
  const page = Math.min(500, Math.max(1, Math.floor(Number(params.get("page")) || 1)));
  try {
    return Response.json(await searchTmdb((params.get("q") ?? "").trim().slice(0, 200), filter, page));
  } catch (error) {
    return error instanceof TmdbError ? fail(error.message, error.status) : fail("TMDB search failed.", 500);
  }
}
