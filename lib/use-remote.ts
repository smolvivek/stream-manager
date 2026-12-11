"use client";

import { useCallback, useEffect, useRef } from "react";
import { api } from "./api";
import type { Command } from "./remote";

const send = (title: string | undefined) =>
  api<{ command: Command | null }>("/api/now", { method: "POST", body: JSON.stringify({ title }) });

/** Tells the server what's playing, and acts on commands from Lulu. */
export function useRemote(title: string | undefined, onCommand: (command: Command) => void) {
  const latest = useRef({ title, onCommand });
  useEffect(() => {
    latest.current = { title, onCommand };
  });
  const checkIn = useCallback(() => {
    send(latest.current.title).then(
      ({ command }) => command && latest.current.onCommand(command),
      () => {},
    );
  }, []);
  // Straight away when playback starts or stops, and regularly in between.
  useEffect(checkIn, [title, checkIn]);
  useEffect(() => {
    const timer = setInterval(checkIn, 3000);
    const bye = () => navigator.sendBeacon("/api/now", JSON.stringify({ closed: true }));
    window.addEventListener("pagehide", bye);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pagehide", bye);
    };
  }, [checkIn]);
}
