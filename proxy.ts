import { NextResponse, type NextRequest } from "next/server";

// Next.js request guard (unrelated to /api/proxy). The API answers this machine, plus any hostname
// listed in UHF_ALLOWED_HOSTS: foreign Host headers (DNS rebinding) and requests other websites
// make from your browser are refused.
//
// UHF_ALLOWED_HOSTS="*" accepts any Host header, for a network you trust. There is no login, so a
// listed name is the check that keeps another site's page out.
const extraHosts = (process.env.UHF_ALLOWED_HOSTS ?? "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);
const ALLOW_ANY_HOST = extraHosts.includes("*");
const ALLOWED_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", ...extraHosts]);

export function proxy(request: NextRequest) {
  const host = (request.headers.get("host") ?? "").replace(/:\d+$/, "");
  // Another website's page, asking this server for its data.
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return NextResponse.json({ error: "This API only answers its own pages." }, { status: 403 });
  }
  // A hostname nobody listed, which is how DNS rebinding is stopped. Say which name to add.
  if (!ALLOW_ANY_HOST && !ALLOWED_HOSTS.has(host)) {
    return NextResponse.json(
      { error: `The API does not answer to "${host}". Add it to UHF_ALLOWED_HOSTS, for example UHF_ALLOWED_HOSTS=${host}` },
      { status: 403 },
    );
  }
  return NextResponse.next();
}

export const config = { matcher: "/api/:path*" };
