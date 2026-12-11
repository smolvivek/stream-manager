import type { CategoryId, StreamType } from "./types";
import { youtubeWatchUrl } from "./youtube";

export interface Seed {
  id: string;
  category: CategoryId;
  tag: string;
  title: string;
  channel: string;
  type: StreamType;
  url: string;
  youtubeId?: string;
  durationSeconds?: number;
  isLive?: boolean;
}

const seconds = (clock: string) => clock.split(":").reduce((total, part) => total * 60 + Number(part), 0);

/** Embedded through YouTube's own player. `length` omitted means a live broadcast. */
function yt(category: CategoryId, tag: string, id: string, title: string, channel: string, length?: string): Seed {
  return {
    id: `seed-yt-${tag}-${id}`,
    category,
    tag,
    title,
    channel,
    type: "youtube",
    url: youtubeWatchUrl(id),
    youtubeId: id,
    durationSeconds: length ? seconds(length) : undefined,
    isLive: !length,
  };
}

/** Public-domain files hosted by the Internet Archive. */
function ia(category: CategoryId, tag: string, item: string, file: string, title: string, length: number): Seed {
  return {
    id: `seed-ia-${tag}-${item}`,
    category,
    tag,
    title,
    channel: "Internet Archive · public domain",
    type: "mp4",
    url: `https://archive.org/download/${item}/${encodeURIComponent(file)}`,
    durationSeconds: length,
  };
}

