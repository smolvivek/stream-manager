export interface ProxyHeaders {
  referer?: string;
  userAgent?: string;
}

export function proxyUrl(url: string, { referer, userAgent }: ProxyHeaders = {}): string {
  const params = new URLSearchParams({ url });
  if (referer) params.set("referer", referer);
  if (userAgent) params.set("ua", userAgent);
  return `/api/proxy?${params}`;
}

/** Points every child URI in an HLS manifest back through the proxy. */
export function rewriteManifest(text: string, baseUrl: string, headers: ProxyHeaders): string {
  const wrap = (uri: string) => {
    try {
      const url = new URL(uri, baseUrl);
      if (url.protocol !== "http:" && url.protocol !== "https:") return uri; // data:, skd:
      return proxyUrl(url.href, headers);
    } catch {
      return uri;
    }
  };

  return text
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;
      if (!trimmed.startsWith("#")) return wrap(trimmed);
      return line.replace(/URI="([^"]+)"/g, (_, uri) => `URI="${wrap(uri)}"`);
    })
    .join("\n");
}
