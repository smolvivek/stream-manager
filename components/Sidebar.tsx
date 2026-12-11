"use client";

import { ArrowUpRight, Bot, Clapperboard, Code, Coffee, DraftingCompass, Drama, Dumbbell, Flag, FlaskConical, Gamepad2, Landmark, Laugh, Music, Newspaper, Plus, Settings, Shirt, Trophy, Tv, Watch, Waves, Wrench, type LucideIcon } from "lucide-react";
import { VIEWS, viewById } from "@/lib/catalog";
import type { CategoryId } from "@/lib/types";
import Mark from "./Mark";
import { IconButton, ghostButton } from "./ui";

const ICONS: Record<CategoryId, LucideIcon> = {
  style: Shirt,
  gear: Watch,
  design: DraftingCompass,
  motorsport: Flag,
  training: Dumbbell,
  making: Wrench,
  science: FlaskConical,
  code: Code,
  ai: Bot,
  games: Gamepad2,
  ideas: Landmark,
  culture: Drama,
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
    <nav aria-label="Library" className="flex w-full shrink-0 flex-wrap border-b border-zinc-800/80 md:w-60 md:flex-col md:flex-nowrap md:border-r md:border-b-0">
      <div className="border-b border-zinc-800 px-4 pt-4 pb-3 max-md:hidden">
        <div className="flex items-center gap-3">
          <Mark className="h-8 w-10" />
          <span className="text-4xl leading-none font-bold tracking-tighter text-zinc-50">
            UHF <span className="text-xl font-semibold tracking-tight text-zinc-500">TV</span>
          </span>
        </div>
      </div>
      {/* A sideways strip on phones, a column everywhere else. */}
      <ul className="no-scrollbar min-h-0 min-w-0 flex-1 max-md:flex max-md:overflow-x-auto md:overflow-y-auto">
        {VIEWS.map((v, n) => {
          const Icon = ICONS[v.id];
          const active = v.id === view;
          return (
            <li key={v.id} className="border-zinc-800 max-md:shrink-0 max-md:border-r md:border-b">
              {v.group && v.group !== VIEWS[n - 1]?.group && (
                <div className="label border-b border-zinc-800 px-4 pt-4 pb-1.5 text-signal max-md:hidden">{v.group}</div>
              )}
              <button
                onClick={() => onSelect(v.id, "")}
                aria-current={active ? "page" : undefined}
                className={`label flex w-full items-center gap-3 px-4 py-2.5 text-left whitespace-nowrap transition-colors max-md:h-12 ${
                  active ? "bg-zinc-50 text-zinc-950" : "text-zinc-300 hover:bg-zinc-900"
                }`}
              >
                <span className="flex-1">{v.label}</span>
                <Icon className="size-3.5 shrink-0 max-md:hidden" />
              </button>
              {active && v.tags.length > 1 && (
                <ul className="py-1 max-md:hidden">
                  {[{ id: "", label: "All", hint: undefined }, ...v.tags].map((t) => (
                    <li key={t.id}>
                      <button
                        onClick={() => onSelect(v.id, t.id)}
                        aria-pressed={tag === t.id}
                        title={t.hint}
                        className={`w-full border-l-4 py-1.5 pr-3 pl-6 text-left text-xs transition-colors ${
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
        <li className="border-zinc-800 max-md:shrink-0 md:border-b">
          <a
            href="https://lulu-fm.vercel.app"
            target="_blank"
            rel="noopener noreferrer"
            className="label flex w-full items-center gap-3 px-4 py-2.5 whitespace-nowrap text-zinc-300 transition-colors hover:bg-zinc-900 max-md:h-12"
          >
            <span className="flex-1">Music · Lulu-fm</span>
            <Music className="size-3.5 shrink-0 max-md:hidden" />
            <ArrowUpRight className="size-3.5 shrink-0" />
          </a>
        </li>
      </ul>
      <div className="flex items-center gap-2 border-zinc-800 max-md:border-l max-md:px-2 md:border-t md:p-3">
        <button onClick={onAdd} aria-label="Add content" className={`${ghostButton} flex items-center justify-center gap-2 max-md:px-2 md:flex-1`}>
          <Plus className="size-4" /> <span className="max-md:hidden">Add content</span>
        </button>
        <IconButton label="Settings" onClick={onSettings}>
          <Settings className="size-4" />
        </IconButton>
      </div>
      {viewById(view).tags.length > 1 && (
        <ul className="no-scrollbar flex w-full overflow-x-auto border-t border-zinc-800 px-2 md:hidden">
          {[{ id: "", label: "All" }, ...viewById(view).tags].map((t) => (
            <li key={t.id} className="shrink-0">
              <button
                onClick={() => onSelect(view, t.id)}
                aria-pressed={tag === t.id}
                className={`border-b-2 px-2.5 py-2 text-xs whitespace-nowrap ${tag === t.id ? "border-signal text-zinc-50" : "border-transparent text-zinc-500"}`}
              >
                {t.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </nav>
  );
}
