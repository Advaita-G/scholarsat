import "server-only";
import { NextResponse } from "next/server";

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status });
export const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

const hits = new Map<string, { n: number; reset: number }>();
let sweepAt = 0;
/** Tiny in-memory rate limiter (single server). Returns true if allowed. */
export function rateLimit(key: string, max: number, windowMs: number) {
  const now = Date.now();
  if (now >= sweepAt) {
    for (const [expiredKey, hit] of hits) if (hit.reset <= now) hits.delete(expiredKey);
    sweepAt = now + 60_000;
  }
  const h = hits.get(key);
  if (!h || h.reset <= now) {
    hits.set(key, { n: 1, reset: now + windowMs });
    return true;
  }
  h.n++;
  return h.n <= max;
}

export function clientIp(req: Request) {
  // Production runs Caddy directly in front of the app (deploy/Caddyfile). Caddy replaces inbound forwarding
  // headers with the peer address, so the first x-forwarded-for value is the real client. A CDN in front of
  // Caddy needs Caddy's trusted_proxies setting, or every visitor would share the CDN edge address.
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

/** Signed-in students get their own budget. Anonymous visitors share one per network, so it is larger: a
 * classroom behind one school address must not run out during normal practice. */
const PRACTICE_LIMITS = { user: 120, network: 600 };

export function practiceRateLimited(req: Request, userId?: number) {
  const allowed = userId !== undefined
    ? rateLimit("practice:user:" + userId, PRACTICE_LIMITS.user, 60_000)
    : rateLimit("practice:ip:" + clientIp(req), PRACTICE_LIMITS.network, 60_000);
  if (allowed) return null;
  return NextResponse.json({ error: "Too many practice requests. Wait a minute and try again." }, {
    status: 429,
    headers: { "Retry-After": "60", "Cache-Control": "private, no-store" },
  });
}