export const SEEDS: Seed[] = [
  // Motorsport, sports and news.
  yt("motorsport", "single-seater", "i5EnUkFLaWs", "F1: Our first win of 2026, behind the charge", "Oracle Red Bull Racing", "8:05"),
  yt("motorsport", "bikes", "_rbk-REmCbg", "MotoGP Highlights: 2026 German GP", "MotoGP", "18:09"),
  yt("motorsport", "endurance", "ZPOh8z-Nflc", "WEC Race Highlights: 6 Hours of Monza 2026", "FIA World Endurance Championship", "15:50"),
  yt("sports", "football", "NQlZ2ADavLQ", "Every goal from Matchweek 14, 2026/27", "Premier League", "3:38"),
  yt("sports", "football", "h6LjG_q1tgY", "FC Barcelona 5-2 Rayo Vallecano, 2026/27", "FC Barcelona", "3:19"),
  yt("sports", "football", "XkcX_NBqIy8", "All Highlights: Matchday 12", "Bundesliga", "28:13"),
  yt("news", "world", "gCNeDWCI0vo", "Al Jazeera English, live", "Al Jazeera English"),
  yt("news", "world", "LuKwFajn37U", "DW News, live", "DW News"),
  yt("news", "world", "HvZt-nh9sGg", "FRANCE 24 English, live", "FRANCE 24"),
  yt("sports", "combat", "cDP604urgHg", "Free fight: Prochazka vs Rountree Jr.", "UFC", "15:40"),

  // Public-domain cartoons and comedy.
  ia("cartoons", "action", "superman_the_mechanical_monsters", "superman_the_mechanical_monsters_512kb.mp4", "Superman: The Mechanical Monsters (1941)", 615),
  ia("cartoons", "action", "superman_arctic_giant", "arctic_giant.mp4", "Superman: The Arctic Giant (1942)", 513),
  ia("cartoons", "action", "POPEYEMeetsSindbadTheSailor1936", "POPEYE meets Sindbad The Sailor (1936).mp4", "Popeye Meets Sindbad the Sailor (1936)", 993),
  ia("cartoons", "classic", "van-beuren-1932-tom-and-jerry-pencil-mania", "Van Beuren 1932 Tom and Jerry -Pencil_Mania.mp4", "Tom and Jerry: Pencil Mania (Van Beuren, 1932)", 400),
  ia("cartoons", "classic", "ACornyConcerto1943BugsBunny", "ACornyConcerto1943BugsBunnyDaffyDuckElmerFudd-m735o_eewgg.mp4", "Merrie Melodies: A Corny Concerto (1943)", 478),
  ia("cartoons", "classic", "porkys-cafe-1942", "Porky's Cafe (1942).mp4", "Looney Tunes: Porky's Cafe (1942)", 396),
  ia("cartoons", "classic", "bb_snow_white", "bb_snow_white_512kb.mp4", "Betty Boop: Snow-White (1933)", 424),
  ia("cartoons", "classic", "felix_the_cat_the_goos_that_laid_the_golden_egg", "felix_the_cat_the_goos_that_laid_the_golden_egg_512kb.mp4", "Felix the Cat: The Goose That Laid the Golden Egg", 429),
  ia("cartoons", "classic", "casper-the-friendly-ghost-theres-good-boos-to-night-1948", "Casper The Friendly Ghost There's Good Boos To-Night (1948).mp4", "Casper: There's Good Boos To-Night (1948)", 530),
  ia("comedy", "comedy", "three-stooges-disorder-in-the-court-blu-ray-restoration", "Three_Stooges_Disorder_In_The_Court_(Blu-ray_restoration).mp4", "The Three Stooges: Disorder in the Court (1936)", 998),
  ia("comedy", "comedy", "sing_a_song_of_six_pants", "sing_a_song_of_six_pants_512kb.mp4", "The Three Stooges: Sing a Song of Six Pants (1947)", 1017),
  ia("comedy", "comedy", "charlie-chaplin-.-the-immigrant-1917-restored-silent-short-film-noir-comedy", "Charlie Chaplin . The Immigrant (1917 Restored Silent Short Film Noir Comedy).mp4", "Charlie Chaplin: The Immigrant (1917)", 1471),

  // 15-Min Breaks. HackerTube and TristanTube are filled by `npm run ingest`.
  yt("breaks", "shorts", "eRsGyueVLvQ", "Sintel", "Blender", "14:48"),
  yt("breaks", "shorts", "WhWc3b3KhnY", "Spring", "Blender Studio", "7:45"),
  yt("breaks", "shorts", "kNw8V_Fkw28", "Hair Love (Oscar-winning short)", "Sony Pictures Animation", "6:48"),
  yt("breaks", "shorts", "aqz-KE-bpKQ", "Big Buck Bunny", "Blender", "10:35"),
  yt("breaks", "shorts", "UXqq0ZvbOnk", "Charge", "Blender Studio", "4:23"),
  yt("breaks", "docs", "0fKBhvDjuy0", "Powers of Ten (1977)", "Eames Office", "9:01"),
  yt("breaks", "docs", "vvKbMueRzrI", "How WiFi Works", "Computerphile", "17:19"),
  yt("breaks", "docs", "VYJtb2YXae8", "Why we all need subtitles now", "Vox", "10:43"),
  yt("breaks", "docs", "MBRqu0YOH14", "Optimistic Nihilism", "Kurzgesagt", "7:26"),
  yt("breaks", "sports", "00OMO5_Culw", "The wildest moments of Red Bull Hardline", "Red Bull Bike", "17:03"),
  yt("breaks", "sports", "A0_AfLeib5I", "Best of WRC 2026: action and raw sound", "FIA World Rally Championship", "13:55"),

  // Movies, Shows & Anime: a free shelf that works without a TMDB key.
  ia("movies", "movie", "PhantasmagoriaTheater-NightOfTheLivingDead1968321", "PhantasmagoriaTheater-NightOfTheLivingDead1968321_512kb.mp4", "Night of the Living Dead (1968)", 5741),
  ia("movies", "movie", "Gullivers_Travels-1939", "GulliversTravels-1939_512kb.mp4", "Gulliver's Travels (1939)", 4586),
  ia("movies", "tv", "superman.-1941.-s-01-e-01.-superman.aka.-the.-mad.-scientist", "Superman.(1941).S01E01.Superman.(aka.The.Mad.Scientist).mp4", "Superman (1941) S01E01: The Mad Scientist", 603),
  ia("movies", "documentary", "Designfo1956", "Designfo1956_512kb.mp4", "Design for Dreaming (1956)", 557),
  ia("movies", "anime", "failedsamurai1917krazytoonsprint", "failedsamurai1917krazytoonsprint.mp4", "Namakura Gatana (1917), early Japanese animation", 205),
  ia("movies", "anime", "momotaro-no-umiwashi-1943", "Momotaro no umiwashi (1943).mp4", "Momotaro's Sea Eagles (1943)", 2197),

  // Ambient / PiP
  yt("ambient", "trains", "FBudxorCBCY", "Cab view: golden autumn on the Bergen Line", "RailCowGirl", "3:59:40"),
  yt("ambient", "trains", "h0vrvXBLoCU", "Cab ride: Grindelwald to Interlaken in winter", "AKSense - Zurich", "30:59"),
  yt("ambient", "trains", "XsVJ8PCV-0M", "Cab ride: St. Moritz to Tirano, fresh snow", "lorirocks777", "2:00:22"),
  yt("ambient", "space", "zY-ep8L9KGQ", "Live video from the International Space Station", "NASA"),
  yt("ambient", "space", "fO9e9jnhYK8", "Live 4K video of Earth from orbit", "Sen"),

  // Open test stream, so the HLS engine has something to play out of the box.
  {
    id: "seed-hls-tears",
    category: "movies",
    tag: "movie",
    title: "Tears of Steel (open movie, HLS demo)",
    channel: "Unified Streaming demo",
    type: "hls",
    url: "https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8",
    durationSeconds: 734,
  },
];
