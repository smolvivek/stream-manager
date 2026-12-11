import type { DB } from "./db";
import { sectionForChannel } from "./tech-sections";

/** Old (category, tag) → new, from when the sidebar was "Live Now" and "Retro TV". */
const MOVES: [from: [string, string], to: [string, string]][] = [
  [["live", "motorsport"], ["motorsport", "tv"]],
  [["live", "premier-league"], ["sports", "football"]],
  [["live", "laliga"], ["sports", "football"]],
  [["live", "bundesliga"], ["sports", "football"]],
  [["live", "football"], ["sports", "football"]],
  [["live", "combat-news"], ["news", "world"]],
  [["retro", "90s-action"], ["cartoons", "action"]],
  [["retro", "hanna-barbera"], ["cartoons", "classic"]],
  [["retro", "toonami"], ["cartoons", "classic"]],
  [["retro", "comedy"], ["comedy", "comedy"]],
  [["ambient", "lofi"], ["ambient", "nature"]],
];

/** Built-in clips whose place the general rules above would get wrong. */
const SEED_MOVES: [youtubeId: string, category: string, tag: string][] = [
  ["i5EnUkFLaWs", "motorsport", "single-seater"],
  ["_rbk-REmCbg", "motorsport", "bikes"],
  ["ZPOh8z-Nflc", "motorsport", "endurance"],
  ["cDP604urgHg", "sports", "combat"],
];

/** Single videos that used to be built in. Their channels are followed instead (lib/picks.ts). */
const REPLACED_BY_CHANNELS = [
  "i5EnUkFLaWs",
  "_rbk-REmCbg",
  "ZPOh8z-Nflc",
  "NQlZ2ADavLQ",
  "h6LjG_q1tgY",
  "XkcX_NBqIy8",
  "cDP604urgHg",
  "eRsGyueVLvQ",
  "WhWc3b3KhnY",
  "kNw8V_Fkw28",
  "aqz-KE-bpKQ",
  "UXqq0ZvbOnk",
  "0fKBhvDjuy0",
  "vvKbMueRzrI",
  "VYJtb2YXae8",
  "MBRqu0YOH14",
  "00OMO5_Culw",
  "A0_AfLeib5I",
  "FBudxorCBCY",
  "h0vrvXBLoCU",
  "XsVJ8PCV-0M",
];

const VERSION = "6";

/**
 * The two tech catalogs used to be a section each; now their videos are filed by topic.
 * TristanTube can be sorted from the channel name. HackerTube's subjects aren't stored, so its
 * videos wait in History & Ideas until the catalog is downloaded again.
 */
function sortByTopic(db: DB) {
  const old = "(category IN ('hackertube', 'tristantube') OR tag IN ('hackertube', 'tristantube'))";
  const rows = db.prepare(`SELECT id, source, channel FROM items WHERE ${old}`).all() as {
    id: string;
    source: string;
    channel: string | null;
  }[];
  const file = db.prepare("UPDATE items SET category = ?, tag = ? WHERE id = ?");
  for (const row of rows) {
    const section = row.source === "tristantube" ? sectionForChannel(row.channel ?? "") : "ideas";
    file.run(section, section, row.id);
  }
  if (rows.some((r) => r.source === "hackertube")) {
    db.prepare("INSERT OR REPLACE INTO meta VALUES ('resort:hackertube', '1')").run();
  }
}

/**
 * Columns added after the first release. `CREATE TABLE IF NOT EXISTS` leaves an existing file
 * alone, so an older library has to be altered in place.
 */
function addMissingColumns(db: DB) {
  const columns = (db.prepare("PRAGMA table_info(items)").all() as { name: string }[]).map((c) => c.name);
  if (!columns.includes("publishedAt")) db.exec("ALTER TABLE items ADD COLUMN publishedAt TEXT");
  db.exec("CREATE INDEX IF NOT EXISTS items_published ON items(category, publishedAt DESC)");
}

/** One-time move of an existing library to the genre layout. Favorites and added streams are kept. */
export function migrate(db: DB) {
  db.transaction(() => {
    const current = db.prepare("SELECT value FROM meta WHERE key = 'schema'").pluck().get();
    if (current === VERSION) return;
    addMissingColumns(db);
    // The two lo-fi / jazz radio videos were removed on request.
    db.prepare("DELETE FROM items WHERE source = 'seed' AND youtubeId IN ('rFZHOHl-L8A', 'A8jDx9TLMQc')").run();
    const seed = db.prepare("UPDATE items SET category = ?, tag = ? WHERE source = 'seed' AND youtubeId = ?");
    for (const [youtubeId, category, tag] of SEED_MOVES) seed.run(category, tag, youtubeId);
    const move = db.prepare("UPDATE items SET category = ?, tag = ? WHERE category = ? AND tag = ?");
    for (const [from, to] of MOVES) move.run(...to, ...from);
    const drop = db.prepare("DELETE FROM items WHERE source = 'seed' AND favorite = 0 AND youtubeId = ?");
    for (const youtubeId of REPLACED_BY_CHANNELS) drop.run(youtubeId);
    sortByTopic(db);
    db.prepare("INSERT OR REPLACE INTO meta VALUES ('schema', ?)").run(VERSION);
  }).immediate();
}
