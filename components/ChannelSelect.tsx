"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { itemsUrl } from "@/lib/items-url";
import type { CategoryId } from "@/lib/types";

/** Narrows a view to one YouTube channel. Hidden where there is nothing to choose between. */
export default function ChannelSelect({ view, tag, value, onChange }: {
  view: CategoryId;
  tag: string;
  value: string;
  onChange: (channel: string) => void;
}) {
  const [channels, setChannels] = useState<string[]>([]);

  useEffect(() => {
    let live = true;
    api<string[]>(itemsUrl({ category: view, tag: tag || undefined }, { channels: 1 })).then(
      (found) => live && setChannels(found),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [view, tag]);

  if (channels.length < 2) return null;
  return (
    <select
      aria-label="Channel"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="label max-w-52 min-w-0 max-md:flex-[1_0_8rem] border border-zinc-800 bg-zinc-950 px-2 py-2 text-zinc-300 outline-none focus:border-zinc-100"
    >
      <option value="">All channels ({channels.length})</option>
      {channels.map((name) => (
        <option key={name} value={name}>{name}</option>
      ))}
    </select>
  );
}
