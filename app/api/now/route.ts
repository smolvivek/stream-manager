import { checkIn, goodbye, nowPlaying } from "@/lib/remote";

export const dynamic = "force-dynamic";

/** What's on, for Lulu. */
export async function GET() {
  return Response.json({ playing: nowPlaying() });
}

/** The dashboard's check-in: { title } of what's playing, if anything. Answers with any waiting command. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (body?.closed === true) {
    goodbye();
    return Response.json({ command: null });
  }
  const title = typeof body?.title === "string" ? body.title.slice(0, 200) : undefined;
  return Response.json({ command: checkIn(title) ?? null });
}
