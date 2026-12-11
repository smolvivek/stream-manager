"use client";

import { X } from "lucide-react";
import { useEffect, useRef } from "react";

export const inputClass =
  "w-full border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none placeholder:text-zinc-600 focus:border-zinc-100";
export const primaryButton =
  "label border border-signal bg-signal px-4 py-2 font-semibold text-zinc-950 hover:border-zinc-50 hover:bg-zinc-50 disabled:opacity-50";
export const ghostButton =
  "label border border-zinc-700 px-3 py-2 text-zinc-200 hover:border-zinc-100 disabled:opacity-50";

export function IconButton({ label, pressed, onClick, children }: {
  label: string;
  pressed?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={`border p-2 transition-colors hover:border-zinc-100 hover:text-zinc-50 ${
        pressed ? "border-zinc-100 text-zinc-50" : "border-transparent text-zinc-400"
      }`}
    >
      {children}
    </button>
  );
}

/** A header toggle: filled when on. */
export function Toggle({ on, onClick, title, children }: {
  on: boolean;
  onClick: () => void;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-pressed={on}
      onClick={onClick}
      className={`label flex shrink-0 items-center gap-2 border px-3 py-2 whitespace-nowrap transition-colors ${
        on ? "border-zinc-100 bg-zinc-100 text-zinc-950" : "border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
      }`}
    >
      {children}
    </button>
  );
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="label block text-zinc-500">{label}</span>
      {children}
    </label>
  );
}

/** Native <dialog> gives focus trapping and Escape handling for free. */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || dialog.open) return;
    dialog.showModal();
    // showModal() focuses the close button; start in the first field instead.
    dialog.querySelector<HTMLElement>("input, textarea, select")?.focus();
  }, []);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-label={title}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(34rem,calc(100vw-2rem))] border border-zinc-100 bg-zinc-950 p-0 text-zinc-200 backdrop:bg-black/80"
    >
      <div className="space-y-5 p-6">
        <div className="flex items-start justify-between gap-4 border-t-4 border-signal pt-3">
          <h2 className="text-2xl leading-none font-semibold tracking-tight text-zinc-50">{title}</h2>
          <IconButton label="Close" onClick={onClose}>
            <X className="size-4" />
          </IconButton>
        </div>
        {children}
      </div>
    </dialog>
  );
}
