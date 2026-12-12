import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { migrate } from "./migrate";
import { SEEDS } from "./seed";
import type { CategoryId, StreamType } from "./types";

export type DB = Database.Database;

const dataDir = () => process.env.UHF_DATA_DIR || path.join(process.cwd(), "data");

const SCHEMA = `
CREATE TABLE IF NOT EXISTS items (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  tag TEXT NOT NULL,
  source TEXT NOT NULL,
  title TEXT NOT NULL,
  channel TEXT,
  type TEXT NOT NULL,
  url TEXT NOT NULL,
  youtubeId TEXT,
  durationSeconds INTEGER,
  publishedAt TEXT,
  isLive INTEGER NOT NULL DEFAULT 0,
  tier TEXT,
  tags TEXT,
  logo TEXT,
  favorite INTEGER NOT NULL DEFAULT 0,
  useProxy INTEGER NOT NULL DEFAULT 0,
  referer TEXT,
  userAgent TEXT,
  sandbox INTEGER NOT NULL DEFAULT 1,
  playlistId TEXT,
  sortOrder INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS items_category ON items(category, sortOrder, id);
CREATE INDEX IF NOT EXISTS items_category_tag ON items(category, tag, sortOrder, id);
CREATE INDEX IF NOT EXISTS items_source ON items(source);
CREATE INDEX IF NOT EXISTS items_title ON items(title COLLATE NOCASE);
CREATE INDEX IF NOT EXISTS items_duration ON items(durationSeconds);
CREATE INDEX IF NOT EXISTS items_playlist ON items(playlistId);
CREATE INDEX IF NOT EXISTS items_youtube ON items(youtubeId);

CREATE TABLE IF NOT EXISTS playlists (id TEXT PRIMARY KEY, name TEXT NOT NULL, importedAt TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);

-- Trigram full-text index: substring search without scanning every row.
CREATE VIRTUAL TABLE IF NOT EXISTS items_fts USING fts5(title, channel, content='items', content_rowid='rowid', tokenize='trigram');
CREATE TRIGGER IF NOT EXISTS items_ai AFTER INSERT ON items BEGIN
  INSERT INTO items_fts(rowid, title, channel) VALUES (new.rowid, new.title, new.channel);
END;
CREATE TRIGGER IF NOT EXISTS items_ad AFTER DELETE ON items BEGIN
  INSERT INTO items_fts(items_fts, rowid, title, channel) VALUES ('delete', old.rowid, old.title, old.channel);
END;
CREATE TRIGGER IF NOT EXISTS items_au AFTER UPDATE OF title, channel ON items BEGIN
  INSERT INTO items_fts(items_fts, rowid, title, channel) VALUES ('delete', old.rowid, old.title, old.channel);
  INSERT INTO items_fts(rowid, title, channel) VALUES (new.rowid, new.title, new.channel);
END;
`;

export interface NewItem {
  id: string;
  category: CategoryId;
  tag: string;
  source: string;
  title: string;
  channel?: string;
  type: StreamType;
  url: string;
  youtubeId?: string;
  durationSeconds?: number;
  /** When the video was published, for "newest first" ordering. */
  publishedAt?: string;
  isLive?: boolean;
  tier?: string;
  tags?: string[];
  logo?: string;
  useProxy?: boolean;
  referer?: string;
  userAgent?: string;
  playlistId?: string;
  sortOrder: number;
}

/** Inserts new rows; on re-ingest refreshes catalog fields and keeps the user's favorites and settings. */
export function upsertItems(db: DB, items: NewItem[]) {
  const statement = db.prepare(`
    INSERT INTO items (id, category, tag, source, title, channel, type, url, youtubeId, durationSeconds,
      publishedAt, isLive, tier, tags, logo, useProxy, referer, userAgent, playlistId, sortOrder)
    VALUES (@id, @category, @tag, @source, @title, @channel, @type, @url, @youtubeId, @durationSeconds,
      @publishedAt, @isLive, @tier, @tags, @logo, @useProxy, @referer, @userAgent, @playlistId, @sortOrder)
    ON CONFLICT(id) DO UPDATE SET category = excluded.category, tag = excluded.tag, title = excluded.title, channel = excluded.channel, url = excluded.url,
      tier = excluded.tier, tags = excluded.tags, sortOrder = excluded.sortOrder,
      durationSeconds = COALESCE(excluded.durationSeconds, items.durationSeconds),
      publishedAt = COALESCE(excluded.publishedAt, items.publishedAt)
  `);
  db.transaction(() => {
    for (const item of items) {
      statement.run({
        ...item,
        channel: item.channel ?? null,
        youtubeId: item.youtubeId ?? null,
        durationSeconds: item.durationSeconds ?? null,
        publishedAt: item.publishedAt ?? null,
        isLive: item.isLive ? 1 : 0,
        tier: item.tier ?? null,
        tags: item.tags?.length ? JSON.stringify(item.tags) : null,
        logo: item.logo ?? null,
        useProxy: item.useProxy ? 1 : 0,
        referer: item.referer ?? null,
        userAgent: item.userAgent ?? null,
        playlistId: item.playlistId ?? null,
      });
    }
  })();
}

interface LegacyStream {
  id: string;
  title: string;
  category?: string;
  type: "hls" | "iframe";
  url: string;
  logo?: string;
  useProxy?: boolean;
  referer?: string;
  userAgent?: string;
}

/** Brings streams the user added to the old JSON library across. The JSON file is left untouched. */
function legacyItems(): NewItem[] {
  let streams: LegacyStream[] = [];
  try {
    streams = JSON.parse(fs.readFileSync(path.join(dataDir(), "streams.json"), "utf8")).streams ?? [];
  } catch {
    return [];
  }
  return streams
    .filter((s) => !s.id.startsWith("seed-"))
    .map((s, i) => {
      const old = s.category ?? "";
      const [category, tag]: [CategoryId, string] = /cartoon/i.test(old)
        ? ["cartoons", "classic"]
        : /movie/i.test(old)
          ? ["movies", "movie"]
          : ["news", "world"];
      const isFile = /\.(mp4|m4v|webm|ogv|mov)(\?|$)/i.test(s.url);
      return { ...s, category, tag, source: "user", type: s.type === "hls" && isFile ? "mp4" : s.type, sortOrder: -2_000_000_000 + i };
    });
}

function init(db: DB) {
  db.pragma("journal_mode = WAL");
  db.pragma("busy_timeout = 10000");
  db.exec(SCHEMA);
  migrate(db);
  // Seeds go in once, so anything the user deletes stays deleted.
  db.transaction(() => {
    if (db.prepare("SELECT 1 FROM meta WHERE key = 'seeded'").get()) return;
    upsertItems(db, SEEDS.map((seed, i) => ({ ...seed, source: "seed", sortOrder: -100_000 + i })));
    upsertItems(db, legacyItems());
    db.prepare("INSERT INTO meta VALUES ('seeded', ?)").run(new Date().toISOString());
  }).immediate();
}

const globalDb = globalThis as unknown as { streamDb?: DB };

/** Opened lazily, so `next build` never touches the database file. */
export function getDb(): DB {
  if (!globalDb.streamDb) {
    fs.mkdirSync(dataDir(), { recursive: true });
    const db = new Database(path.join(dataDir(), "library.db"));
    init(db);
    globalDb.streamDb = db;
  }
  return globalDb.streamDb;
}
