export type StreamType = "hls" | "mp4" | "youtube" | "iframe";
export const STREAM_TYPES: StreamType[] = ["hls", "mp4", "youtube", "iframe"];

export type CategoryId = "style" | "gear" | "design" | "motorsport" | "cartoons" | "comedy" | "sports" | "training" | "making" | "science" | "code" | "ai" | "games" | "ideas" | "culture" | "news" | "movies" | "breaks" | "ambient";

export interface Item {
  id: string;
  category: CategoryId;
  /** Sub-tag slug within the category (see lib/catalog.ts). */
  tag: string;
  /** "seed", "user", or the catalog it came from. */
  source: string;
  title: string;
  channel?: string;
  type: StreamType;
  url: string;
  youtubeId?: string;
  durationSeconds?: number;
  /** A continuous broadcast: no duration, never seeks. */
  isLive: boolean;
  tier?: string;
  tags: string[];
  logo?: string;
  favorite: boolean;
  /** Route HLS/MP4 playback through /api/proxy. */
  useProxy: boolean;
  referer?: string;
  userAgent?: string;
  /** Iframe embeds are sandboxed unless this is false. */
  sandbox: boolean;
  playlistId?: string;
}

export interface ItemFilters {
  category?: CategoryId;
  tag?: string;
  channel?: string;
  q?: string;
  /** Only on-demand items under 20 minutes (live broadcasts are left alone). */
  quick?: boolean;
  favorites?: boolean;
  /** Only live broadcasts, from every section. */
  live?: boolean;
}

export interface ItemPage {
  items: Item[];
  total: number;
}

export interface Playlist {
  id: string;
  name: string;
  count: number;
}

export type TmdbFilter = "all" | "movie" | "tv" | "documentary" | "anime";

export interface TmdbResult {
  tmdbId: number;
  imdbId?: string;
  mediaType: "movie" | "tv";
  title: string;
  year?: string;
  poster?: string;
  overview?: string;
}

export interface TmdbSeason {
  season: number;
  name: string;
  episodes: number;
}
