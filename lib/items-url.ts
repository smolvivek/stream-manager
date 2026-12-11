import type { ItemFilters } from "./types";

export function itemsUrl(filters: ItemFilters, extra: Record<string, string | number> = {}) {
  const params = new URLSearchParams();
  if (filters.category) params.set("category", filters.category);
  if (filters.tag) params.set("tag", filters.tag);
  if (filters.channel) params.set("channel", filters.channel);
  if (filters.q) params.set("q", filters.q);
  if (filters.quick) params.set("quick", "1");
  if (filters.favorites) params.set("favorites", "1");
  for (const [key, value] of Object.entries(extra)) params.set(key, String(value));
  return `/api/items?${params}`;
}

export function formatDuration(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = String(seconds % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}
