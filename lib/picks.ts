import { getDb, upsertItems, type NewItem } from "./db";
import { embeddable } from "./motorsport";
import type { CategoryId } from "./types";
import { youtubeWatchUrl } from "./youtube";

/** YouTube channels for style, watches and shoes, design, boxing, training, cartoons, short films and documentaries. */
const CHANNELS: [name: string, id: string, category: CategoryId, tag: string][] = [
  ["Tim Dessaint", "UCfJrdVVcWZMHLC--a4ovLLQ", "style", "how-to"],
  ["Parker York Smith", "UCDHnXzXMy11cWm95J-Lw-bQ", "style", "how-to"],
  ["Real Men Real Style", "UCmRfQHc3U4fV1-i8Ry1HmtA", "style", "how-to"],
  ["Gentleman's Gazette", "UCEgoThiTZG6wbTVA6B1Ksaw", "style", "tailoring"],
  ["Kirby Allison", "UCygkzPpueoIJQsLUnGEqFdA", "style", "tailoring"],
  ["MR PORTER", "UCpMEC_NiX1r503JISXQ-VKw", "style", "tailoring"],
  ["The Iron Snail", "UC-0kjvCj9Z_pL_yH648Uq7w", "style", "culture"],
  ["Bliss Foster", "UC1OR9yjgsvoFK3xxhCs-19Q", "style", "culture"],
  ["MB", "UCagAVZFPcLh9UMDidIUfXKQ", "style", "japan"],
  ["BEAMS", "UCOdF54gF8qwei7xc5jLzh_g", "style", "japan"],
  ["CLUTCHMAN TV", "UCmiNzD8kOI2isfQm1LIngxQ", "style", "japan"],
  ["UNITED ARROWS", "UCRmVvcbltg4bhDmmynl4U0A", "style", "japan"],
  ["Hodinkee", "UCZnVGL3UzxeC1LMrJGcI0Cg", "gear", "watches"],
  ["Teddy Baldassarre", "UCLGp7H4XuzA9TLJ0L4PUx8w", "gear", "watches"],
  ["Rose Anvil", "UCId9g4zlQ9BOn6fLKIt1Y0A", "gear", "footwear"],
  ["The B1M", "UC6n8I1UDTKP1IWjQMg6_TwA", "design", "architecture"],
  ["Stewart Hicks", "UCYAm24PkejQR2xMgJgn7xwg", "design", "architecture"],
  ["DamiLee", "UCJ_2hNMxOzNjviJBiLWHMqg", "design", "architecture"],
  ["Architectural Digest", "UC0k238zFx-Z8xFH0sxCrPJg", "design", "homes"],
  ["Never Too Small", "UC_zQ777U6YTyatP3P1wi3xw", "design", "homes"],
  ["Dezeen", "UCsWG9ANbrmgR0z-eFk_A3YQ", "design", "branding"],
  ["The Futur", "UC-b3c7kxa5vU-bnmaROgvog", "design", "branding"],
  ["Casa BRUTUS", "UCahuqH6lZMi_vRmMkCNZfMA", "design", "japan"],
  ["建築家二人暮らし", "UCjSoLXp68lx5nl0oxOKPn1w", "design", "japan"],
  ["ANTON IN JAPAN", "UChPCqRB0xwg_EX-0OWYGL7g", "design", "japan"],
  ["ProcessX", "UChZgikssAJkmiQOv_sO-ngQ", "design", "japan"],
  ["Top Rank Boxing", "UCbzRzJNHx7ZLlJML9BjZQVQ", "sports", "boxing"],
  ["Premier Boxing Champions", "UCWXYAGB9SadlL6p5Bb66wWw", "sports", "boxing"],
  ["Matchroom Boxing", "UC7LReVje9aPB4B6XAsXX8WQ", "sports", "boxing"],
  ["Queensberry Promotions", "UCP3MOjimNiqqkhBcuXzO0RA", "sports", "boxing"],
  ["DAZN Boxing", "UCurvRE5fGcdUgCYWgh-BDsg", "sports", "boxing"],
  ["Jeff Nippard", "UC68TLK0mAEzUyHx5x5k-S1Q", "training", "bodybuilding"],
  ["Chris Bumstead", "UC4514FwdRy5gI6CdC9GPb0w", "training", "bodybuilding"],
  ["Ronnie Coleman", "UCly3G2YO3O0Bu3IA8c6WiqQ", "training", "bodybuilding"],
  ["Jay Cutler", "UCb41hIvO1CE92dX1ZB1SFZw", "training", "bodybuilding"],
  ["Phil Heath", "UCAappHS4hPvOe7ko1g_VRIw", "training", "bodybuilding"],
  ["Dexter Jackson", "UCxgWtmo_SRIO8uBS9Vzn-yQ", "training", "bodybuilding"],
  ["Brandon Curry", "UC24zR2_yzch4cHY5cyRRtxA", "training", "bodybuilding"],
  ["Derek Lunsford", "UCjwOzMemaGoKI3L745Asd8Q", "training", "bodybuilding"],
  ["Samson Dauda", "UClUyQbX3Q9Q3En5aE3pkzRA", "training", "bodybuilding"],
  ["Hany Rambod", "UCILtJghd5UNT5fOF4zq8uJg", "training", "bodybuilding"],
  ["FitnessFAQs", "UC1CVzH-XVr3E-kTT6D8hhfg", "training", "calisthenics"],
  ["Hybrid Calisthenics", "UCeJFgNahi--FKs0oJyeRDEw", "training", "calisthenics"],
  ["Tom Merrick", "UCU0DZhN-8KFLYO6beSaYljg", "training", "mobility"],
  ["GMB Fitness", "UC_ruB7qtdk4KufASPRuWhZA", "training", "mobility"],
  ["Strength Side", "UC9BNGVGr_lvbn3d23ckuVOA", "training", "mobility"],
  ["Squat University", "UCyPYQTT20IgzVw92LDvtClw", "training", "mobility"],
  ["WB Kids", "UC9trsD1jCTXXtN3xIOIU8gg", "cartoons", "classic"],
  ["Generation WB", "UCzWxR7srCLRQLTr1CaLStig", "cartoons", "classic"],
  ["Mr Bean", "UCkAGrHCLFmlK3H2kd6isipg", "cartoons", "classic"],
  ["Teenage Mutant Ninja Turtles", "UCTsgmnXbWotzbR36vU0YPrA", "cartoons", "action"],
  ["Cartoon Network UK", "UCGydrkfIhUDNCotYQI8TJhA", "cartoons", "action"],
  ["Omeleto", "UCTMt7iMWa7jy0fNXIktwyLA", "breaks", "shorts"],
  ["GOBELINS Paris", "UC-vrN89jIox3XqAKbEMeFgQ", "breaks", "shorts"],
  ["Blender Studio", "UCz75RVbH8q2jdBJ4SnwuZZQ", "breaks", "shorts"],
  ["DUST", "UC7sDT8jZ76VLV1u__krUutA", "breaks", "shorts"],
  ["CGMeetup", "UCrSvhrtUgpZT3EU0x1Zoy-w", "breaks", "shorts"],
  ["TheCGBros", "UC-1rx8j9Ggp8mp4uD0ZdEIA", "breaks", "shorts"],
  ["DW Documentary", "UCW39zufHfsuGgpLviKh297Q", "breaks", "docs"],
  ["FRONTLINE", "UC3ScyryU9Oy9Wse3a8OAmYQ", "breaks", "docs"],
  ["Veritasium", "UCHnyfMqiRRG1u-2MsSQLbXA", "breaks", "docs"],
  ["Kurzgesagt", "UCsXVk37bltHxD1rDPwtNM8Q", "breaks", "docs"],
  ["Free Documentary", "UCijcd0GR0fkxCAZwkiuWqtQ", "breaks", "docs"],
];

