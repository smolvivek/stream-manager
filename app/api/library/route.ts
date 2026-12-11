import { VIEWS } from "@/lib/catalog";
import { autoIngest } from "@/lib/ingest";
import { listItems } from "@/lib/items";

export const dynamic = "force-dynamic";

/**
 * The catalog's shape, for clients that are not the web UI — the Android TV app reads this so
 * new sections, channels and sources appear there without shipping a new APK.
 */
export async function GET() {
  autoIngest();
  return Response.json({
    app: "uhf-tv",
    version: 1,
    sections: VIEWS.map((v) => ({
      id: v.id,
      label: v.label,
      group: v.group ?? null,
      channelMode: Boolean(v.channelMode),
      tags: v.tags.map((t) => ({ id: t.id, label: t.label })),
      count: listItems({ category: v.id }, 0, 0).total,
    })),
  });
}
