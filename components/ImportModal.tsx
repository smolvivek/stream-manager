"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { VIEWS, validTag, viewById } from "@/lib/catalog";
import type { CategoryId, Item, StreamType } from "@/lib/types";
import { Field, Modal, inputClass, primaryButton } from "./ui";

const TABS = [
  { id: "single", label: "Single stream", endpoint: "/api/items" },
  { id: "m3u", label: "M3U playlist", endpoint: "/api/import" },
  { id: "youtube", label: "YouTube / RSS", endpoint: "/api/import/youtube" },
  { id: "bulk", label: "Bulk", endpoint: "/api/import/bulk" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export interface Added {
  id: string;
  category: CategoryId;
  tag: string;
  message: string;
}

export default function ImportModal({ category: initialCategory, tag: initialTag, onClose, onAdded }: {
  category: CategoryId;
  tag: string;
  onClose: () => void;
  onAdded: (added: Added) => void;
}) {
  const [tab, setTab] = useState<TabId>("single");
  const [category, setCategory] = useState(initialCategory);
  const [tag, setTag] = useState(() => validTag(initialCategory, initialTag));
  /** "" lets the server work it out from the link. */
  const [type, setType] = useState<StreamType | "">("");
  const [m3uMode, setM3uMode] = useState<"url" | "text">("url");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const response = await api<Item & { count?: number; skipped?: number; first?: string; partial?: boolean }>(
        TABS.find((t) => t.id === tab)!.endpoint,
        { method: "POST", body: JSON.stringify({ ...Object.fromEntries(form), useProxy: form.has("useProxy"), category, tag }) },
      );
      let message = tab === "single" ? `Added “${response.title}”.` : `Added ${response.count} ${response.count === 1 ? "item" : "items"}.`;
      if (response.skipped) message += ` Skipped ${response.skipped} invalid ${response.skipped === 1 ? "line" : "lines"}.`;
      if (response.partial) message += " YouTube’s public feed only lists 15 videos; set YOUTUBE_API_KEY to import whole playlists.";
      onAdded({ id: response.first ?? response.id, category, tag, message });
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  const area = `${inputClass} resize-y font-mono text-xs`;

  return (
    <Modal title="Add content" onClose={onClose}>
      <div role="tablist" className="flex border border-zinc-700">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => {
              setTab(t.id);
              setError("");
            }}
            className={`label flex-1 px-1 py-2 ${tab === t.id ? "bg-zinc-50 text-zinc-950" : "text-zinc-400 hover:text-zinc-50"}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <form key={tab} onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Category">
            <select
              value={category}
              onChange={(e) => {
                const next = e.target.value as CategoryId;
                setCategory(next);
                setTag(validTag(next, ""));
              }}
              className={inputClass}
            >
              {VIEWS.map((v) => (
                <option key={v.id} value={v.id}>{v.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Tag">
            <select value={tag} onChange={(e) => setTag(e.target.value)} className={inputClass}>
              {viewById(category).tags.map((t) => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>
          </Field>
        </div>

        {tab === "single" && (
          <>
            <Field label="Title">
              <input name="title" required className={inputClass} />
            </Field>
            <div className="grid grid-cols-[8rem_1fr] gap-3">
              <Field label="Type">
                <select name="type" value={type} onChange={(e) => setType(e.target.value as StreamType | "")} className={inputClass}>
                  <option value="">Auto</option>
                  <option value="hls">HLS</option>
                  <option value="mp4">MP4</option>
                  <option value="youtube">YouTube</option>
                  <option value="iframe">Embed (iframe)</option>
                </select>
              </Field>
              <Field label={type === "youtube" ? "YouTube URL or video ID" : "URL"}>
                <input
                  name="url"
                  required
                  placeholder={{ "": "YouTube, Vimeo, Dailymotion, Twitch, Reddit, .m3u8 or .mp4 link", hls: "https://…/playlist.m3u8", mp4: "https://archive.org/download/…/video.mp4", youtube: "https://youtu.be/…", iframe: "https://…/embed/…" }[type]}
                  className={inputClass}
                />
              </Field>
            </div>
            {(type === "hls" || type === "mp4") && (
              <details className="space-y-3 text-sm">
                <summary className="cursor-pointer text-xs text-zinc-400">Proxy and headers (optional)</summary>
                <label className="flex items-center gap-2 pt-3 text-xs text-zinc-300">
                  <input type="checkbox" name="useProxy" /> Play through the local proxy
                </label>
                <Field label="Referer (turns the proxy on)">
                  <input name="referer" type="url" className={inputClass} />
                </Field>
                <Field label="User-Agent (turns the proxy on)">
                  <input name="userAgent" className={inputClass} />
                </Field>
              </details>
            )}
          </>
        )}

        {tab !== "single" && (
          <Field label="Name (optional)">
            <input name="name" className={inputClass} />
          </Field>
        )}

        {tab === "m3u" && (
          <>
            <div className="flex gap-4 text-xs">
              {(["url", "text"] as const).map((m) => (
                <label key={m} className="flex items-center gap-1.5 text-zinc-300">
                  <input type="radio" checked={m3uMode === m} onChange={() => setM3uMode(m)} />
                  {m === "url" ? "Fetch a URL" : "Paste text"}
                </label>
              ))}
            </div>
            {m3uMode === "url" ? (
              <Field label="Playlist URL (.m3u / .m3u8)">
                <input name="url" type="url" required placeholder="https://…/playlist.m3u" className={inputClass} />
              </Field>
            ) : (
              <Field label="M3U text">
                <textarea name="text" required rows={7} placeholder={'#EXTM3U\n#EXTINF:-1 group-title="News",Channel name\nhttps://…/stream.m3u8'} className={area} />
              </Field>
            )}
          </>
        )}

        {tab === "youtube" && (
          <Field label="Playlist URL, channel URL (/channel/UC…) or RSS feed">
            <input name="url" required placeholder="https://www.youtube.com/playlist?list=…" className={inputClass} />
          </Field>
        )}

        {tab === "bulk" && (
          <Field label="One per line (URL, or “Title | URL”), or a JSON array">
            <textarea
              name="text"
              required
              rows={9}
              placeholder={'Popeye Meets Sindbad | https://archive.org/download/…/sindbad.mp4\nhttps://archive.org/download/…/felix.mp4\n\n[{"title": "…", "url": "…", "duration": 420}]'}
              className={area}
            />
          </Field>
        )}

        {error && <p role="alert" className="text-sm text-signal">{error}</p>}
        <div className="flex justify-end">
          <button disabled={busy} className={primaryButton}>
            {busy ? "Working…" : tab === "single" ? "Add stream" : "Import"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
