import { getDb, upsertItems, type NewItem } from "./db";
import { describeError } from "./errors";
import { limited, within } from "./limit";
import { embeddable } from "./motorsport";
import { youtubeWatchUrl } from "./youtube";

type Region = "bollywood" | "tollywood" | "hollywood";

/**
 * Channels that publish whole films, by the people who hold the rights: Shemaroo, Goldmines,
 * Rajshri and Ultra for Hindi, Aditya/Volga/SriBalaji for Telugu, and two that license English
 * films. They publish far more trailers, songs and clips than films, so the title filter below
 * keeps the features and drops the rest.
 */
const CHANNELS: [name: string, id: string, region: Region][] = [
  ["Shemaroo Movies", "UCBOmfqgTZi7yDp4-3Lr_3lA", "bollywood"],
  ["Goldmines", "UCyoXW-Dse7fURq30EWl_CUA", "bollywood"],
  ["Rajshri", "UCEKWXRsfUHkan-D_ljU8Asw", "bollywood"],
  ["Ultra Movie Parlour", "UCYauDsl-rswjQGpA0_-Z9Pw", "bollywood"],
  ["Aditya Movies", "UCX_uPA_dGf7wXjuMEaSKLJA", "tollywood"],
  ["Volga Video", "UCIeNlITYK46VkR7yIuTL8GQ", "tollywood"],
  ["SriBalajiMovies", "UCoy3dQzEdq1y2zMnT4pdj3Q", "tollywood"],
  ["FREE MOVIES", "UCX1nchEcBshItKBeJvH-YMw", "hollywood"],
  ["GhostHouse Movies", "UCiwLflDmJBhCp2LkO8fQcUQ", "hollywood"],
];

const NOT_FILM =
  /\b(trailer|teaser|promo|song|lyrical|video song|shorts?|behind the scenes|interview|making of|first look|reaction|scenes?|teaser)\b/i;
/** "Full Movie", or a year in the title: how these channels name a feature. */
const LOOKS_LIKE_FILM = /full (movie|film)|complete movie|\b(19|20)\d{2}\b/i;

interface Film {
  id: string;
  title: string;
  published: string;
}

const decode = (value: string) =>
  value
    .replace(/<!\[CDATA\[|\]\]>/g, "")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .trim();

async function feed(channelId: string): Promise<Film[]> {
  const response = await limited(() =>
    fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`, {
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    }),
  );
  if (!response.ok) throw new Error(`${response.status}`);
  return [...(await response.text()).matchAll(/<entry>([\s\S]*?)<\/entry>/g)].flatMap(([, entry]) => {
    const id = entry.match(/<yt:videoId>([\w-]{11})</)?.[1];
    const title = decode(entry.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "");
    const published = entry.match(/<published>([^<]+)</)?.[1] ?? "";
    if (!id || !title) return [];
    if (NOT_FILM.test(title) || !LOOKS_LIKE_FILM.test(title)) return [];
    return [{ id, title, published }];
  });
}

export async function ingestMovies(log: (message: string) => void): Promise<number> {
  log("Fetching the film channels");
  const found = await Promise.all(
    CHANNELS.map(async ([name, id, region]) => {
      const started = Date.now();
      try {
        const films = await within(feed(id), 60_000, [] as Film[]);
        const playable = await Promise.all(films.map((film) => embeddable(film.id)));
        const items = films.filter((_, i) => playable[i]);
        log(`${name}: ${items.length} of ${films.length} in ${Math.round((Date.now() - started) / 1000)}s`);
        return { region, name, items };
      } catch (error) {
        log(`${name}: ${describeError(error)}`);
        return { region, name, items: [] as Film[] };
      }
    }),
  );

  const all = found.flatMap(({ region, name, items }) => items.map((film) => ({ ...film, region, name })));
  // Newest first, then the newest of each channel in turn, so one prolific channel can't fill the top.
  all.sort((a, b) => b.published.localeCompare(a.published));

  const items: NewItem[] = all.map((film, rank) => ({
    id: `movie:${film.id}`,
    category: "movies",
    tag: film.region,
    source: "movies",
    title: film.title,
    channel: film.name,
    type: "youtube",
    url: youtubeWatchUrl(film.id),
    youtubeId: film.id,
    publishedAt: film.published || undefined,
    sortOrder: -150_000 + rank,
  }));

  const db = getDb();
  db.transaction(() => {
    if (items.length) upsertItems(db, items);
  })();
  return items.length;
}
