import { getDb, upsertItems, type NewItem } from "./db";
import { describeError } from "./errors";
import { pool } from "./limit";
import { parseM3U, type M3UEntry } from "./m3u";
import type { CategoryId } from "./types";

/**
 * Live channels from https://github.com/iptv-org/iptv.
 * Only the channels listed here are taken: free-to-air and free ad-supported ones. iptv-org also
 * indexes pay-TV restreams, which are deliberately left out. Stream URLs change often, so they are
 * looked up and tested on every run, and channels that don't answer are dropped.
 */
const INDEX = "https://iptv-org.github.io/iptv/index.m3u";
const BLOCKLIST = "https://iptv-org.github.io/api/blocklist.json";

type Channel = [tvgId: string, category: CategoryId, tag: string];

const CHANNELS: Channel[] = [
  ["DDSports.in@SD", "sports", "tv"],
  ["TennisChannel.us@SD", "sports", "tv"],
  ["PGATour.us@SD", "sports", "tv"],
  ["Unbeaten.us@SD", "sports", "tv"],
  ["WorldofFreesports.de@SD", "sports", "tv"],
  ["talkSPORT.uk@SD", "sports", "tv"],
  ["NBCSportsNOW.us@SD", "sports", "tv"],

  ["RallyTV.us@SD", "motorsport", "rally"],
  ["RacerNetwork.us@SD", "motorsport", "tv"],
  ["RacerSelect.us@SD", "motorsport", "tv"],
  ["RACERInternational.pl@FAST", "motorsport", "tv"],
  ["SPEEDVISION.us@SD", "motorsport", "tv"],
  ["Motorvision.de@SD", "motorsport", "tv"],
  ["MotorvisionPlus.de@SD", "motorsport", "tv"],
  ["F1Channel.ie@US", "motorsport", "tv"],
  ["EuropeanRacingChannel.uk@SD", "motorsport", "tv"],
  ["PlutoTVCars.us@SD", "motorsport", "tv"],
  ["PlutoTVTurbo.us@BR", "motorsport", "tv"],
  ["PlutoTVMotor.se@SE", "motorsport", "tv"],
  ["PlutoTVMotor.de@ES", "motorsport", "tv"],
  ["Automotolachaine.fr@SD", "motorsport", "tv"],

  ["PlutoTVRetroToons.de@GB", "cartoons", "classic"],
  ["MeTVToons.us@SD", "cartoons", "classic"],
  ["PlutoTVRetroKid.us@CA", "cartoons", "classic"],
  ["GarfieldandFriends.us@US", "cartoons", "classic"],
  ["LostCartoonTreasures.us@SD", "cartoons", "classic"],
  ["ToonTime.us@SD", "cartoons", "classic"],
  ["SmurfTV.us@SD", "cartoons", "classic"],
  ["90sKids.us@SD", "cartoons", "action"],
  ["90sKidsTV2.us@SD", "cartoons", "action"],
  ["TotallyTurtles.us@US", "cartoons", "action"],
  ["SonicTV.us@SD", "cartoons", "action"],
  ["YuGiOh.us@SD", "cartoons", "action"],
  ["KartoonChannel.us@SD", "cartoons", "action"],
  ["ToonGoggles.us@SD", "cartoons", "action"],
  ["RetroCrush.us@SD", "cartoons", "anime"],
  ["PlutoTVAnime.us@US", "cartoons", "anime"],
  ["AnimexHIDIVE.us@SD", "cartoons", "anime"],

  ["TopGear.uk@SD", "comedy", "comedy"],
  ["ClassicTVComedy.us@SD", "comedy", "comedy"],
  ["MysteryScienceTheater3000.us@SD", "comedy", "comedy"],
  ["NBCComedyVault.us@SD", "comedy", "comedy"],
  ["PlutoTVClassicTV.de@GB", "comedy", "comedy"],

  ["FIFAPlus.uk@English", "sports", "football"],
  ["BellatorMMA.us@SD", "sports", "combat"],
  ["GloryKickboxing.us@Poland", "sports", "combat"],
  ["FightNetwork.ca@SD", "sports", "combat"],
  ["RedBullTV.at@EUMENA", "sports", "outdoor"],
  ["FUELTV.pt@EMEA", "sports", "outdoor"],
  ["OutsideTV.us@SD", "sports", "outdoor"],

  ["AlJazeera.qa@English", "news", "world"],
  ["DW.de@English", "news", "world"],
  ["France24.fr@English", "news", "world"],
  ["EuronewsEnglish.fr@SD", "news", "world"],
  ["NHKWorldJapan.jp@SD", "news", "world"],
  ["AfricanewsEnglish.fr@SD", "news", "world"],

  ["SpaceLivepoweredbysen.uk@SD", "ambient", "space"],
  ["WildEarth.za@SD", "ambient", "nature"],
  ["DroneTV.us@SD", "ambient", "nature"],
  ["ScreenDreams.us@SD", "ambient", "nature"],
];

