export interface M3UEntry {
  title: string;
  url: string;
  category: string;
  logo?: string;
  tvgId?: string;
  referer?: string;
  userAgent?: string;
}

/** True for an HLS media/master playlist, which is one stream rather than a channel list. */
export function isHlsManifest(text: string): boolean {
  return /^#EXT-X-(TARGETDURATION|STREAM-INF|MEDIA-SEQUENCE)/m.test(text);
}

function parseExtinf(line: string) {
  // The title follows the first comma that is not inside a quoted attribute.
  let quoted = false;
  let comma = -1;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '"') quoted = !quoted;
    else if (line[i] === "," && !quoted) {
      comma = i;
      break;
    }
  }
  const head = comma === -1 ? line : line.slice(0, comma);
  const title = comma === -1 ? "" : line.slice(comma + 1).trim();
  const attrs: Record<string, string> = {};
  for (const match of head.matchAll(/([\w-]+)="([^"]*)"/g)) {
    attrs[match[1].toLowerCase()] = match[2].trim();
  }
  return { title, attrs };
}

function resolveHttp(value: string, base?: string): string | undefined {
  try {
    const url = new URL(value, base);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : undefined;
  } catch {
    return undefined;
  }
}

export function parseM3U(text: string, baseUrl?: string): M3UEntry[] {
  const entries: M3UEntry[] = [];
  let pending: Partial<M3UEntry> | null = null;
  let group = "";

  for (const raw of text.replace(/^﻿/, "").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;

    if (line.startsWith("#EXTINF:")) {
      const { title, attrs } = parseExtinf(line);
      pending = {
        title: title || attrs["tvg-name"],
        category: attrs["group-title"]?.split(";")[0],
        tvgId: attrs["tvg-id"],
        logo: attrs["tvg-logo"] ? resolveHttp(attrs["tvg-logo"], baseUrl) : undefined,
        referer: attrs["http-referrer"],
        userAgent: attrs["http-user-agent"],
      };
    } else if (line.startsWith("#EXTGRP:")) {
      group = line.slice(8).trim();
    } else if (line.startsWith("#EXTVLCOPT:") && pending) {
      const [key, ...rest] = line.slice(11).split("=");
      const value = rest.join("=").trim();
      if (key === "http-referrer") pending.referer = value;
      if (key === "http-user-agent") pending.userAgent = value;
    } else if (!line.startsWith("#")) {
      const url = resolveHttp(line, baseUrl);
      if (url && pending) {
        entries.push({
          url,
          title: pending.title || new URL(url).hostname,
          category: pending.category || group || "Uncategorized",
          logo: pending.logo,
          tvgId: pending.tvgId || undefined,
          referer: pending.referer || undefined,
          userAgent: pending.userAgent || undefined,
        });
      }
      pending = null;
      group = "";
    }
  }
  return entries;
}