const decode = (value: string) =>
  value
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

/** YouTube's automatic playlists: UULP is a channel's most popular videos, UULF its newest. Neither has Shorts. */
async function feed(prefix: "UULP" | "UULF", channelId: string) {
  const response = await fetch(`https://www.youtube.com/feeds/videos.xml?playlist_id=${prefix}${channelId.slice(2)}`, {
    signal: AbortSignal.timeout(20_000),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`${response.status}`);
  return [...(await response.text()).matchAll(/<entry>([\s\S]*?)<\/entry>/g)].flatMap(([, entry]) => {
    const id = entry.match(/<yt:videoId>([\w-]{11})</)?.[1];
    const title = decode(entry.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "").trim();
    return id && title && !/#shorts|israetel/i.test(title) ? [{ id, title }] : [];
  });
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function ingestPicks(log: (message: string) => void): Promise<number> {
  log("Fetching the YouTube picks");
  const videosFrom = async ([name, channelId]: (typeof CHANNELS)[number]) => {
    const [popular, newest] = await Promise.all(
      (["UULP", "UULF"] as const).map((prefix) =>
        feed(prefix, channelId)
          // YouTube sometimes drops requests, so wait a little and try again.
          .catch(() => pause(2000).then(() => feed(prefix, channelId)))
          .catch(() => pause(6000).then(() => feed(prefix, channelId)))
          .catch((error: Error) => {
            log(`${name}: ${error.message}`);
            return [];
          }),
      ),
    );
    // Mostly the hits, with something new every third place.
    const mixed = popular.flatMap((video, i) => (i % 2 ? [video, ...newest.slice((i - 1) / 2, (i + 1) / 2)] : [video]));
    const unique = [...new Map([...mixed, ...newest].map((v) => [v.id, v])).values()];
    const ok = await Promise.all(unique.map((v) => embeddable(v.id)));
    return unique.filter((_, i) => ok[i]);
  };

  // A few channels at a time: asking for all of them at once makes the requests fail.
  const lists: Awaited<ReturnType<typeof videosFrom>>[] = [];
  for (let i = 0; i < CHANNELS.length; i += 3) {
    lists.push(...(await Promise.all(CHANNELS.slice(i, i + 3).map(videosFrom))));
    await pause(300);
  }

  // Take turns between channels, so no single one fills the top of a list.
  const items: NewItem[] = [];
  const seen = new Set<string>();
  for (let round = 0; lists.some((videos) => videos[round]); round++) {
    lists.forEach((videos, i) => {
      const video = videos[round];
      if (!video || seen.has(video.id)) return;
      seen.add(video.id);
      const [name, , category, tag] = CHANNELS[i];
      items.push({
        id: `picks:${video.id}`,
        category,
        tag,
        source: "picks",
        title: video.title,
        channel: name,
        type: "youtube",
        url: youtubeWatchUrl(video.id),
        youtubeId: video.id,
        // Ahead of the live channels and built-in clips.
        sortOrder: -1_000_000 + items.length,
      });
    });
  }
  if (!items.length) throw new Error("No videos came back. Check your connection.");
  upsertItems(getDb(), items);
  return items.length;
}
