"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { TmdbSeason } from "@/lib/types";
import { inputClass } from "./ui";

/** Season and episode pickers. Give it key={tmdbId}. Falls back to number inputs if TMDB can't be reached. */
export default function Episodes({ tmdbId, season, episode, onChange }: {
  tmdbId: number;
  season: number;
  episode: number;
  onChange: (season: number, episode: number) => void;
}) {
  const [seasons, setSeasons] = useState<TmdbSeason[] | null>(null);

  useEffect(() => {
    api<{ seasons: TmdbSeason[] }>(`/api/tmdb/tv/${tmdbId}`).then(
      (data) => setSeasons(data.seasons),
      () => setSeasons([]),
    );
  }, [tmdbId]);

  const box = `${inputClass} w-auto py-1.5 text-xs`;
  if (seasons === null) return <span className="label text-zinc-500">Loading episodes…</span>;
  if (!seasons.length) {
    const number = (label: string, value: number, set: (n: number) => void) => (
      <label className="label flex items-center gap-1.5 text-zinc-400">
        {label}
        <input type="number" min={1} value={value} onChange={(e) => set(Math.max(1, Number(e.target.value) || 1))} className={`${box} w-16`} />
      </label>
    );
    return (
      <span className="flex gap-3">
        {number("S", season, (n) => onChange(n, episode))}
        {number("E", episode, (n) => onChange(season, n))}
      </span>
    );
  }
  const current = seasons.find((s) => s.season === season) ?? seasons[0];
  return (
    <span className="flex gap-2">
      <select aria-label="Season" value={current.season} onChange={(e) => onChange(Number(e.target.value), 1)} className={box}>
        {seasons.map((s) => (
          <option key={s.season} value={s.season}>{s.name}</option>
        ))}
      </select>
      <select aria-label="Episode" value={episode} onChange={(e) => onChange(current.season, Number(e.target.value))} className={box}>
        {Array.from({ length: current.episodes }, (_, i) => (
          <option key={i + 1} value={i + 1}>Episode {i + 1}</option>
        ))}
      </select>
    </span>
  );
}
