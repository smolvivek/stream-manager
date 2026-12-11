"use client";

import { ArrowUpRight, Clapperboard, Coffee, DraftingCompass, Dumbbell, Flag, Laugh, Music, Newspaper, Plus, Settings, Shirt, Trophy, Tv, Watch, Waves } from "lucide-react";
import { VIEWS } from "@/lib/catalog";
import type { CategoryId } from "@/lib/types";
import { IconButton, ghostButton } from "./ui";

const ICONS = {
  style: Shirt,
  gear: Watch,
  design: DraftingCompass,
  motorsport: Flag,
  training: Dumbbell,
  cartoons: Tv,
  comedy: Laugh,
  sports: Trophy,
  news: Newspaper,
  movies: Clapperboard,
  breaks: Coffee,
  ambient: Waves,
};

export default function Sidebar({ view, tag, onSelect, onAdd, onSettings }: {
  view: CategoryId;
  /** "" means All. */
  tag: string;
  onSelect: (view: CategoryId, tag: string) => void;
  onAdd: () => void;
  onSettings: () => void;
}) {
  return (
    <nav aria-label="Library" className="flex max-h-[38dvh] w-full shrink-0 flex-col border-b border-zinc-800/80 md:max-h-none md:w-60 md:border-r md:border-b-0">
      <div className="border-b border-zinc-800 px-4 pt-4 pb-3 max-md:hidden">
        <div className="mb-3 h-1 w-8 bg-signal" />
        <div className="text-2xl leading-[0.95] font-bold tracking-tighter text-zinc-50 uppercase">
          Stream
          <br />
          Manager
        </div>
        <div className="label mt-2 text-zinc-500">Local feed console</div>
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto">
        {VIEWS.map((v, n) => {
          const Icon = ICONS[v.id];
          const active = v.id === view;
          return (
            <li key={v.id} className="border-b border-zinc-800">
              {v.group && v.group !== VIEWS[n - 1]?.group && (
                <div className="label border-b border-zinc-800 px-4 pt-4 pb-1.5 text-signal">{v.group}</div>
              )}
              <button
                onClick={() => onSelect(v.id, "")}
                aria-current={active ? "page" : undefined}
                className={`label flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors ${
                  active ? "bg-zinc-50 text-zinc-950" : "text-zinc-300 hover:bg-zinc-900"
                }`}
              >
                <span className={active ? "text-zinc-950" : "text-zinc-600"}>{String(n + 1).padStart(2, "0")}</span>
                <span className="flex-1">{v.label}</span>
                <Icon className="size-3.5 shrink-0" />
              </button>
              {active && (
                <ul className="py-1">
                  {[{ id: "", label: "All", hint: undefined }, ...v.tags].map((t) => (
                    <li key={t.id}>
                      <button
                        onClick={() => onSelect(v.id, t.id)}
                        aria-pressed={tag === t.id}
                        title={t.hint}
                        className={`w-full border-l-4 py-1.5 pr-3 pl-9 text-left text-xs transition-colors ${
                          tag === t.id ? "border-signal text-zinc-50" : "border-transparent text-zinc-500 hover:text-zinc-200"
                        }`}
                      >
                        {t.label}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
        <li className="border-b border-zinc-800">
          <a
            href="https://lulu-fm.vercel.app"
            target="_blank"
            rel="noopener noreferrer"
            className="label flex w-full items-center gap-3 px-4 py-2.5 text-zinc-300 transition-colors hover:bg-zinc-900"
          >
            <Music className="size-3.5 shrink-0 text-zinc-600" />
            <span className="flex-1">Music · Lulu-fm</span>
            <ArrowUpRight className="size-3.5 shrink-0" />
          </a>
        </li>
      </ul>
      <div className="flex items-center gap-2 border-t border-zinc-800 p-3">
        <button onClick={onAdd} className={`${ghostButton} flex flex-1 items-center justify-center gap-2`}>
          <Plus className="size-4" /> Add content
        </button>
        <IconButton label="Settings" onClick={onSettings}>
          <Settings className="size-4" />
        </IconButton>
      </div>
    </nav>
  );
}
