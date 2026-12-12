import { getDb, upsertItems, type NewItem } from "./db";
import { describeError } from "./errors";
import { limited, within } from "./limit";
import { youtubeWatchUrl } from "./youtube";

/**
 * The series' own YouTube channels, for the events no TV channel in iptv-org carries.
 * `embeds: false` marks a series that blocks playback outside YouTube (oEmbed doesn't reveal this).
 */
const CHANNELS: { name: string; id: string; tag: string; embeds?: false }[] = [
  { name: "Formula 1", id: "UCB_qr75-ydFVKSF9Dmo6izg", tag: "single-seater", embeds: false },
  { name: "Formula E", id: "UC-DuRqsBQOEk_5o1q4Ze-Fg", tag: "single-seater" },
  { name: "IndyCar", id: "UCy1F61QvUUQXAXi2Voa_fUw", tag: "single-seater" },
  { name: "Super Formula", id: "UCBRZGokm2-SNYfvFWy3hfYg", tag: "single-seater" },
  { name: "MotoGP", id: "UC8pYaQzbBBXg9GIOHRvTmDQ", tag: "bikes" },
  { name: "WorldSBK", id: "UCeQf8mZkzUswAL42uQs84iA", tag: "bikes" },
  { name: "Isle of Man TT", id: "UCMuZWi5NewtOTyJp4F2xl9Q", tag: "bikes" },
  { name: "British Superbikes", id: "UCt_yQ2pbZ4Rk5vU7yLmiNcw", tag: "bikes" },
  { name: "MotoAmerica", id: "UCN2Pl_bflnLpy_cdv8lV1gQ", tag: "bikes" },
  { name: "Supercross", id: "UCkaNo2FUEWips2z4BkOHl6Q", tag: "offroad" },
  { name: "MXGP", id: "UCOlCqreTEPtLeuNu3hJhEBQ", tag: "offroad" },
  { name: "Pro Motocross", id: "UCKtQ4DDoVusEa1i_Q8OEyew", tag: "offroad" },
  { name: "SuperMotocross", id: "UCcAjWBbd4aO4AhoovRKNbag", tag: "offroad" },
  { name: "EnduroGP", id: "UC-mggKi3So6MQota41v3Ngw", tag: "offroad" },
  { name: "WRC", id: "UC5G6kTnHXDz0WIBC2VGBOqg", tag: "rally" },
  { name: "Dakar", id: "UCJVKwvv58Xo3Rt4rF3NiL9w", tag: "rally", embeds: false },
  { name: "WEC", id: "UCwU7U7PiarcJKLjDJTnANjw", tag: "endurance" },
  { name: "Suzuka 8H & FIM EWC", id: "UC-9Xt9VR4Y7mPl6lGp-gojA", tag: "endurance" },
  { name: "IMSA", id: "UC58em84jwiyM20qR-iqBDZw", tag: "endurance" },
  { name: "GT World", id: "UC-yHapH6mW1ceZ_5PDUf1_g", tag: "endurance" },
  { name: "DTM", id: "UCwKq447rYMVI5dAQWMmFnfg", tag: "endurance" },
  { name: "BTCC", id: "UCPfVLE1ksDAP9A0Pmo7haHg", tag: "endurance" },
  { name: "Supercars", id: "UCcCBrelNGfpchXKLFt8gtKg", tag: "endurance" },
  { name: "NASCAR", id: "UCuN9hYw2RpoAW8rZ3VK3isA", tag: "stock-drag" },
  { name: "NHRA", id: "UCJcErqlzaBzFmAh2uIxeqxQ", tag: "stock-drag" },
  { name: "Formula Drift", id: "UCLqU1MEK55LYkV3M8W8DbhQ", tag: "stock-drag" },
];

type Channel = (typeof CHANNELS)[number];

interface Video {
  id: string;
  title: string;
  published: string;
  series: Channel;
}

const decode = (value: string) =>
  value
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

/** The channel's newest uploads, without Shorts. */
async function latest(series: Channel): Promise<Video[]> {
  const response = await limited(() =>
    fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${series.id}`, {
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    }),
  );
  if (!response.ok) throw new Error(`${response.status}`);
  const videos: Video[] = [];
  for (const [, entry] of (await response.text()).matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const id = entry.match(/<yt:videoId>([\w-]{11})</)?.[1];
    const title = decode(entry.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "").trim();
    const published = entry.match(/<published>([^<]+)</)?.[1] ?? "";
    if (!id || !title || entry.includes("youtube.com/shorts/") || /#shorts/i.test(title)) continue;
    videos.push({ id, title, published, series });
  }
  return videos;
}

/** oEmbed refuses videos that can't be played outside YouTube. A network error is not a refusal. */
export async function embeddable(id: string): Promise<boolean> {
  try {
    const url = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(youtubeWatchUrl(id))}`;
    return await limited(async () => {
      const response = await fetch(url, { signal: AbortSignal.timeout(10_000), cache: "no-store" });
      await response.body?.cancel();
      return ![401, 403, 404].includes(response.status);
    });
  } catch {
    return true;
  }
}

export async function ingestMotorsport(log: (message: string) => void): Promise<number> {
  log("Fetching the official motorsport channels");
  const feeds = await Promise.all(
    CHANNELS.map(async (channel) => {
      const started = Date.now();
      try {
        const videos = await within(latest(channel), 90_000, [] as Video[]);
        log(`${channel.name}: ${videos.length} in ${Math.round((Date.now() - started) / 1000)}s`);
        return videos;
      } catch (error) {
        log(`${channel.name}: ${describeError(error)}`);
        return [] as Video[];
      }
    }),
  );
  const playable = await Promise.all(
    feeds.map(async (videos) => {
      const ok = await Promise.all(videos.map((v) => embeddable(v.id)));
      return videos.filter((_, i) => ok[i]);
    }),
  );

  // Take turns between series, so the top of the list shows the newest from each.
  const turns: Video[] = [];
  for (let round = 0; playable.some((videos) => videos[round]); round++) {
    for (const videos of playable) if (videos[round]) turns.push(videos[round]);
  }
  // Anything that can only be watched on YouTube goes last.
  turns.sort((a, b) => Number(a.series.embeds === false) - Number(b.series.embeds === false));

  const items: NewItem[] = [];
  for (const v of turns) {
    items.push({
      id: `motorsport:${v.id}`,
      category: "motorsport",
      tag: v.series.tag,
      source: "motorsport",
      title: v.title,
      channel: v.series.name,
      type: "youtube",
      url: youtubeWatchUrl(v.id),
      youtubeId: v.id,
      publishedAt: v.published || undefined,
      // After the live channels, before the built-in clips.
      sortOrder: -150_000 + items.length,
    });
  }
  if (!items.length) throw new Error("No videos came back. Check your connection.");

  const db = getDb();
  db.transaction(() => {
    upsertItems(db, items);
    // Drop series whose feed answered but no longer lists a video; keep everything from feeds that failed.
    const answered = CHANNELS.filter((_, i) => feeds[i].length).map((c) => c.name);
    const marks = (values: unknown[]) => values.map(() => "?").join(",");
    db.prepare(
      `DELETE FROM items WHERE source = 'motorsport' AND favorite = 0
       AND channel IN (${marks(answered)}) AND id NOT IN (${marks(items)})`,
    ).run(...answered, ...items.map((i) => i.id));
  })();
  return items.length;
}
