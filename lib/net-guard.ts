/**
 * Which addresses the proxy is allowed to reach, in plain string arithmetic so both the server and
 * the browser side can use it.
 *
 * The proxy fetches whatever URL it is handed, so it must not become a way to reach this machine or
 * the cloud's metadata service: `127.0.0.1`, `169.254.169.254`, and their many spellings — decimal,
 * IPv4-mapped IPv6, a hostname that resolves to one of them. Private LAN ranges stay allowed on
 * purpose: an IPTV playlist on the local network is a normal source.
 */

const BLOCKED_HOSTS = new Set(["metadata.google.internal", "metadata.goog", "instance-data"]);

/** Hostnames that are refused whatever they resolve to. */
export function isBlockedHost(host: string): boolean {
  const name = host.trim().toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (!name) return true;
  if (BLOCKED_HOSTS.has(name)) return true;
  return name === "localhost" || name.endsWith(".localhost");
}

function isBlockedV4(address: string): boolean {
  const parts = address.split(".");
  if (parts.length !== 4 || !parts.every((p) => /^\d{1,3}$/.test(p) && Number(p) <= 255)) return false;
  const [a, b] = parts.map(Number);
  if (a === 0 || a === 127) return true; // this host, this network
  if (a === 169 && b === 254) return true; // link-local, cloud metadata
  return a >= 224; // multicast and broadcast
}

/** The eight hextets of an IPv6 address, or null when it cannot be read. */
function expandV6(address: string): number[] | null {
  const halves = address.split("::");
  if (halves.length > 2) return null;
  const toHextets = (part: string) => (part ? part.split(":").map((h) => parseInt(h, 16)) : []);
  if (halves.length === 2) {
    const head = toHextets(halves[0]);
    const tail = toHextets(halves[1]);
    const fill = 8 - head.length - tail.length;
    if (fill < 0) return null;
    return [...head, ...Array<number>(fill).fill(0), ...tail];
  }
  const groups = toHextets(halves[0]);
  return groups.length === 8 ? groups : null;
}

function isBlockedV6(address: string): boolean {
  const groups = expandV6(address);
  if (!groups || groups.some((g) => Number.isNaN(g))) return false;
  const zeroThrough = (upTo: number) => groups.slice(0, upTo).every((g) => g === 0);
  // ::ffff:127.0.0.1 and ::ffff:7f00:1 are the same address as 127.0.0.1.
  if (zeroThrough(5) && groups[5] === 0xffff) {
    const v4 = `${groups[6] >> 8}.${groups[6] & 0xff}.${groups[7] >> 8}.${groups[7] & 0xff}`;
    return isBlockedV4(v4);
  }
  if (groups.every((g) => g === 0)) return true; // ::
  if (zeroThrough(7) && groups[7] === 1) return true; // ::1
  if (groups[0] === 0xfd00 && groups[1] === 0x0ec2) return true; // fd00:ec2::/32, AWS metadata
  return (groups[0] & 0xffc0) === 0xfe80; // fe80::/10, link-local
}

/** True for loopback, link-local, multicast, and anything else the proxy must not fetch. */
export function isBlockedAddress(value: string): boolean {
  const address = value.trim().replace(/^\[|\]$/g, "").split("%")[0].toLowerCase();
  return address.includes(":") ? isBlockedV6(address) : isBlockedV4(address);
}

export const isIpLiteral = (host: string): boolean => /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":");

/**
 * The cheap half of the check: the shape of the URL and the names that are refused outright. A
 * hostname is only really cleared once it is resolved — lib/fetch-upstream.ts does that before it
 * connects, and connects to the address it checked.
 */
export function isFetchableUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (!["http:", "https:"].includes(url.protocol)) return false;
  if (url.username || url.password) return false;
  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (isBlockedHost(host)) return false;
  return !(isIpLiteral(host) && isBlockedAddress(host));
}
