"use client";

import { useEffect } from "react";

/** Registers public/sw.js, which makes the app installable and covers a stopped server. */
export default function ServiceWorker() {
  useEffect(() => {
    navigator.serviceWorker?.register("/sw.js").catch((err) => console.warn("Service worker not registered:", err));
  }, []);
  return null;
}
