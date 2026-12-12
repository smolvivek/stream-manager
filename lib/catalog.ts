import type { CategoryId } from "./types";

export const QUICK_BREAK_SECONDS = 20 * 60;

export interface View {
  id: CategoryId;
  label: string;
  /** Sidebar heading the view sits under. */
  group?: string;
  /** Playlist categories support 24/7 Channel Mode. */
  channelMode?: boolean;
  tags: { id: string; label: string; hint?: string }[];
}

/** One view per genre, in sidebar order. */
export const VIEWS: View[] = [
  {
    id: "style",
    label: "Style",
    channelMode: true,
    tags: [
      { id: "how-to", label: "How to Dress" },
      { id: "tailoring", label: "Classic & Tailoring" },
      { id: "culture", label: "Brands & Culture" },
      { id: "japan", label: "From Japan" },
    ],
  },
  {
    id: "gear",
    label: "Watches & Shoes",
    channelMode: true,
    tags: [
      { id: "watches", label: "Watches" },
      { id: "footwear", label: "Boots & Shoes" },
    ],
  },
  {
    id: "design",
    label: "Design & Architecture",
    channelMode: true,
    tags: [
      { id: "architecture", label: "Architecture" },
      { id: "homes", label: "Homes & Interiors" },
      { id: "branding", label: "Design & Branding" },
      { id: "japan", label: "From Japan" },
    ],
  },
  {
    id: "motorsport",
    group: "Sport",
    label: "Motorsport",
    channelMode: true,
    tags: [
      { id: "tv", label: "Live TV Channels" },
      { id: "single-seater", label: "F1, Indy & Formula", hint: "Formula 1, Formula E, IndyCar, Super Formula" },
      { id: "bikes", label: "MotoGP, WSBK & TT", hint: "MotoGP, WorldSBK, British Superbikes, MotoAmerica, Isle of Man TT" },
      { id: "offroad", label: "Motocross & Supercross", hint: "MXGP, Pro Motocross, Supercross, SuperMotocross, EnduroGP" },
      { id: "rally", label: "Rally & Dakar", hint: "WRC, Dakar, Rally TV" },
      { id: "endurance", label: "Endurance, GT & Touring", hint: "WEC, Suzuka 8 Hours (FIM EWC), IMSA, GT World, DTM, BTCC, Supercars" },
      { id: "stock-drag", label: "NASCAR, Drag & Drift", hint: "NASCAR, NHRA, Formula Drift" },
    ],
  },
  {
    id: "sports",
    group: "Sport",
    label: "Boxing & Football",
    tags: [
      { id: "tv", label: "Live TV Channels" },
      { id: "boxing", label: "Boxing" },
      { id: "football", label: "Football" },
      { id: "combat", label: "MMA & Kickboxing" },
      { id: "outdoor", label: "Action & Outdoor" },
    ],
  },
  {
    id: "training",
    group: "Sport",
    label: "Training",
    channelMode: true,
    tags: [
      { id: "bodybuilding", label: "Bodybuilding" },
      { id: "calisthenics", label: "Calisthenics" },
      { id: "mobility", label: "Mobility" },
      { id: "weightlifting", label: "Weightlifting" },
    ],
  },
  {
    id: "making",
    group: "Tech",
    label: "Making",
    channelMode: true,
    tags: [{ id: "making", label: "Making" }],
  },
  {
    id: "science",
    group: "Tech",
    label: "Science",
    channelMode: true,
    tags: [{ id: "science", label: "Science" }],
  },
  {
    id: "code",
    group: "Tech",
    label: "Code",
    channelMode: true,
    tags: [{ id: "code", label: "Code" }],
  },
  {
    id: "ai",
    group: "Tech",
    label: "AI",
    channelMode: true,
    tags: [{ id: "ai", label: "AI" }],
  },
  {
    id: "games",
    group: "Tech",
    label: "Games & Graphics",
    channelMode: true,
    tags: [{ id: "games", label: "Games & Graphics" }],
  },
  {
    id: "ideas",
    group: "Tech",
    label: "History & Ideas",
    channelMode: true,
    tags: [{ id: "ideas", label: "History & Ideas" }],
  },
  {
    id: "cartoons",
    group: "Off Duty",
    label: "Cartoons",
    channelMode: true,
    tags: [
      { id: "classic", label: "Classic Toons" },
      { id: "action", label: "90s & Action" },
      { id: "anime", label: "Anime" },
    ],
  },
  {
    id: "comedy",
    group: "Off Duty",
    label: "Comedy & Classic TV",
    channelMode: true,
    tags: [{ id: "comedy", label: "Comedy & Top Gear" }],
  },
  {
    id: "culture",
    group: "Off Duty",
    label: "Culture",
    channelMode: true,
    tags: [{ id: "culture", label: "Culture" }],
  },
  {
    id: "movies",
    group: "Off Duty",
    label: "Movies, Shows & Anime",
    tags: [
      { id: "movie", label: "All Films" },
      { id: "bollywood", label: "Bollywood" },
      { id: "tollywood", label: "Tollywood" },
      { id: "hollywood", label: "Hollywood" },
      { id: "tv", label: "TV Shows" },
      { id: "documentary", label: "Documentaries" },
      { id: "anime", label: "Anime" },
    ],
  },
  {
    id: "breaks",
    group: "Off Duty",
    label: "15-Min Breaks",
    channelMode: true,
    tags: [
      { id: "shorts", label: "Short Films" },
      { id: "docs", label: "Documentaries" },
      { id: "sports", label: "Sports Highlights" },
    ],
  },
  {
    id: "news",
    group: "Off Duty",
    label: "News",
    tags: [{ id: "world", label: "World News" }],
  },
  {
    id: "ambient",
    group: "Off Duty",
    label: "Ambient / PiP",
    tags: [
      { id: "trains", label: "Cab-View Trains" },
      { id: "space", label: "Space & ISS Live" },
      { id: "nature", label: "Nature & Drone" },
    ],
  },
];


export const viewById = (id: CategoryId) => VIEWS.find((v) => v.id === id)!;

export const isCategory = (value: unknown): value is CategoryId => VIEWS.some((v) => v.id === value);

/** Returns the tag if it belongs to the category, else the category's first tag. */
export function validTag(category: CategoryId, tag: unknown): string {
  const tags = viewById(category).tags;
  return tags.find((t) => t.id === tag)?.id ?? tags[0].id;
}
