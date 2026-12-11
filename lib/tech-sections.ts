import type { CategoryId } from "./types";

export type TechSection = Extract<CategoryId, "making" | "science" | "code" | "ai" | "games" | "ideas" | "culture">;

/** HackerTube files every video under a subject area. */
const AREAS: Record<string, TechSection> = {
  "engineering-making": "making",
  hardware: "making",
  "physics-space": "science",
  "life-sciences-health": "science",
  "earth-energy-environment": "science",
  software: "code",
  "systems-security": "code",
  "math-theory": "code",
  "ai-data": "ai",
  games: "games",
  "design-graphics-media": "games",
  "computing-history-culture": "ideas",
  "politics-history-society": "ideas",
  "business-economics": "ideas",
  "ideas-education": "ideas",
  "arts-entertainment": "culture",
};

/** TristanTube has no subjects, so its channels are sorted by hand. Any channel not listed counts as Making. */
const CHANNELS: Partial<Record<TechSection, string[]>> = {
  science: [
    "Steve Mould", "NileRed", "Huygens Optics", "AlphaPhoenix", "NightHawkInLight", "The Thought Emporium",
    "TierZoo", "The Action Lab", "CSI Starbase", "Scott Manley", "Veritasium", "xkcd's What If?",
    "What about it!?", "Everyday Astronaut", "SmarterEveryDay", "NileBlue", "Reactions", "minutephysics",
    "Atomic Frontier", "Real Science", "Cody'sLab", "Bruce Yeany", "Keystone Science", "styropyro",
  ],
  code: ["3Blue1Brown", "2swap", "suckerpinch", "Strange Loop"],
  ai: ["Two Minute Papers"],
  games: [
    "Demoscene High-Quality Videos", "cubicmetre", "SethBling", "Pannen", "ilmango", "DoshDoshington", "JL2579",
    "Jonathan Blow", "Ferris", "Inigo Quilez", "Makin' Stuff Look Good", "Blender Guru", "Roger Kilmanjaro",
    "AngeTheGreat",
  ],
  ideas: [
    "S3 | Science, Startups, & Stories", "Historia Civilis", "The Operations Room", "The Intel Report", "Tom Scott",
    "Map Men", "GeoWizard", "Half as Interesting", "CGP Grey", "Asianometry", "Technology Connections",
    "Battleship New Jersey", "Casual Navigation", "Mustard", "USCSB",
  ],
  culture: ["Captain Disillusion", "You Suck At Cooking", "The Taste Emporium", "Daniel Schiffer"],
};

const BY_CHANNEL = new Map(
  Object.entries(CHANNELS).flatMap(([section, names]) => names.map((name) => [name, section as TechSection])),
);

export const sectionForArea = (area = ""): TechSection => AREAS[area] ?? "ideas";
export const sectionForChannel = (channel = ""): TechSection => BY_CHANNEL.get(channel) ?? "making";
