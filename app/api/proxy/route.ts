import { BlockedUrlError, UpstreamError, fetchUpstream } from "@/lib/fetch-upstream";
import { rewriteManifest } from "@/lib/proxy-url";
import { isHttpUrl } from "@/lib/validate";

export const dynamic = "force-dynamic";

const DEFAULT_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
const MAX_MANIFEST_BYTES = 10 * 1024 * 1024;

// Proxied content is served from this app's origin, so never let it run as a page.
const SAFETY_HEADERS = {
  "Content-Security-Policy": "sandbox",
  "X-Content-Type-Options": "nosniff",
};

const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const target = query.get("url") ?? "";
  const referer = query.get("referer") ?? undefined;
  const userAgent = query.get("ua") ?? undefined;
  if (!isHttpUrl(target)) return fail("Missing or invalid url parameter.", 400);

  const headers: Record<string, string> = {
    "User-Agent": userAgent || DEFAULT_UA,
    "Accept-Encoding": "identity",
    Accept: "*/*",
  };
  const range = request.headers.get("range");
  if (range) headers.Range = range;
  if (referer) headers.Referer = referer;

  // The timeout covers connecting only; long segment or file downloads keep going.
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), 20000);
  let upstream: Response;
  let finalUrl: URL;
  try {
    ({ response: upstream, url: finalUrl } = await fetchUpstream(target, {
      headers,
      signal: AbortSignal.any([request.signal, timeout.signal]),
    }));
  } catch (error) {
    // A URL that points back at this machine, or at the metadata service, is the caller's mistake.
    if (error instanceof BlockedUrlError) return fail(error.message, 400);
    if (!(error instanceof UpstreamError)) return fail("Upstream request failed.", 502);
    return fail(error.message, 502);
  } finally {
    clearTimeout(timer);
  }

  const contentType = upstream.headers.get("content-type") ?? "application/octet-stream";
  const out = new Headers({ ...SAFETY_HEADERS, "Content-Type": contentType, "Cache-Control": "no-store" });
  for (const name of ["accept-ranges", "content-range", "content-length"]) {
    const value = upstream.headers.get(name);
    if (value) out.set(name, value);
  }
  if (!upstream.ok || !upstream.body) {
    await upstream.body?.cancel();
    return fail(`Upstream answered ${upstream.status}.`, upstream.ok ? 502 : upstream.status);
  }

  // Sniff the first bytes: manifests are often served with the wrong content type.
  const reader = upstream.body.getReader();
  const first = await reader.read();
  const head = first.value ? new TextDecoder().decode(first.value.slice(0, 16)) : "";
  const isManifest =
    /mpegurl/i.test(contentType) || head.replace(/^﻿/, "").startsWith("#EXTM3U");

  if (isManifest && upstream.status === 200) {
    const chunks: Uint8Array[] = first.value ? [first.value] : [];
    let size = first.value?.length ?? 0;
    while (!first.done) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > MAX_MANIFEST_BYTES) {
        await reader.cancel();
        return fail("Manifest too large.", 502);
      }
      chunks.push(value);
    }
    const body = rewriteManifest(Buffer.concat(chunks).toString("utf8"), finalUrl.toString(), {
      referer,
      userAgent,
    });
    out.set("Content-Type", "application/vnd.apple.mpegurl");
    out.delete("content-length");
    out.delete("accept-ranges");
    return new Response(body, { headers: out });
  }

  let pendingFirst = true;
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const chunk = pendingFirst ? first : await reader.read();
      pendingFirst = false;
      if (chunk.done) controller.close();
      else controller.enqueue(chunk.value);
    },
    cancel: (reason) => reader.cancel(reason),
  });
  return new Response(stream, { status: upstream.status, headers: out });
}
