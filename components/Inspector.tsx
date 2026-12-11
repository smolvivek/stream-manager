"use client";

import { useState, useSyncExternalStore } from "react";
import { hlsLog } from "@/lib/hls-log";

const TABS = ["Segments", "Quality", "Playlist", "Headers", "Errors"] as const;

const size = (bytes: number) => (bytes > 1e6 ? `${(bytes / 1e6).toFixed(2)} MB` : `${Math.round(bytes / 1e3)} kB`);
const mbps = (bits: number) => `${(bits / 1e6).toFixed(2)} Mbit/s`;

/** A look inside the HLS stream that's playing. */
export default function Inspector() {
  const log = useSyncExternalStore(hlsLog.subscribe, hlsLog.get, hlsLog.empty);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Segments");
  const note = "label px-4 py-3 text-zinc-500";
  const code = "px-4 py-3 font-mono text-[11px] leading-relaxed break-all whitespace-pre-wrap text-zinc-300";
  const cell = "px-4 py-1";

  return (
    <section aria-label="Stream inspector" className="flex h-56 shrink-0 flex-col border-t border-zinc-100">
      <div role="tablist" className="flex shrink-0 border-b border-zinc-800">
        {TABS.map((name) => (
          <button
            key={name}
            role="tab"
            aria-selected={tab === name}
            onClick={() => setTab(name)}
            className={`label border-r border-zinc-800 px-3 py-2 ${tab === name ? "bg-zinc-50 text-zinc-950" : "text-zinc-400 hover:text-zinc-50"}`}
          >
            {name}
            {name === "Errors" && log.errors.length > 0 && <span className="text-signal"> {log.errors.length}</span>}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        {tab === "Segments" &&
          (log.segments.length ? (
            <table className="label w-full text-left text-zinc-300">
              <thead className="text-zinc-600">
                <tr>
                  <th className={cell}>Segment</th>
                  <th className={cell}>Quality</th>
                  <th className={cell}>Size</th>
                  <th className={cell}>Time</th>
                  <th className={cell}>Speed</th>
                </tr>
              </thead>
              <tbody>
                {log.segments.map((s) => (
                  <tr key={s.n} className="border-t border-zinc-800">
                    <td className={`${cell} max-w-48 truncate normal-case`}>{s.name}</td>
                    <td className={cell}>{log.levels[s.level]?.height ? `${log.levels[s.level].height}p` : s.level}</td>
                    <td className={cell}>{size(s.bytes)}</td>
                    <td className={cell}>{s.ms} ms</td>
                    <td className={cell}>{s.ms > 0 ? mbps((s.bytes * 8000) / s.ms) : "cached"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className={note}>Waiting for the first segment…</p>
          ))}
        {tab === "Quality" &&
          (log.levels.length ? (
            <ul className="label">
              {log.levels.map((l, i) => (
                <li key={i} className={`flex gap-4 border-b border-l-4 border-b-zinc-800 px-4 py-1.5 ${i === log.level ? "border-l-signal text-zinc-50" : "border-l-transparent text-zinc-500"}`}>
                  <span className="w-16">{l.height ? `${l.height}p` : `Level ${i}`}</span>
                  <span className="w-28">{l.bitrate ? mbps(l.bitrate) : "—"}</span>
                  <span className="normal-case">{l.codecs}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className={note}>Waiting for the manifest…</p>
          ))}
        {tab === "Playlist" && (
          <>
            {log.playlist && (
              <p className={note}>
                {log.playlist.live ? "Live" : "On demand"} · {log.playlist.segments} segments of about {log.playlist.targetSeconds}s · loaded {log.playlist.loads}×
              </p>
            )}
            <pre className={code}>{log.playlist ? `${log.playlist.url}\n\n${log.playlist.text}` : "Waiting for the playlist…"}</pre>
          </>
        )}
        {tab === "Headers" && (
          <pre className={code}>
            {log.manifest
              ? `${log.manifest.url}\n\n${log.manifest.headers || "No headers available."}\nThe browser only reveals the headers a server allows. For the full request, open DevTools → Network.`
              : "Waiting for the manifest…"}
          </pre>
        )}
        {tab === "Errors" &&
          (log.errors.length ? (
            <ul>
              {log.errors.map((e) => (
                <li key={e.n} className="border-b border-zinc-800 px-4 py-1.5 font-mono text-[11px] text-zinc-300">{e.text}</li>
              ))}
            </ul>
          ) : (
            <p className={note}>No errors.</p>
          ))}
      </div>
    </section>
  );
}
