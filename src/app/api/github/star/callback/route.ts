import { NextResponse } from "next/server";
import { getSessionToken } from "@/lib/auth";
import { db } from "@/lib/db";
import { checkStar, starConfig, starUrl } from "@/lib/github-star";
import { STAR_STEP, starRequired } from "@/lib/star-gate";

export async function GET(req: Request) {
  const go = (path: string) => NextResponse.redirect(starUrl(req, path), {
    headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
  if (!starRequired()) return go("/dashboard");
  const session = await getSessionToken();
  if (!session) return go("/login?next=/onboarding/star");
  const params = new URL(req.url).searchParams;
  // Consume the challenge once, and only for the session that started it.
  const pending = db.prepare(`DELETE FROM star_checks WHERE session_token = ? AND state = ?
    AND expires_at > ? AND session_token IN (SELECT token FROM sessions WHERE token = ? AND expires_at > ?)
    RETURNING verifier, destination`).get(session, params.get("state"), Date.now(), session, Date.now()) as
    { verifier: string; destination: string } | undefined;
  if (!pending) return go(STAR_STEP + "?error=expired");
  const fail = (error: string) => go(STAR_STEP + "?" + new URLSearchParams({ error, next: pending.destination }));
  if (params.get("error") === "access_denied") return fail("cancelled");
  const config = starConfig();
  const code = params.get("code");
  if (!config || !code) return fail("unavailable");
  const result = await checkStar(config, code, pending.verifier).catch(() => "unavailable");
  if (result !== "verified") return fail(result);
  const saved = db.prepare(`UPDATE users SET github_star_verified_at = ?
    WHERE id = (SELECT user_id FROM sessions WHERE token = ? AND expires_at > ?)`).run(Date.now(), session, Date.now());
  return saved.changes ? go(pending.destination) : go("/login?next=/onboarding/star");
}
