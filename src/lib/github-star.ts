import "server-only";
import { STAR_REPO } from "./star-gate";

export const CALLBACK = "/api/github/star/callback";

export function starUrl(req: Request, path: string) {
  return new URL(path, process.env.SITE_URL || req.url);
}

export function starConfig() {
  const { SITE_URL, GITHUB_STAR_CLIENT_ID: clientId, GITHUB_STAR_CLIENT_SECRET: clientSecret } = process.env;
  if (!clientId || !clientSecret || !SITE_URL) return null;
  try {
    const url = new URL(SITE_URL);
    if (url.protocol !== "https:" && !(url.protocol === "http:" && ["127.0.0.1", "localhost"].includes(url.hostname))) return null;
    return { clientId, clientSecret, redirectUri: url.origin + CALLBACK };
  } catch {
    return null;
  }
}

// Never persist GitHub credentials, request write permissions or star on a student's behalf.
export async function checkStar(config: NonNullable<ReturnType<typeof starConfig>>, code: string, verifier: string) {
  const options = { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10000) } as const;
  const exchange = await fetch("https://github.com/login/oauth/access_token", {
    ...options,
    method: "POST",
    headers: { Accept: "application/json" },
    body: new URLSearchParams({
      client_id: config.clientId, client_secret: config.clientSecret,
      redirect_uri: config.redirectUri, code, code_verifier: verifier,
    }),
  });
  if (!exchange.ok) return "unavailable";
  const data = await exchange.json();
  if (typeof data.access_token !== "string" || !data.access_token) {
    return data.error === "bad_verification_code" ? "expired" : "unavailable";
  }
  const result = await fetch("https://api.github.com/user/starred/" + STAR_REPO, {
    ...options,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: "Bearer " + data.access_token,
      "User-Agent": "ScholarSAT",
    },
  });
  if (result.status === 204) return "verified";
  if (result.status === 404) return "missing";
  return "unavailable";
}
