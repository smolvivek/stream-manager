import type { LookupAddress } from "node:dns";
import dns from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import { Readable } from "node:stream";
import { isBlockedAddress, isBlockedHost, isIpLiteral } from "./net-guard";

/**
 * Fetches an upstream stream for /api/proxy, refusing the addresses the proxy exists to stay away
 * from.
 *
 * Two things a plain `fetch` cannot do:
 *
 * - **Redirects.** Its default follows them, and only the first URL was checked, so a public URL
 *   answering `302 → http://169.254.169.254/` used to fetch the metadata service. Each hop is
 *   checked here, and five is the limit.
 * - **Names.** `127.0.0.1.nip.io` reads like a public name and resolves to this machine. Every
 *   address a name resolves to is checked, and the connection is pinned to the one checked, so DNS
 *   cannot answer differently between the check and the request.
 */
export class BlockedUrlError extends Error {}

/** A name that did not resolve, a connection that failed, too many hops: the caller's 502. */
export class UpstreamError extends Error {}

const MAX_REDIRECTS = 5;

const HEADER_ALLOW = [
  "content-type",
  "content-length",
  "content-range",
  "accept-ranges",
  "cache-control",
  "etag",
  "last-modified",
];

interface Pinned {
  address: string;
  family: number;
}

async function pin(url: URL): Promise<Pinned> {
  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (isBlockedHost(host)) throw new BlockedUrlError(`${host} is not fetchable.`);
  if (isIpLiteral(host)) {
    if (isBlockedAddress(host)) throw new BlockedUrlError(`${host} is not fetchable.`);
    return { address: host, family: host.includes(":") ? 6 : 4 };
  }
  let addresses: LookupAddress[];
  try {
    addresses = await dns.lookup(host, { all: true, verbatim: true });
  } catch {
    throw new UpstreamError(`Could not resolve ${host}.`);
  }
  if (!addresses.length) throw new UpstreamError(`Could not resolve ${host}.`);
  for (const { address } of addresses) {
    if (isBlockedAddress(address)) {
      throw new BlockedUrlError(`${host} resolves to ${address}, which is not fetchable.`);
    }
  }
  return { address: addresses[0].address, family: addresses[0].family };
}

function requestOnce(url: URL, pinned: Pinned, headers: Record<string, string>, signal?: AbortSignal) {
  const secure = url.protocol === "https:";
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const options: https.RequestOptions = {
    protocol: url.protocol,
    hostname: host,
    port: url.port || (secure ? 443 : 80),
    path: `${url.pathname}${url.search}`,
    method: "GET",
    headers,
    signal,
    // The certificate belongs to the name that was asked for, not to the address behind it.
    servername: secure ? host : undefined,
    // Connect to the address that was checked instead of asking DNS again. Node asks with
    // `{ all: true }` and expects the array form back.
    lookup: ((_hostname: string, options: { all?: boolean }, callback: (...args: unknown[]) => void) => {
      if (options?.all) callback(null, [{ address: pinned.address, family: pinned.family }]);
      else callback(null, pinned.address, pinned.family);
    }) as unknown as https.RequestOptions["lookup"],
  };
  return new Promise<http.IncomingMessage>((resolve, reject) => {
    const request = (secure ? https : http).request(options, resolve);
    request.on("error", reject);
    request.end();
  });
}

/**
 * GETs `target`, following redirects only after checking each one. Returns the response with its
 * body still unread, and the address it finally came from — the base for relative URLs a manifest
 * may contain.
 */
export async function fetchUpstream(
  target: string,
  { headers, signal }: { headers: Record<string, string>; signal?: AbortSignal },
): Promise<{ response: Response; url: URL }> {
  let current: URL;
  try {
    current = new URL(target);
  } catch {
    throw new BlockedUrlError("Missing or invalid url parameter.");
  }

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!["http:", "https:"].includes(current.protocol)) {
      throw new BlockedUrlError("Only http and https URLs can be fetched.");
    }
    const pinned = await pin(current);
    let incoming: http.IncomingMessage;
    try {
      incoming = await requestOnce(current, pinned, headers, signal);
    } catch (error) {
      if (error instanceof BlockedUrlError) throw error;
      if (signal?.aborted) throw error;
      throw new UpstreamError("Upstream request failed.");
    }

    const status = incoming.statusCode ?? 502;
    const location = incoming.headers.location;
    if (status >= 300 && status < 400 && location) {
      incoming.resume(); // the body of a redirect is of no use
      let next: URL;
      try {
        next = new URL(location, current);
      } catch {
        throw new UpstreamError("Upstream redirected to an unusable address.");
      }
      current = next;
      continue;
    }

    const out = new Headers();
    for (const name of HEADER_ALLOW) {
      const value = incoming.headers[name];
      if (typeof value === "string") out.set(name, value);
    }
    const body = Readable.toWeb(incoming) as ReadableStream<Uint8Array>;
    return { response: new Response(body, { status, headers: out }), url: current };
  }

  throw new UpstreamError("Too many redirects.");
}
