import { CURATION_SOURCES, autoIngest, curationStats, ingestCurations, isIngesting } from "@/lib/ingest";

export const dynamic = "force-dynamic";

export async function GET() {
  autoIngest();
  return Response.json({ stats: curationStats(), running: isIngesting() });
}

/** POST {} refreshes every catalog; POST {"source":"hackertube"} refreshes one. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const source = CURATION_SOURCES.find((s) => s === body?.source);
  const result = await ingestCurations(source ? [source] : CURATION_SOURCES, (m) =>
    console.log(`[ingest] ${m}`),
  );
  const allFailed = Object.values(result.sources).every((s) => "error" in s);
  return Response.json(result, { status: allFailed ? 502 : 200 });
}
