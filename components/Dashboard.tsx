"use client";

import { ArrowLeft, Search, Shuffle, Star, Timer, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api";
import { viewById } from "@/lib/catalog";
import { DEFAULT_TEMPLATES, fillTemplate } from "@/lib/embed";
import { itemsUrl } from "@/lib/items-url";
import { useStored } from "@/lib/storage";
import { useRemote } from "@/lib/use-remote";
import type { CategoryId, Item, ItemFilters, ItemPage, TmdbResult } from "@/lib/types";
import Catalog from "./Catalog";
import ChannelSelect from "./ChannelSelect";
import type { Source } from "./engines";
import Episodes from "./Episodes";
import ImportModal from "./ImportModal";
import ItemList from "./ItemList";
import Player, { type PlayerHandle } from "./Player";
import SettingsModal from "./SettingsModal";
import Sidebar from "./Sidebar";
import { IconButton, Toggle, ghostButton, primaryButton } from "./ui";

type Playing = { playId: number; startFraction?: number } & (
  | { kind: "item"; item: Item; index: number; filters: ItemFilters }
  | { kind: "title"; title: TmdbResult; season: number; episode: number; sandbox: boolean }
);

/** After this many failures in a row, stop skipping: the problem is probably the connection. */
const MAX_AUTO_SKIPS = 5;

let playCounter = 0;

export default function Dashboard() {
  const [view, setView] = useState<CategoryId>("style");
  const [tag, setTag] = useState("");
  /** "" means every channel. */
  const [channel, setChannel] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  /** True: the player fills the stage. False: you're browsing and it shrinks to the corner. */
  const [stage, setStage] = useState(true);
  const [playing, setPlaying] = useState<Playing | null>(null);
  const [theater, setTheater] = useState(false);
  const [favorites, setFavorites] = useState(false);
  const [modal, setModal] = useState<"add" | "settings" | null>(null);
  const [quick, setQuick] = useStored("quick-break", false);
  const [channelMode, setChannelMode] = useStored("channel-mode", true);
  const [templates, setTemplates] = useStored("embed-templates", DEFAULT_TEMPLATES);
  const [version, setVersion] = useState(0);
  const [notice, setNotice] = useState("");
  const [failures, setFailures] = useState(0);
  /** Something is actually moving on screen. Embeds can't tell us, so they never count. */
  const [rolling, setRolling] = useState(false);
  const player = useRef<PlayerHandle>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  /** Guards against a slow request overriding a newer choice. */
  const request = useRef(0);

  const catalog = view === "movies";
  const searching = query !== "";
  const canChannel = !!viewById(view).channelMode;

  // What the visible list shows. A search looks across the whole library.
  const filters = useMemo<ItemFilters>(
    () =>
      searching && !catalog
        ? { q: query, quick, favorites }
        : { category: view, tag: tag || undefined, channel: channel || undefined, q: query || undefined, quick, favorites },
    [view, tag, channel, query, searching, catalog, quick, favorites],
  );
  const filtersKey = JSON.stringify(filters);

  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const playItem = useCallback((item: Item, index: number, from: ItemFilters, startFraction?: number) => {
    request.current++;
    setPlaying({ kind: "item", item, index, filters: from, startFraction, playId: ++playCounter });
  }, []);

  /** A deliberate choice: also brings the player to the front. */
  const choose = useCallback(
    (item: Item, index: number, from: ItemFilters) => {
      setFailures(0);
      playItem(item, index, from);
      setStage(true);
    },
    [playItem],
  );

  // Something on screen from the first moment: a different video every time the app opens.
  useEffect(() => {
    const mine = request.current;
    const from: ItemFilters = { category: "style", quick: false, favorites: false };
    const last = localStorage.getItem("last-opened") ?? "";
    api<{ item: Item | null; index: number }>(itemsUrl(from, { random: 1, exclude: last })).then(
      ({ item, index }) => {
        if (mine !== request.current || !item) return;
        localStorage.setItem("last-opened", item.id);
        playItem(item, index, from);
      },
      (err: Error) => setNotice(err.message),
    );
  }, [playItem]);

  /** Moves `delta` places through a list, wrapping at the ends. */
  const step = useCallback(
    async (delta: number, within?: ItemFilters) => {
      if (playing?.kind === "title") {
        if (playing.title.mediaType !== "tv") return;
        setPlaying({ ...playing, episode: Math.max(1, playing.episode + delta), playId: ++playCounter });
        return;
      }
      const from = within ?? filters;
      const mine = ++request.current;
      try {
        const { total } = await api<ItemPage>(itemsUrl(from, { limit: 0 }));
        if (!total || mine !== request.current) return;
        const same = playing && JSON.stringify(playing.filters) === JSON.stringify(from);
        const position = same ? playing.index + delta : delta > 0 ? 0 : total - 1;
        const index = ((position % total) + total) % total;
        const { items } = await api<ItemPage>(itemsUrl(from, { offset: index, limit: 1 }));
        if (items[0] && mine === request.current) playItem(items[0], index, from);
      } catch (err) {
        setNotice((err as Error).message);
      }
    },
    [playing, filters, playItem],
  );

  /** Channel surf: a random programme, joined somewhere in the middle. */
  const surf = useCallback(async (from: ItemFilters) => {
    const mine = ++request.current;
    try {
      const exclude = playing?.kind === "item" ? playing.item.id : "";
      const { item, index } = await api<{ item: Item | null; index: number }>(itemsUrl(from, { random: 1, exclude }));
      if (mine !== request.current) return;
      if (!item) return setNotice("Nothing to tune into with these filters.");
      setFailures(0);
      playItem(item, index, from, 0.05 + Math.random() * 0.65);
      setStage(true);
    } catch (err) {
      setNotice((err as Error).message);
    }
  }, [playing, playItem]);

  const tuneIn = useCallback(() => surf(filters), [surf, filters]);

  const navigate = (next: CategoryId, nextTag: string) => {
    setView(next);
    setTag(nextTag);
    setChannel("");
    setSearch("");
    setQuery("");
    setTheater(false);
    setStage(next !== "movies");
  };

  const updateSearch = (value: string) => {
    setSearch(value);
    setTheater(false);
    if (value.trim()) setStage(false);
    else {
      setQuery("");
      setStage(!catalog);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (modal || e.metaKey || e.ctrlKey || e.altKey || document.querySelector("dialog[open]")) return;
      if (target.closest?.("input, textarea, select, [contenteditable=true]")) return;
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const actions: Record<string, () => void> = {
        ArrowUp: () => step(-1),
        ArrowDown: () => step(1),
        ArrowLeft: () => player.current?.seek(-5),
        ArrowRight: () => player.current?.seek(5),
        j: () => player.current?.seek(-10),
        l: () => player.current?.seek(10),
        " ": () => player.current?.togglePlay(),
        s: tuneIn,
        t: () => {
          if (!playing) return;
          setStage(true);
          setTheater((v) => !v);
        },
        m: () => player.current?.toggleMute(),
        f: () => player.current?.toggleFullscreen(),
        Escape: () => setTheater(false),
        "/": () => {
          setTheater(false);
          // The header may have been hidden until this render.
          requestAnimationFrame(() => searchRef.current?.focus());
        },
      };
      if (!actions[key]) return;
      e.preventDefault();
      // Holding a seek key keeps seeking; the rest act once per press.
      if (!e.repeat || ["ArrowLeft", "ArrowRight", "j", "l"].includes(key)) actions[key]();
    };
    // Capture, so a focused <video> doesn't also treat the arrows as volume.
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [modal, step, tuneIn, playing]);

  // Clicking inside the YouTube iframe would swallow the shortcuts, so hand focus back.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const onBlur = () => {
      timer = setTimeout(() => {
        const active = document.activeElement;
        if (active instanceof HTMLIFrameElement && active.src.includes("youtube")) {
          active.blur();
          window.focus();
        }
      }, 150);
    };
    window.addEventListener("blur", onBlur);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 7000);
    return () => clearTimeout(timer);
  }, [notice]);

  const onNow = playing?.kind === "item" ? playing.item.title : playing?.title.title;
  useRemote(rolling ? onNow : undefined, (command) => {
    if (command === "open") {
      setStage(true);
      setTheater(false);
      if (!playing) tuneIn();
    }
    if (command === "tune") tuneIn();
    if (command === "break") {
      navigate("breaks", "");
      surf({ category: "breaks", quick: true, favorites: false });
    }
  });

  const item = playing?.kind === "item" ? playing.item : undefined;
  const title = playing?.kind === "title" ? playing : undefined;
  const embedUrl = title
    ? fillTemplate(title.title.mediaType === "tv" ? templates.tv : templates.movie, {
        id: title.title.tmdbId,
        imdb: title.title.imdbId,
        season: title.season,
        episode: title.episode,
      })
    : null;

  const source: Source | null = item
    ? { ...item, key: item.id }
    : title
      ? {
          key: `tmdb-${title.title.mediaType}-${title.title.tmdbId}-${embedUrl}`,
          title: title.title.title,
          type: "iframe",
          url: embedUrl ?? "",
          isLive: false,
          sandbox: title.sandbox,
        }
      : null;

  const patch = async (changes: Record<string, unknown>) => {
    if (!item) return;
    try {
      const updated = await api<Item>(`/api/items/${encodeURIComponent(item.id)}`, { method: "PATCH", body: JSON.stringify(changes) });
      setPlaying((p) => (p?.kind === "item" && p.item.id === updated.id ? { ...p, item: updated } : p));
      // The row updates in place; only a favorites-only list has to reload.
      if ("favorite" in changes && favorites) setVersion((v) => v + 1);
    } catch (err) {
      setNotice((err as Error).message);
    }
  };

  const advance = channelMode && !!item && !!viewById(item.category).channelMode;

  const listVisible = stage && !theater;
  /** On a phone held sideways, everything but the video gets out of the way. */
  const videoOnly = stage && source ? "phone-landscape:hidden" : "";

  return (
    <main className="flex h-dvh flex-col overflow-hidden md:flex-row">
      <div className={theater ? "hidden" : `contents ${videoOnly}`}>
        <Sidebar view={view} tag={tag} onSelect={navigate} onAdd={() => setModal("add")} onSettings={() => setModal("settings")} />
      </div>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className={`flex flex-wrap items-center gap-2 border-b border-zinc-800 px-4 py-2 ${theater ? "hidden" : videoOnly}`}>
          {!stage && !catalog && playing && (
            <button onClick={() => setStage(true)} className={`${ghostButton} flex items-center gap-2`}>
              <ArrowLeft className="size-3.5" /> Player
            </button>
          )}
          {stage && (catalog || searching) && (
            <button onClick={() => setStage(false)} className={`${ghostButton} flex items-center gap-2`}>
              <ArrowLeft className="size-3.5" /> {searching ? "Results" : "Catalog"}
            </button>
          )}
          <label className="max-md:-order-2 flex min-w-40 flex-1 items-center gap-2 border border-zinc-800 px-3 focus-within:border-zinc-100 max-md:basis-3/5 sm:max-w-sm">
            <Search className="size-3.5 text-zinc-500" />
            <input
              ref={searchRef}
              value={search}
              onChange={(e) => updateSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Escape" && e.currentTarget.blur()}
              placeholder={catalog ? "SEARCH FILMS, SHOWS, ANIME  [/]" : "SEARCH LIBRARY  [/]"}
              aria-label="Search"
              className="w-full bg-transparent py-1.5 text-sm outline-none! placeholder:font-mono placeholder:text-[11px] placeholder:tracking-wider placeholder:text-zinc-600"
            />
            {search && (
              <button onClick={() => updateSearch("")} aria-label="Clear search">
                <X className="size-3.5 text-zinc-500" />
              </button>
            )}
          </label>
          {!catalog && !searching && <ChannelSelect key={`${view}-${tag}-${version}`} view={view} tag={tag} value={channel} onChange={(next) => { setChannel(next); setStage(false); }} />}
          <div className="ml-auto flex flex-wrap items-center gap-2 max-md:contents">
            <IconButton label="Show favorites only" pressed={favorites} onClick={() => setFavorites(!favorites)}>
              <Star className={`size-4 ${favorites ? "fill-signal text-signal" : ""}`} />
            </IconButton>
            <Toggle on={quick} onClick={() => setQuick(!quick)} title="Only show things under 20 minutes">
              <Timer className="size-3.5" /> Under 20 min
            </Toggle>
            {!catalog && (
              <button onClick={tuneIn} title="Jump into something random, mid-broadcast (S)" className={`${primaryButton} flex items-center gap-2 max-md:-order-1`}>
                <Shuffle className="size-3.5" /> Tune In
              </button>
            )}
          </div>
        </header>

        {notice && (
          <p role="status" className="label border-b border-zinc-800 border-l-4 border-l-signal px-4 py-2 text-zinc-100">{notice}</p>
        )}

        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          {!stage &&
            (catalog ? (
              <Catalog
                key={`catalog-${version}`}
                query={query}
                tag={tag}
                quick={quick}
                favorites={favorites}
                onTag={setTag}
                onPlayItem={choose}
                onPlayTitle={(result, season, episode) => {
                  request.current++;
                  setPlaying({ kind: "title", title: result, season, episode, sandbox: true, playId: ++playCounter });
                  setStage(true);
                }}
              />
            ) : (
              <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col pb-4">
                <ItemList key={`${filtersKey}-${version}`} filters={filters} current={item} onSelect={(i, n) => choose(i, n, filters)} empty="Nothing matches." />
              </div>
            ))}

          <Player
            ref={player}
            source={source}
            playId={playing?.playId ?? 0}
            startFraction={playing?.startFraction}
            mini={!stage}
            theater={theater}
            autoSkip={advance && failures <= MAX_AUTO_SKIPS}
            subtitle={
              item ? (
                <>
                  {[item.channel, viewById(item.category).tags.find((t) => t.id === item.tag)?.label].filter(Boolean).join(" · ")}
                  {item.type === "iframe" && !item.sandbox && <span className="text-caution"> · sandbox off</span>}
                  {advance && <span> · auto next</span>}
                </>
              ) : title ? (
                [title.title.year, title.title.mediaType === "tv" ? `S${title.season} E${title.episode}` : "Movie", title.title.imdbId].filter(Boolean).join(" · ")
              ) : null
            }
            extra={
              title?.title.mediaType === "tv" && (
                <Episodes
                  key={title.title.tmdbId}
                  tmdbId={title.title.tmdbId}
                  season={title.season}
                  episode={title.episode}
                  onChange={(season, episode) => setPlaying({ ...title, season, episode, playId: ++playCounter })}
                />
              )
            }
            notice={
              title && !embedUrl ? (
                <>
                  <p className="max-w-sm text-sm text-zinc-300">
                    Set a {title.title.mediaType === "tv" ? "TV" : "movie"} embed template to play TMDB titles.
                  </p>
                  <button onClick={() => setModal("settings")} className={primaryButton}>Open Settings</button>
                </>
              ) : undefined
            }
            favorite={item?.favorite}
            onFavorite={item ? () => patch({ favorite: !item.favorite }) : undefined}
            onToggleProxy={item ? () => patch({ useProxy: !item.useProxy }) : undefined}
            onToggleSandbox={
              item ? () => patch({ sandbox: !item.sandbox }) : title ? () => setPlaying({ ...title, sandbox: !title.sandbox }) : undefined
            }
            onDelete={
              item
                ? async () => {
                    try {
                      await api(`/api/items/${encodeURIComponent(item.id)}`, { method: "DELETE" });
                      setPlaying(null);
                      setTheater(false);
                      setVersion((v) => v + 1);
                    } catch (err) {
                      setNotice((err as Error).message);
                    }
                  }
                : undefined
            }
            onPrevious={playing?.kind === "item" ? () => step(-1, playing.filters) : undefined}
            onNext={playing?.kind === "item" ? () => step(1, playing.filters) : undefined}
            autoNext={channelMode}
            onToggleAutoNext={canChannel ? () => setChannelMode(!channelMode) : undefined}
            onEnded={() => advance && playing?.kind === "item" && step(1, playing.filters)}
            onFailed={() => setFailures((n) => n + 1)}
            onPlaying={() => setFailures(0)}
            onPlayState={setRolling}
            onDuration={(seconds) => item && !item.durationSeconds && patch({ durationSeconds: seconds })}
            onToggleTheater={() => setTheater((v) => !v)}
            onExpand={() => setStage(true)}
            onClose={() => {
              request.current++;
              setPlaying(null);
            }}
          />

          {listVisible && (
            <aside aria-label="Channels" className="flex min-h-0 w-full flex-col border-t border-zinc-800 max-md:flex-1 md:h-[40%] md:shrink-0 lg:h-auto lg:w-96 lg:border-t-0 lg:border-l phone-landscape:hidden">
              <ItemList
                key={`${filtersKey}-${version}`}
                filters={filters}
                current={item}
                onSelect={(i, n) => choose(i, n, filters)}
                empty={
                  quick || favorites
                    ? "Nothing matches these filters."
                    : viewById(view).group === "Tech" || view === "culture"
                      ? "This catalog couldn’t be downloaded. Check your connection, then use Settings → Refresh."
                      : "Nothing here yet. Use Add content."
                }
              />
            </aside>
          )}
        </div>
      </div>

      {modal === "add" && (
        <ImportModal
          category={view}
          tag={tag}
          onClose={() => setModal(null)}
          onAdded={async (added) => {
            setModal(null);
            navigate(added.category, added.tag);
            setFavorites(false);
            setQuick(false);
            setVersion((v) => v + 1);
            setNotice(added.message);
            try {
              const first = await api<Item>(`/api/items/${encodeURIComponent(added.id)}`);
              choose(first, 0, { category: added.category, tag: added.tag, quick: false, favorites: false });
            } catch (err) {
              setNotice((err as Error).message);
            }
          }}
        />
      )}
      {modal === "settings" && (
        <SettingsModal templates={templates} onSave={setTemplates} onLibraryChange={() => setVersion((v) => v + 1)} onClose={() => setModal(null)} />
      )}
    </main>
  );
}