/** On top of the hand-picked list: iptv-org's own category lists, capped per section. */
const CATEGORY_FEEDS: [category: CategoryId, tag: string, url: string, limit: number][] = [
  // Sports first: it is the thinnest section and the one people open most.
  ["sports", "tv", "https://iptv-org.github.io/iptv/categories/sports.m3u", 140],
  ["movies", "movie", "https://iptv-org.github.io/iptv/categories/movies.m3u", 140],
  ["cartoons", "kids", "https://iptv-org.github.io/iptv/categories/kids.m3u", 80],
];

// Probing is cheap per channel but there are hundreds of them.
const probeLimit = pool(8);

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
const ORIGIN = "http://127.0.0.1:3456";

async function get(url: string, entry: M3UEntry, range?: string) {
  const headers: Record<string, string> = { "User-Agent": entry.userAgent || UA, Origin: ORIGIN };
  if (entry.referer) headers.Referer = entry.referer;
  if (range) headers.Range = range;
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(12_000), cache: "no-store" });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`${response.status}`);
  }
  return response;
}

const allowsBrowser = (response: Response) => {
  // The browser also checks every redirect hop, which we can't see from here.
  if (response.redirected) return false;
  const allowed = response.headers.get("access-control-allow-origin");
  return allowed === "*" || allowed === ORIGIN;
};

const firstUri = (playlist: string) =>
  playlist.split(/\r?\n/).map((l) => l.trim()).find((l) => l && !l.startsWith("#"));

/**
 * Follows master → variant → first segment, because a playlist often loads while its video is gone.
 * Returns whether the browser needs the proxy, or null if the stream is dead.
 */
async function probe(entry: M3UEntry): Promise<{ useProxy: boolean } | null> {
  try {
    let response = await get(entry.url, entry);
    let cors = allowsBrowser(response);
    let text = await response.text();
    if (!text.includes("#EXTM3U")) return null;
    if (text.includes("#EXT-X-STREAM-INF")) {
      const variant = firstUri(text);
      if (!variant) return null;
      response = await get(new URL(variant, response.url).href, entry);
      cors &&= allowsBrowser(response);
      text = await response.text();
    }
    const segment = firstUri(text);
    if (!segment) return null;
    const media = await get(new URL(segment, response.url).href, entry, "bytes=0-1023");
    cors &&= allowsBrowser(media);
    await media.body?.cancel();
    // A browser can't set Referer or User-Agent itself.
    return { useProxy: !cors || !!entry.referer || !!entry.userAgent };
  } catch {
    return null;
  }
}

async function text(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(60_000), cache: "no-store" });
  if (!response.ok) throw new Error(`${url} answered ${response.status}.`);
  return response.text();
}

