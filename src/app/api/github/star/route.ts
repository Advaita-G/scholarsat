import { NextResponse } from "next/server";
import { getSessionToken, getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { newPkce } from "@/lib/google";
import { rateLimit } from "@/lib/http";
import { starConfig, starUrl } from "@/lib/github-star";
import { STAR_STEP, starRequired, studyDestination } from "@/lib/star-gate";

export async function GET(req: Request) {
  const next = studyDestination(new URL(req.url).searchParams.get("next"));
  if (!starRequired()) return NextResponse.redirect(starUrl(req, next));
  const user = await getUser();
  const session = await getSessionToken();
  const query = new URLSearchParams({ next });
  if (!user || !session) return NextResponse.redirect(starUrl(req, "/login?" + query));
  const config = starConfig();
  if (!config || !rateLimit("github:" + user.id, 20, 15 * 60_000)) {
    return NextResponse.redirect(starUrl(req, STAR_STEP + "?" + query + "&error=" + (config ? "rate" : "unavailable")));
  }
  const { state, verifier, challenge } = newPkce();
  db.prepare("DELETE FROM star_checks WHERE expires_at <= ?").run(Date.now());
  db.prepare(`INSERT OR REPLACE INTO star_checks (session_token, state, verifier, destination, expires_at)
    VALUES (?, ?, ?, ?, ?)`).run(session, state, verifier, next, Date.now() + 600_000);

  const url = new URL("https://github.com/login/oauth/authorize");
  url.search = new URLSearchParams({
    client_id: config.clientId, redirect_uri: config.redirectUri, state,
    code_challenge: challenge, code_challenge_method: "S256",
  }).toString();
  return NextResponse.redirect(url, { headers: { "Cache-Control": "no-store" } });
}
