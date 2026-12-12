import { QUICK_BREAK_SECONDS, isCategory } from "./catalog";
import { getDb, upsertItems, type NewItem } from "./db";
import type { Item, ItemFilters, ItemPage, Playlist } from "./types";

type Row = Record<string, string | number | null>;

function toItem(row: Row): Item {
  const item: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    if (value !== null && key !== "sortOrder") item[key] = value;
  }
  return {
    ...(item as unknown as Item),
    tags: row.tags ? JSON.parse(String(row.tags)) : [],
    isLive: !!row.isLive,
    favorite: !!row.favorite,
    useProxy: !!row.useProxy,
    sandbox: !!row.sandbox,
  };
}

export function parseFilters(params: URLSearchParams): ItemFilters {
  const category = params.get("category");
  return {
    category: isCategory(category) ? category : undefined,
    tag: params.get("tag") || undefined,
    channel: params.get("channel") || undefined,
    q: params.get("q")?.trim().slice(0, 100) || undefined,
    quick: params.get("quick") === "1",
    favorites: params.get("favorites") === "1",
    // Not a section of its own: the TV app's "Live TV" gathers these from all of them.
    live: category === "live",
  };
}

function where({ category, tag, channel, q, quick, favorites, live }: ItemFilters) {
  const clauses: string[] = [];
  const values: (string | number)[] = [];
  const add = (clause: string, ...params: (string | number)[]) => {
    clauses.push(clause);
    values.push(...params);
  };
  if (category) add("category = ?", category);
  if (tag) add("tag = ?", tag);
  if (channel) add("channel = ?", channel);
  if (favorites) add("favorite = 1");
  if (live) add("isLive = 1");
  // Unknown length counts as short: most HackerTube videos have none.
  if (quick) add("(isLive = 1 OR durationSeconds IS NULL OR durationSeconds < ?)", QUICK_BREAK_SECONDS);
  const words = q?.split(/\s+/).filter(Boolean) ?? [];
  // The trigram index needs three characters; shorter words fall back to LIKE.
  const long = words.filter((w) => w.length >= 3);
  if (long.length) {
    add(
      "rowid IN (SELECT rowid FROM items_fts WHERE items_fts MATCH ?)",
      long.map((w) => `"${w.replaceAll('"', '""')}"`).join(" AND "),
    );
  }
  for (const word of words.filter((w) => w.length < 3)) {
    const like = `%${word.replace(/[\\%_]/g, "\\$&")}%`;
    add("(title LIKE ? ESCAPE '\\' OR channel LIKE ? ESCAPE '\\')", like, like);
  }
  return { sql: clauses.length ? `WHERE ${clauses.join(" AND ")}` : "", values };
}

export function listItems(filters: ItemFilters, offset = 0, limit = 100, newestFirst = false): ItemPage {
  const db = getDb();
  const { sql, values } = where(filters);
  const total = db.prepare(`SELECT COUNT(*) FROM items ${sql}`).pluck().get(...values) as number;
  // A television wants the latest upload at the top; the web library keeps its curated order.
  const order = newestFirst ? "publishedAt DESC NULLS LAST, " : "";
  const rows = db
    .prepare(`SELECT * FROM items ${sql} ORDER BY ${order}sortOrder, id LIMIT ? OFFSET ?`)
    .all(...values, limit, offset) as Row[];
  return { items: rows.map(toItem), total };
}

/** The followed YouTube channels and playlists in a view. */
export function listChannels({ category, tag }: ItemFilters): string[] {
  const { sql, values } = where({ category, tag });
  return getDb()
    .prepare(`SELECT DISTINCT channel FROM items ${sql ? `${sql} AND` : "WHERE"} source IN ('picks', 'motorsport', 'movies') ORDER BY channel COLLATE NOCASE`)
    .pluck()
    .all(...values) as string[];
}

export function getItem(id: string): Item | undefined {
  const row = getDb().prepare("SELECT * FROM items WHERE id = ?").get(id) as Row | undefined;
  return row && toItem(row);
}

export function addItems(items: NewItem[], playlistName?: string): string | undefined {
  const db = getDb();
  const playlistId = playlistName ? crypto.randomUUID() : undefined;
  db.transaction(() => {
    if (playlistId) {
      db.prepare("INSERT INTO playlists VALUES (?, ?, ?)").run(playlistId, playlistName, new Date().toISOString());
    }
    upsertItems(db, items.map((item) => ({ ...item, playlistId })));
  })();
  return playlistId;
}

/** Newest user additions sort first, and keep their order within one import. */
export const userSortOrder = (index = 0) => -Math.floor(Date.now() / 1000) + index / 100_000;

export function updateItem(id: string, changes: Record<string, unknown>): Item | undefined {
  const db = getDb();
  for (const key of ["favorite", "useProxy", "sandbox"] as const) {
    if (typeof changes[key] === "boolean") {
      db.prepare(`UPDATE items SET ${key} = ? WHERE id = ?`).run(changes[key] ? 1 : 0, id);
    }
  }
  // Durations the player discovers fill gaps (HackerTube's export has none); they never overwrite.
  const duration = Number(changes.durationSeconds);
  if (Number.isFinite(duration) && duration > 0) {
    db.prepare("UPDATE items SET durationSeconds = ? WHERE id = ? AND durationSeconds IS NULL AND isLive = 0").run(
      Math.round(duration),
      id,
    );
  }
  return getItem(id);
}

export function deleteItem(id: string) {
  getDb().prepare("DELETE FROM items WHERE id = ?").run(id);
}

export function listPlaylists(): Playlist[] {
  return getDb()
    .prepare(
      `SELECT p.id, p.name, COUNT(i.id) AS count FROM playlists p LEFT JOIN items i ON i.playlistId = p.id
       GROUP BY p.id ORDER BY p.importedAt DESC`,
    )
    .all() as Playlist[];
}

export function deletePlaylist(id: string) {
  const db = getDb();
  db.transaction(() => {
    db.prepare("DELETE FROM items WHERE playlistId = ?").run(id);
    db.prepare("DELETE FROM playlists WHERE id = ?").run(id);
  })();
}
