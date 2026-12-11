import { isCategory, validTag } from "./catalog";
import type { NewItem } from "./db";
import { resolveEmbed } from "./embed-links";
import { STREAM_TYPES, type CategoryId, type StreamType } from "./types";
import { youtubeId, youtubeWatchUrl } from "./youtube";

export function isHttpUrl(value: string): boolean {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

const METADATA_HOSTS = new Set(["metadata.google.internal", "metadata.goog", "instance-data"]);

/**
 * The proxy fetches whatever URL it is handed, so it must not be a way to reach loopback or
 * link-local addresses — cloud metadata (169.254.169.254) above all. Private LAN ranges stay
 * allowed on purpose: an IPTV playlist on the local network is a normal source.
 */
export function isProxyableUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (!["http:", "https:"].includes(url.protocol)) return false;

  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (METADATA_HOSTS.has(host)) return false;
  if (host === "localhost" || host.endsWith(".localhost")) return false;
  if (host === "::1" || host === "::") return false;
  if (host.startsWith("fe80:") || host.startsWith("fd00:ec2")) return false;

  const v4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    if (a === 0 || a === 127) return false; // this host, this network
    if (a === 169 && b === 254) return false; // link-local, cloud metadata
  }
  return true;
}

export const text = (value: unknown, max = 500) => (typeof value === "string" ? value.trim().slice(0, max) : "");

export const fail = (error: string, status = 400) => Response.json({ error }, { status });

export function destination(body: Record<string, unknown>): { category: CategoryId; tag: string } {
  const category = isCategory(body.category) ? body.category : "news";
  return { category, tag: validTag(category, body.tag) };
}

export function guessType(url: string): StreamType {
  if (youtubeId(url)) return "youtube";
  const path = isHttpUrl(url) ? new URL(url).pathname : "";
  if (/\.m3u8?$/i.test(path)) return "hls";
  if (/\.(mp4|m4v|webm|ogv|mov)$/i.test(path)) return "mp4";
  return "iframe";
}

/** Validates user input for one stream. Returns an error message on failure. */
export function parseStreamInput(body: Record<string, unknown>): Omit<NewItem, "id" | "sortOrder"> | string {
  const title = text(body.title, 200);
  const raw = text(body.url, 4000);
  const referer = text(body.referer, 2000);
  const userAgent = text(body.userAgent);
  const embed = resolveEmbed(raw);
  // A recognised share link only works as its embed player, whatever type was picked.
  const type = embed ? "iframe" : (STREAM_TYPES.find((t) => t === body.type) ?? (body.type ? null : guessType(raw)));
  if (!type) return "Stream type must be hls, mp4, youtube or iframe.";
  if (!title) return "Title is required.";
  const video = type === "youtube" ? youtubeId(raw) : undefined;
  if (type === "youtube" && !video) return "Enter a YouTube video URL or its 11-character id.";
  if (!video && !isHttpUrl(raw)) return "URL must start with http:// or https://";
  if (referer && !isHttpUrl(referer)) return "Referer must be a full http(s) URL.";
  const direct = type === "hls" || type === "mp4";
  const duration = Number(body.durationSeconds ?? body.duration);
  return {
    ...destination(body),
    source: "user",
    title,
    type,
    url: video ? youtubeWatchUrl(video) : (embed ?? raw),
    youtubeId: video,
    durationSeconds: Number.isFinite(duration) && duration > 0 ? Math.round(duration) : undefined,
    useProxy: direct && Boolean(body.useProxy || referer || userAgent),
    referer: referer || undefined,
    userAgent: userAgent || undefined,
  };
}
