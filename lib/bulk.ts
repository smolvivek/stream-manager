import { isHttpUrl, parseStreamInput } from "./validate";

/** "https://…/Some_Cartoon_512kb.mp4" → "Some Cartoon" */
function titleFromUrl(url: string) {
  try {
    const parts = new URL(url).pathname.split("/").filter(Boolean);
    const name = decodeURIComponent(parts.at(-1) ?? new URL(url).hostname);
    return name.replace(/\.\w{2,4}$/, "").replace(/_512kb$/i, "").replace(/[_+]+/g, " ").trim() || url;
  } catch {
    return url;
  }
}

/**
 * Accepts a JSON array (of URLs, or objects with url/title/type/duration), or plain text
 * with one entry per line: `URL`, `Title | URL` or `Title, URL`.
 */
export function parseBulk(input: string): { entries: Record<string, unknown>[]; error?: string } {
  const text = input.trim();
  if (text.startsWith("[") || text.startsWith("{")) {
    try {
      const data = JSON.parse(text);
      const list = Array.isArray(data) ? data : (data.items ?? data.streams);
      if (!Array.isArray(list)) return { entries: [], error: "JSON must be an array, or have an items array." };
      return {
        entries: list.map((entry) => {
          const object = typeof entry === "string" ? { url: entry } : { ...entry };
          return { ...object, title: object.title || titleFromUrl(String(object.url ?? "")) };
        }),
      };
    } catch (error) {
      return { entries: [], error: `Invalid JSON: ${(error as Error).message}` };
    }
  }
  const entries = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => {
      const start = line.search(/https?:\/\//i);
      const url = start >= 0 ? line.slice(start).trim() : line;
      const label = start > 0 ? line.slice(0, start).replace(/[|,\t\s-]+$/, "") : "";
      return { url, title: label || titleFromUrl(url) };
    });
  return { entries };
}

export function validateBulk(entries: Record<string, unknown>[], target: { category: string; tag: string }) {
  const valid = [];
  let skipped = 0;
  for (const entry of entries) {
    const parsed = parseStreamInput({ ...entry, ...target });
    if (typeof parsed === "string" || (parsed.type !== "youtube" && !isHttpUrl(parsed.url))) skipped++;
    else valid.push(parsed);
  }
  return { valid, skipped };
}
