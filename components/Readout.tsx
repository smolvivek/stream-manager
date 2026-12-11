"use client";

import { useEffect, useState } from "react";
import { viewById, VIEWS } from "@/lib/catalog";
import type { CategoryId } from "@/lib/types";

/** The status line across the top: where you are, whether anything is moving, and the time. */
export default function Readout({ view, tag, onAir }: { view: CategoryId; tag: string; onAir: boolean }) {
  // Empty on the server, so the first render matches whatever the browser's clock says.
  const [time, setTime] = useState("");
  useEffect(() => {
    const tick = () => setTime(new Date().toLocaleTimeString("en-GB"));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);

  const current = viewById(view);
  const section = String(VIEWS.findIndex((v) => v.id === view) + 1).padStart(2, "0");

  return (
    <div className="label flex items-stretch border-b border-zinc-800 whitespace-nowrap text-zinc-500">
      <div className="min-w-0 flex-1 truncate px-4 py-2 text-zinc-100">
        {section} / {current.label} / {current.tags.find((t) => t.id === tag)?.label ?? "All"}
      </div>
      <div className="flex items-center gap-2 border-l border-zinc-800 px-4">
        <span className={`size-2 ${onAir ? "bg-signal" : "bg-zinc-700"}`} />
        {onAir ? "On air" : "Standby"}
      </div>
      <div className="flex w-24 items-center justify-center border-l border-zinc-800 text-zinc-300 max-sm:hidden">{time}</div>
    </div>
  );
}
