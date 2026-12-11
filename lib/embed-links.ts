/**
 * Turns an ordinary share link into the site's official embed player.
 * YouTube is handled separately (lib/youtube.ts). Returns undefined for anything else.
 */
export function resolveEmbed(value: string): string | undefined {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return undefined;
  }
  const host = url.hostname.replace(/^(www|m|old|new)\./, "");
  const path = url.pathname;
  let match: RegExpMatchArray | null;

  if (host === "vimeo.com") {
    // /123456, /channels/x/123456, or /123456/abcdef for unlisted videos
    match = path.match(/\/(\d{6,})(?:\/([0-9a-f]+))?\/?$/);
    if (!match) return undefined;
    const hash = match[2] ?? url.searchParams.get("h");
    return `https://player.vimeo.com/video/${match[1]}?autoplay=1${hash ? `&h=${encodeURIComponent(hash)}` : ""}`;
  }

  if (host === "dailymotion.com" || host === "dai.ly") {
    match = host === "dai.ly" ? path.match(/^\/([a-z0-9]+)/i) : path.match(/^\/(?:embed\/)?video\/([a-z0-9]+)/i);
    return match ? `https://www.dailymotion.com/embed/video/${match[1]}?autoplay=1` : undefined;
  }

  // Twitch only plays when told which site is embedding it.
  const parents = "parent=127.0.0.1&parent=localhost";
  if (host === "clips.twitch.tv") {
    match = path.match(/^\/([\w-]+)$/);
    return match && match[1] !== "embed" ? `https://clips.twitch.tv/embed?clip=${match[1]}&${parents}` : undefined;
  }
  if (host === "twitch.tv") {
    if ((match = path.match(/^\/videos\/(\d+)/))) return `https://player.twitch.tv/?video=${match[1]}&${parents}`;
    if ((match = path.match(/^\/\w+\/clip\/([\w-]+)/))) return `https://clips.twitch.tv/embed?clip=${match[1]}&${parents}`;
    match = path.match(/^\/(\w+)\/?$/);
    return match ? `https://player.twitch.tv/?channel=${match[1]}&${parents}` : undefined;
  }

  if (host === "reddit.com") {
    match = path.match(/^\/r\/(\w+)\/comments\/(\w+)/);
    return match ? `https://embed.reddit.com/r/${match[1]}/comments/${match[2]}/?theme=dark` : undefined;
  }

  if (host === "streamable.com") {
    match = path.match(/^\/(?:e\/)?([a-z0-9]+)$/i);
    return match ? `https://streamable.com/e/${match[1]}?autoplay=1` : undefined;
  }
  return undefined;
}
