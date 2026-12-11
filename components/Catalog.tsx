"use client";

import { Film, Play } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { viewById } from "@/lib/catalog";
import { formatDuration, itemsUrl } from "@/lib/items-url";
import type { Item, ItemFilters, ItemPage, TmdbFilter, TmdbResult } from "@/lib/types";
import Episodes from "./Episodes";
import { Modal, ghostButton, primaryButton } from "./ui";

interface SearchPage {
  results: TmdbResult[];
  page: number;
  totalPages: number;
}

function Poster({ result, onClick }: { result: TmdbResult; onClick: () => void }) {
  return (
    <button onClick={onClick} className="group text-left" title={result.overview}>
      <span className="flex aspect-[2/3] items-center justify-center overflow-hidden border border-zinc-800 bg-zinc-900 transition-colors group-hover:border-signal">
        {result.poster ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={result.poster} alt="" loading="lazy" className="size-full object-cover" />
        ) : (
          <Film className="size-6 text-zinc-700" />
        )}
      </span>
      <span className="mt-2 block truncate text-sm text-zinc-200">{result.title}</span>
      <span className="label block truncate text-zinc-500">
        {[result.year, result.mediaType === "tv" ? "TV" : "Movie", result.imdbId].filter(Boolean).join(" · ")}
      </span>
    </button>
  );
}

/** The free, key-less shelf: public-domain titles and anything you added to this category. */
function Shelf({ filters, onPlay }: { filters: ItemFilters; onPlay: (item: Item, index: number) => void }) {
  const [page, setPage] = useState<ItemPage | null>(null);
  useEffect(() => {
    api<ItemPage>(itemsUrl(filters, { limit: 60 })).then(setPage, () => setPage({ items: [], total: 0 }));
  }, [filters]);
  if (!page?.items.length) return null;
  return (
    <section>
      <h2 className="label mb-3 border-t border-zinc-100 pt-2 text-zinc-300">Free to watch</h2>
      <ul className="flex gap-3 overflow-x-auto pb-2">
        {page.items.map((item, i) => (
          <li key={item.id} className="w-56 shrink-0">
            <button onClick={() => onPlay(item, i)} className="flex h-full w-full items-start gap-3 border border-zinc-800 p-3 text-left transition-colors hover:border-zinc-100 hover:bg-zinc-900">
              <Play className="mt-0.5 size-3.5 shrink-0 text-zinc-500" />
              <span className="min-w-0">
                <span className="line-clamp-2 text-sm text-zinc-200">{item.title}</span>
                {!!item.durationSeconds && <span className="label mt-1 block text-zinc-500">{formatDuration(item.durationSeconds)}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Results({ query, filter, onPick }: { query: string; filter: TmdbFilter; onPick: (r: TmdbResult) => void }) {
  const [pages, setPages] = useState<SearchPage[]>([]);
  const [wanted, setWanted] = useState(1);
  const [error, setError] = useState("");

  useEffect(() => {
    let stale = false;
    api<SearchPage>(`/api/tmdb/search?${new URLSearchParams({ q: query, type: filter, page: String(wanted) })}`).then(
      (data) => !stale && setPages((p) => [...p.filter((x) => x.page !== data.page), data]),
      (err: Error) => !stale && setError(err.message),
    );
    return () => {
      stale = true;
    };
  }, [query, filter, wanted]);

  if (error) return <p role="status" className="border border-zinc-800 border-l-4 border-l-signal px-4 py-3 text-sm text-zinc-400">{error}</p>;
  const results = pages.flatMap((p) => p.results);
  const loading = pages.length < wanted;
  const more = pages.length > 0 && wanted < pages[0].totalPages;
  return (
    <>
      {!loading && !results.length && <p className="py-8 text-center text-sm text-zinc-500">Nothing found{more ? " on this page" : ""}.</p>}
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-x-4 gap-y-6">
        {results.map((r) => (
          <li key={`${r.mediaType}-${r.tmdbId}`} className="min-w-0">
            <Poster result={r} onClick={() => onPick(r)} />
          </li>
        ))}
      </ul>
      {(loading || more) && (
        <div className="flex justify-center py-4">
          <button disabled={loading} onClick={() => setWanted(wanted + 1)} className={ghostButton}>
            {loading ? "Loading…" : "Load more"}
          </button>
        </div>
      )}
    </>
  );
}

export default function Catalog({ query, tag, quick, favorites, onTag, onPlayItem, onPlayTitle }: {
  query: string;
  tag: string;
  quick: boolean;
  favorites: boolean;
  onTag: (tag: string) => void;
  onPlayItem: (item: Item, index: number, filters: ItemFilters) => void;
  onPlayTitle: (result: TmdbResult, season: number, episode: number) => void;
}) {
  const [picking, setPicking] = useState<TmdbResult | null>(null);
  const [choice, setChoice] = useState({ season: 1, episode: 1 });
  const filter = (tag || "all") as TmdbFilter;
  const filters: ItemFilters = { category: "movies", tag: tag || undefined, q: query || undefined, quick, favorites };

  return (
    <div className="min-w-0 flex-1 space-y-8 overflow-y-auto p-5 pb-60 lg:p-8 lg:pb-60">
      <div role="tablist" aria-label="Catalog filter" className="flex flex-wrap gap-1.5">
        {[{ id: "", label: "All" }, ...viewById("movies").tags].map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tag === t.id}
            onClick={() => onTag(t.id)}
            className={`label border px-3 py-2 transition-colors ${
              tag === t.id ? "border-zinc-100 bg-zinc-100 text-zinc-950" : "border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <Shelf key={JSON.stringify(filters)} filters={filters} onPlay={(item, i) => onPlayItem(item, i, filters)} />

      {!favorites && (
        <section>
          <h2 className="label mb-3 border-t border-zinc-100 pt-2 text-zinc-300">
            {query ? `TMDB results for “${query}”` : "Popular on TMDB"}
          </h2>
          {quick ? (
            <p className="text-sm text-zinc-500">“Under 20 min” is on. TMDB doesn’t list runtimes in search, so its catalog is hidden.</p>
          ) : (
            <Results
              key={`${filter}|${query}`}
              query={query}
              filter={filter}
              onPick={(r) => {
                if (r.mediaType === "movie") return onPlayTitle(r, 1, 1);
                setChoice({ season: 1, episode: 1 });
                setPicking(r);
              }}
            />
          )}
        </section>
      )}

      {picking && (
        <Modal title={picking.title} onClose={() => setPicking(null)}>
          {picking.overview && <p className="line-clamp-4 text-sm text-zinc-400">{picking.overview}</p>}
          <Episodes key={picking.tmdbId} tmdbId={picking.tmdbId} {...choice} onChange={(season, episode) => setChoice({ season, episode })} />
          <div className="flex justify-end">
            <button
              onClick={() => {
                onPlayTitle(picking, choice.season, choice.episode);
                setPicking(null);
              }}
              className={primaryButton}
            >
              Play
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
