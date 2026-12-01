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
  // Caddy replaces inbound forwarding headers with the peer address by default.
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

export function practiceRateLimited(req: Request) {
  if (rateLimit("practice:" + clientIp(req), 120, 60_000)) return null;
  return NextResponse.json({ error: "Too many practice requests. Wait a minute and try again." }, {
    status: 429,
    headers: { "Retry-After": "60", "Cache-Control": "private, no-store" },
  });
}
