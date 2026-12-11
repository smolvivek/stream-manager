const MAX_BYTES = 20 * 1024 * 1024;

export async function fetchText(url: string): Promise<{ text: string; finalUrl: string }> {
  const response = await fetch(url, { signal: AbortSignal.timeout(30000), cache: "no-store" });
  if (!response.ok) throw new Error(`The server answered ${response.status}.`);
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of (response.body ?? []) as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.length;
    if (size > MAX_BYTES) throw new Error("The file is larger than 20 MB.");
    chunks.push(chunk);
  }
  return { text: Buffer.concat(chunks).toString("utf8"), finalUrl: response.url };
}