export async function ingestIptv(log: (message: string) => void): Promise<number> {
  log("Downloading the iptv-org index");
  const index = await text(INDEX);
  const blocked = new Set(
    await text(BLOCKLIST)
      .then((body) => (JSON.parse(body) as { channel: string }[]).map((b) => b.channel))
      .catch(() => []),
  );

  const found = new Map<string, M3UEntry[]>();
  for (const entry of parseM3U(index)) {
    if (!entry.tvgId || /geo-blocked/i.test(entry.title)) continue;
    const known = found.get(entry.tvgId) ?? [];
    if (!known.some((k) => k.url === entry.url)) found.set(entry.tvgId, [...known, entry]);
  }

  log(`Testing ${CHANNELS.length} channels`);
  const results = await Promise.all(
    CHANNELS.map(async ([tvgId, category, tag], rank): Promise<NewItem | null> => {
      if (blocked.has(tvgId.split("@")[0])) return null;
      for (const entry of found.get(tvgId) ?? []) {
        // One retry: free channels often time out once and then answer.
        const ok = (await probeLimit(() => probe(entry))) ?? (await probeLimit(() => probe(entry)));
        if (!ok) continue;
        return {
          id: `iptv:${tvgId}`,
          category,
          tag,
          source: "iptv",
          title: entry.title.replace(/\s*(\(\d+[pi]\)|\[[^\]]*\])/g, "").trim(),
          channel: "Live TV · iptv-org",
          type: "hls",
          url: entry.url,
          logo: entry.logo,
          isLive: true,
          useProxy: ok.useProxy,
          referer: entry.referer,
          userAgent: entry.userAgent,
          // Ahead of the built-in clips, so live channels are what each view opens with.
          sortOrder: -200_000 + rank,
        };
      }
      return null;
    }),
  );

  const curated = results.filter((item) => item !== null);

  // Then the category lists, probed the same way: one try each, since they are a bonus.
  log(`Testing the category lists`);
  const curatedIds = new Set(CHANNELS.map(([id]) => id));
  const extras = (
    await Promise.all(
      CATEGORY_FEEDS.map(async ([category, tag, url, limit], group) => {
        let entries: M3UEntry[];
        try {
          entries = parseM3U(await text(url));
        } catch (error) {
          log(`${category} list: ${describeError(error)}`);
          return [];
        }
        const seen = new Set<string>();
        const candidates = entries
          .filter((entry) => {
            if (!entry.tvgId || /geo-blocked/i.test(entry.title)) return false;
            if (curatedIds.has(entry.tvgId) || seen.has(entry.tvgId)) return false;
            if (blocked.has(entry.tvgId.split("@")[0])) return false;
            seen.add(entry.tvgId);
            return true;
          })
          .slice(0, limit);

        const tested = await Promise.all(
          candidates.map(async (entry, i): Promise<NewItem | null> => {
            const ok = await probeLimit(() => probe(entry));
            if (!ok) return null;
            return {
              id: `iptv:${entry.tvgId}`,
              category,
              tag,
              source: "iptv",
              title: entry.title.replace(/\s*(\(\d+[pi]\)|\[[^\]]*\])/g, "").trim(),
              channel: "Live TV · iptv-org",
              type: "hls",
              url: entry.url,
              logo: entry.logo,
              isLive: true,
              useProxy: ok.useProxy,
              referer: entry.referer,
              userAgent: entry.userAgent,
              sortOrder: -190_000 + group * 1_000 + i,
            };
          }),
        );
        const ok = tested.filter((item): item is NewItem => item !== null);
        log(`${category}: ${ok.length} of ${candidates.length} answered`);
        return ok;
      }),
    )
  ).flat();

  const alive = [...curated, ...extras];
  // If nothing answers, the problem is this connection: keep what was there.
  if (!alive.length) throw new Error("No channel answered. Check your connection.");

  const db = getDb();
  db.transaction(() => {
    upsertItems(db, alive);
    // Stream details can change between runs, and upsert keeps the old ones.
    const refresh = db.prepare("UPDATE items SET useProxy = ?, referer = ?, userAgent = ?, logo = ? WHERE id = ?");
    for (const item of alive) {
      refresh.run(item.useProxy ? 1 : 0, item.referer ?? null, item.userAgent ?? null, item.logo ?? null, item.id);
    }
    const keep = alive.map((item) => item.id);
    db.prepare(
      `DELETE FROM items WHERE source = 'iptv' AND favorite = 0 AND id NOT IN (${keep.map(() => "?").join(",")})`,
    ).run(...keep);
  })();
  return alive.length;
}
