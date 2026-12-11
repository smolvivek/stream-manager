"use client";

import { Film, Radio, Star } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { formatDuration, itemsUrl } from "@/lib/items-url";
import type { Item, ItemFilters, ItemPage } from "@/lib/types";
import { youtubeThumb } from "@/lib/youtube";

const ROW = 68;
const PAGE = 100;
const OVERSCAN = 6;

function Thumb({ item }: { item: Item }) {
  const src = item.youtubeId ? youtubeThumb(item.youtubeId) : item.logo;
  const [broken, setBroken] = useState(false);
  return (
    <span className="flex h-11 w-[4.5rem] shrink-0 items-center justify-center overflow-hidden border border-zinc-800 bg-zinc-900">
      {src && !broken ? (
        // Thumbnails and logos come from arbitrary hosts, so next/image is not used.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} className={`size-full ${item.youtubeId ? "object-cover" : "object-contain"}`} />
      ) : item.isLive ? (
        <Radio className="size-4 text-zinc-600" />
      ) : (
        <Film className="size-4 text-zinc-600" />
      )}
    </span>
  );
}

/**
 * Windowed list: only the visible rows exist in the DOM, and pages are fetched as they scroll
 * into view. Give it a `key` that changes with the filters.
 */
export default function ItemList({ filters, current, onSelect, empty }: {
  filters: ItemFilters;
  current?: Item;
  onSelect: (item: Item, index: number) => void;
  empty: string;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const requested = useRef(new Set<number>());
  const [pages, setPages] = useState<Record<number, Item[]>>({});
  const [total, setTotal] = useState<number | null>(null);
  const [view, setView] = useState({ top: 0, height: 800 });
  const [error, setError] = useState("");
  const [downloading, setDownloading] = useState(false);
  const [reload, setReload] = useState(0);

  const first = Math.max(0, Math.floor(view.top / ROW) - OVERSCAN);
  const last = Math.min((total ?? 1) - 1, Math.ceil((view.top + view.height) / ROW) + OVERSCAN);

  useEffect(() => {
    for (let page = Math.floor(first / PAGE); page <= Math.floor(Math.max(first, last) / PAGE); page++) {
      if (requested.current.has(page)) continue;
      requested.current.add(page);
      api<ItemPage>(itemsUrl(filters, { offset: page * PAGE, limit: PAGE })).then(
        (data) => {
          setTotal(data.total);
          setPages((p) => ({ ...p, [page]: data.items }));
        },
        (err: Error) => {
          requested.current.delete(page);
          setError(err.message);
        },
      );
    }
  }, [filters, first, last, reload]);

  // An empty list on first run may only mean the catalog is still downloading: wait, then refetch.
  useEffect(() => {
    if (total !== 0) return;
    let timer: ReturnType<typeof setTimeout>;
    let cancelled = false;
    let waited = false;
    const check = () =>
      api<{ running: boolean }>("/api/ingest/curations").then(({ running }) => {
        if (cancelled) return;
        setDownloading(running);
        if (running) {
          waited = true;
          timer = setTimeout(check, 2000);
        } else if (waited) {
          requested.current.clear();
          setTotal(null);
          setReload((n) => n + 1);
        }
      }, () => {});
    check();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [total]);

  useEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setView((v) => ({ ...v, height: element.clientHeight })));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const rows = [];
  for (let i = first; i <= last && total; i++) {
    const loaded = pages[Math.floor(i / PAGE)]?.[i % PAGE];
    // The playing item may have changed (favorite, learned duration) since its page was fetched.
    const item = loaded && current?.id === loaded.id ? current : loaded;
    rows.push(
      <li key={i} className="absolute inset-x-0 border-b border-zinc-800" style={{ top: i * ROW, height: ROW }}>
        {item ? (
          <button
            onClick={() => onSelect(item, i)}
            aria-current={item.id === current?.id}
            className={`flex h-full w-full items-center gap-3 border-l-4 pr-3 pl-2 text-left transition-colors ${
              item.id === current?.id ? "border-signal bg-zinc-900 text-zinc-50" : "border-transparent text-zinc-300 hover:bg-zinc-900"
            }`}
          >
            <span className="label w-8 shrink-0 text-right text-zinc-600">{String(i + 1).padStart(3, "0")}</span>
            <Thumb key={item.id} item={item} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm">{item.title}</span>
              <span className="label mt-0.5 flex items-center gap-2 text-zinc-500">
                {item.isLive && <span className="bg-signal px-1 font-semibold text-zinc-950">Live</span>}
                {item.tier && <span className="border border-zinc-700 px-1 text-zinc-400">{item.tier}</span>}
                {!!item.durationSeconds && <span className="tabular-nums">{formatDuration(item.durationSeconds)}</span>}
                {item.channel && <span className="truncate">{item.channel}</span>}
              </span>
            </span>
            {item.favorite && <Star className="size-3 shrink-0 fill-signal text-signal" />}
          </button>
        ) : (
          <div className="h-full bg-zinc-900/40" />
        )}
      </li>,
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <p className="label flex justify-between border-b border-zinc-100 px-3 py-2 text-zinc-400">
        <span>Feed index</span>
        <span>{total === null ? "Loading…" : `${total.toLocaleString("en-US")} ${total === 1 ? "item" : "items"}`}</span>
      </p>
      <div ref={scroller} onScroll={(e) => setView({ top: e.currentTarget.scrollTop, height: e.currentTarget.clientHeight })} className="min-h-0 flex-1 overflow-y-auto">
        {error && <p role="alert" className="px-5 py-4 text-sm text-signal">{error}</p>}
        {total === 0 && <p className="label px-6 py-10 text-center text-zinc-500">{downloading ? "Downloading catalogs…" : empty}</p>}
        <ul className="relative" style={{ height: (total ?? 0) * ROW }}>{rows}</ul>
      </div>
    </div>
  );
}
