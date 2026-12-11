export interface EmbedTemplates {
  movie: string;
  tv: string;
}

/** Build-time defaults from .env.local; the Settings dialog overrides them in localStorage. */
export const DEFAULT_TEMPLATES: EmbedTemplates = {
  movie: process.env.NEXT_PUBLIC_MOVIE_EMBED_TEMPLATE ?? "",
  tv: process.env.NEXT_PUBLIC_TV_EMBED_TEMPLATE ?? "",
};

export function fillTemplate(
  template: string,
  values: { id: number | string; imdb?: string; season?: number; episode?: number },
): string | null {
  const url = template.trim().replace(/\{(id|imdb|season|episode)\}/g, (_, key: keyof typeof values) =>
    encodeURIComponent(String(values[key] ?? "")),
  );
  return /^https?:\/\//i.test(url) ? url : null;
}
