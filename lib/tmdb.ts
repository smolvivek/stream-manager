import type { TmdbFilter, TmdbResult, TmdbSeason } from "./types";

const DOCUMENTARY = 99;
const ANIMATION = 16;

export class TmdbError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function tmdb<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const key = process.env.TMDB_API_KEY?.trim();
  if (!key) throw new TmdbError("Add TMDB_API_KEY to .env.local and restart to browse the TMDB catalog.", 503);
  const query = new URLSearchParams(params);
  // TMDB issues two kinds of credential: a short v3 key, or a long v4 "read access token".
  const bearer = key.length > 40;
  if (!bearer) query.set("api_key", key);
  let response: Response;
  try {
    response = await fetch(`https://api.themoviedb.org/3${path}?${query}`, {
      headers: bearer ? { Authorization: `Bearer ${key}` } : undefined,
      signal: AbortSignal.timeout(15000),
      next: { revalidate: 3600 },
    });
  } catch {
    throw new TmdbError("Could not reach TMDB.", 502);
  }
  if (!response.ok) {
    throw new TmdbError(response.status === 401 ? "TMDB rejected the API key." : `TMDB answered ${response.status}.`, 502);
  }
  return response.json() as Promise<T>;
}

interface Raw {
  id: number;
  media_type?: string;
  title?: string;
  name?: string;
  release_date?: string;
  first_air_date?: string;
  poster_path?: string | null;
  overview?: string;
  genre_ids?: number[];
  original_language?: string;
}

const matches = (r: Raw, filter: TmdbFilter) => {
  if (filter === "documentary") return r.genre_ids?.includes(DOCUMENTARY) ?? false;
  if (filter === "anime") return (r.genre_ids?.includes(ANIMATION) ?? false) && r.original_language === "ja";
  return true;
};

export async function searchTmdb(q: string, filter: TmdbFilter, page: number) {
  const params: Record<string, string> = { page: String(page), include_adult: "false" };
  let path: string;
  let fixedType: "movie" | "tv" | undefined;
  if (q) {
    params.query = q;
    fixedType = filter === "movie" || filter === "tv" ? filter : undefined;
    path = `/search/${fixedType ?? "multi"}`;
  } else if (filter === "all") {
    path = "/trending/all/week";
  } else {
    fixedType = filter === "movie" || filter === "documentary" ? "movie" : "tv";
    path = `/discover/${fixedType}`;
    params.sort_by = "popularity.desc";
    if (filter === "documentary") params.with_genres = String(DOCUMENTARY);
    if (filter === "anime") {
      params.with_genres = String(ANIMATION);
      params.with_original_language = "ja";
    }
  }
  const data = await tmdb<{ results: Raw[]; total_pages: number }>(path, params);
  const found = data.results
    .map((r) => ({ ...r, media_type: fixedType ?? r.media_type }))
    .filter((r) => (r.media_type === "movie" || r.media_type === "tv") && matches(r, filter));

  // IMDb ids are a separate lookup per title; a failure just leaves one blank.
  const results: TmdbResult[] = await Promise.all(
    found.map(async (r) => {
      const ids = await tmdb<{ imdb_id?: string | null }>(`/${r.media_type}/${r.id}/external_ids`).catch(() => null);
      return {
        tmdbId: r.id,
        imdbId: ids?.imdb_id || undefined,
        mediaType: r.media_type as "movie" | "tv",
        title: r.title ?? r.name ?? "Untitled",
        year: (r.release_date || r.first_air_date)?.slice(0, 4) || undefined,
        poster: r.poster_path ? `https://image.tmdb.org/t/p/w342${r.poster_path}` : undefined,
        overview: r.overview || undefined,
      };
    }),
  );
  return { results, page, totalPages: Math.min(data.total_pages, 500) };
}

export async function tvSeasons(id: number): Promise<TmdbSeason[]> {
  const data = await tmdb<{ seasons?: { season_number: number; name: string; episode_count: number }[] }>(`/tv/${id}`);
  return (data.seasons ?? [])
    .filter((s) => s.season_number > 0 && s.episode_count > 0)
    .map((s) => ({ season: s.season_number, name: s.name, episodes: s.episode_count }));
}
