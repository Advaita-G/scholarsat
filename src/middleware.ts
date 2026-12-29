import { NextResponse, type NextRequest } from "next/server";
import { AI_CRAWLER_AGENT } from "@/lib/ai-crawlers";
import { db } from "@/lib/db";
import { SESSION_COOKIE } from "@/lib/session-cookie";
import { STAR_STEP, starRequired, studyDestination } from "@/lib/star-gate";

const privateHeaders = { "Cache-Control": "private, no-store" };
const crawlerPaths = /^\/(?:$|(?:practice|vocab|daily|sat|api\/(?:q|vocab))(?:\/|$)|(?:tutor|api\/attempt|api\/offline-pack)$)/;
// Keep sign-in, account deletion, plan setup and the verification flow reachable.
const publicApi = /^\/api\/(?:auth\/|github\/star(?:\/callback)?$|(?:settings|onboarding|health)$)/;

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (crawlerPaths.test(pathname) && AI_CRAWLER_AGENT.test(request.headers.get("user-agent") ?? "")) {
    return new Response("Automated access is restricted.", { status: 403, headers: privateHeaders });
  }
  if (!starRequired() || pathname === "/" || publicApi.test(pathname)) return NextResponse.next();

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const user = token && db.prepare(
    `SELECT u.github_star_verified_at AS verified FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token = ? AND s.expires_at > ?`,
  ).get(token, Date.now()) as { verified: number | null } | undefined;
  if (user && user.verified) return NextResponse.next();
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: user ? "Verify your GitHub star first." : "Sign in first." },
      { status: user ? 403 : 401, headers: privateHeaders });
  }
  const target = new URL(process.env.SITE_URL || request.url);
  target.pathname = user ? STAR_STEP : "/signup";
  target.search = new URLSearchParams({ next: studyDestination(pathname + search) }).toString();
  return NextResponse.redirect(target, { headers: privateHeaders });
}

export const config = {
  runtime: "nodejs",
  matcher: ["/", "/api/:path*", "/admin/:path*", "/class/:path*", "/daily/:path*", "/dashboard/:path*",
    "/diagnostics/:path*", "/offline/:path*", "/practice/:path*", "/resources/:path*", "/review/:path*",
    "/sat/:path*", "/squads/:path*", "/tests/:path*", "/together/:path*", "/tutor/:path*", "/vocab/:path*"],
};
