import { NextResponse, type NextRequest } from "next/server";

// Next.js request guard (unrelated to /api/proxy). The API is meant for this
// machine only, plus any private hostnames listed in UHF_ALLOWED_HOSTS: reject foreign Host headers (DNS rebinding) and requests that
// other websites make from your browser.
const extraHosts = (process.env.UHF_ALLOWED_HOSTS ?? "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);
const ALLOWED_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", ...extraHosts]);

export function proxy(request: NextRequest) {
  const host = (request.headers.get("host") ?? "").replace(/:\d+$/, "");
  if (!ALLOWED_HOSTS.has(host) || request.headers.get("sec-fetch-site") === "cross-site") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return NextResponse.next();
}

export const config = { matcher: "/api/:path*" };
