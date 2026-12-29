// For the local browser test only. The app itself always uses GitHub's HTTPS endpoints.
if (process.env.GITHUB_STAR_CLIENT_ID !== "local-fixture") throw Error("Use isolated test credentials");
const original = global.fetch;
global.fetch = async function (input, init) {
  const req = input instanceof Request ? input : null;
  const url = req?.url ?? String(input);
  if (url === "https://github.com/login/oauth/access_token") {
    const body = new URLSearchParams(req ? await req.text() : init.body);
    if (!body.get("code_verifier") || body.get("client_id") !== "local-fixture") return Response.error();
    return Response.json({ access_token: body.get("code") });
  }
  if (url.startsWith("https://api.github.com/")) {
    if (url !== "https://api.github.com/user/starred/Codestarters-Foundation/scholarsat" ||
        (req?.method || init.method || "GET") !== "GET") throw Error("Unexpected GitHub call");
    const token = new Headers(req?.headers || init.headers).get("authorization");
    return new Response(null, { status: token === "Bearer starred" ? 204 : token === "Bearer missing" ? 404 : 503 });
  }
  return original(input, init);
};
