"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { DEFAULT_TEMPLATES, type EmbedTemplates } from "@/lib/embed";
import type { Playlist } from "@/lib/types";
import { Field, Modal, ghostButton, inputClass, primaryButton } from "./ui";

type Stats = { source: string; total: number }[];

const SOURCE_NAMES: Record<string, string> = { hackertube: "HackerTube", tristantube: "TristanTube", iptv: "iptv-org channels", motorsport: "Official motorsport channels", picks: "Followed YouTube channels" };
const SOURCE_LINKS: Record<string, string> = {
  hackertube: "https://hackertube.org/data",
  tristantube: "https://karpathy.ai/tristan-tube/",
  iptv: "https://github.com/iptv-org/iptv",
  motorsport: "https://www.youtube.com/@MotoGP",
  picks: "https://github.com/smolvivek/uhf-tv/blob/main/lib/picks.ts",
};

export default function SettingsModal({ templates, onSave, onLibraryChange, onClose }: {
  templates: EmbedTemplates;
  onSave: (templates: EmbedTemplates) => void;
  onLibraryChange: () => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(templates);
  const [stats, setStats] = useState<Stats | null>(null);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [confirming, setConfirming] = useState("");

  useEffect(() => {
    api<{ stats: Stats }>("/api/ingest/curations").then((d) => setStats(d.stats), () => setStats([]));
    api<Playlist[]>("/api/playlists").then(setPlaylists, () => {});
  }, []);

  const refresh = async () => {
    setBusy(true);
    setStatus("Downloading catalogs and checking channels. This can take a minute…");
    try {
      const result = await api<{ stats: Stats; sources: Record<string, { error?: string }> }>("/api/ingest/curations", {
        method: "POST",
        body: "{}",
      });
      setStats(result.stats);
      const failed = Object.entries(result.sources).filter(([, s]) => s.error);
      setStatus(failed.length ? failed.map(([name, s]) => `${SOURCE_NAMES[name]}: ${s.error}`).join(" ") : "Catalogs are up to date.");
      onLibraryChange();
    } catch (err) {
      setStatus((err as Error).message);
    }
    setBusy(false);
  };

  return (
    <Modal title="Settings" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSave(draft);
          onClose();
        }}
        className="space-y-4"
      >
        <p className="text-xs leading-relaxed text-zinc-500">
          Embed templates for TMDB titles. Placeholders: <code className="text-zinc-300">{"{id}"}</code> (TMDB),{" "}
          <code className="text-zinc-300">{"{imdb}"}</code>, <code className="text-zinc-300">{"{season}"}</code>,{" "}
          <code className="text-zinc-300">{"{episode}"}</code>. Use a player you have the right to use.
        </p>
        <Field label="Movie embed template">
          <input value={draft.movie} onChange={(e) => setDraft({ ...draft, movie: e.target.value })} placeholder="https://player.example.com/movie/{id}" className={`${inputClass} font-mono text-xs`} />
        </Field>
        <Field label="TV / anime embed template">
          <input value={draft.tv} onChange={(e) => setDraft({ ...draft, tv: e.target.value })} placeholder="https://player.example.com/tv/{id}/{season}/{episode}" className={`${inputClass} font-mono text-xs`} />
        </Field>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => setDraft(DEFAULT_TEMPLATES)} className={ghostButton}>Reset to defaults</button>
          <button className={primaryButton}>Save</button>
        </div>
      </form>

      <section className="space-y-3 border-t border-zinc-800 pt-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="label text-zinc-100">Curated catalogs</h3>
          <button onClick={refresh} disabled={busy} className={ghostButton}>{busy ? "Refreshing…" : "Refresh"}</button>
        </div>
        {stats?.length === 0 && <p className="text-xs text-zinc-500">Not downloaded yet.</p>}
        {stats?.map((s) => (
          <p key={s.source} className="flex justify-between text-xs text-zinc-400 tabular-nums">
            <a href={SOURCE_LINKS[s.source]} target="_blank" rel="noopener noreferrer" className="underline decoration-zinc-700 hover:text-zinc-200">
              {SOURCE_NAMES[s.source]}
            </a>
            <span>{s.total.toLocaleString("en-US")} {s.source === "iptv" ? "live" : "videos"}</span>
          </p>
        ))}
        {status && <p role="status" className="text-xs text-zinc-500">{status}</p>}
        <p className="text-xs text-zinc-600">The tech sections are built from two catalogs:{" "}
          <a href={SOURCE_LINKS.hackertube} target="_blank" rel="noopener noreferrer" className="underline">HackerTube</a> (data under ODC-By 1.0) and{" "}
          <a href={SOURCE_LINKS.tristantube} target="_blank" rel="noopener noreferrer" className="underline">TristanTube</a>, Tristan’s channel list.</p>
      </section>

      {playlists.length > 0 && (
        <section className="space-y-2 border-t border-zinc-800 pt-5">
          <h3 className="label text-zinc-100">Imported playlists</h3>
          {playlists.map((p) => (
            <div key={p.id} className="flex items-center justify-between gap-3 text-xs text-zinc-400">
              <span className="truncate">{p.name} · {p.count}</span>
              <button
                onClick={async () => {
                  if (confirming !== p.id) return setConfirming(p.id);
                  await api(`/api/playlists/${p.id}`, { method: "DELETE" }).catch((err: Error) => setStatus(err.message));
                  setPlaylists((list) => list.filter((x) => x.id !== p.id));
                  onLibraryChange();
                }}
                onBlur={() => setConfirming("")}
                className="label shrink-0 border border-zinc-800 px-2 py-1 text-signal hover:bg-signal hover:text-zinc-950"
              >
                {confirming === p.id ? "Confirm" : "Remove"}
              </button>
            </div>
          ))}
        </section>
      )}
    </Modal>
  );
}
