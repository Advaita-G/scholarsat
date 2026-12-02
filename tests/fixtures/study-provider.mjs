// Preloaded only in the isolated localhost integration test process.
import { generateKeyPairSync, sign, createHash } from "node:crypto";
import assert from "node:assert/strict";
const { privateKey, publicKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
});
const original = globalThis.fetch;
const encode = (value) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");
globalThis.fetch = async (input, init) => {
  const request = new Request(input, init);
  const url = new URL(request.url);
  if (url.hostname === "auth.openai.com") {
    if (url.pathname.endsWith("jwks.json"))
      return Response.json({
        keys: [
          {
            ...publicKey.export({ format: "jwk" }),
            kid: "fixture",
            alg: "RS256",
            use: "sig",
          },
        ],
      });
    assert.equal(url.pathname, "/api/accounts/oauth/token");
    const fields = new URLSearchParams(await request.text());
    const [nonce, challenge] = fields.get("code").split(".");
    assert.equal(
      createHash("sha256")
        .update(fields.get("code_verifier"))
        .digest("base64url"),
      challenge,
    );
    const claims = {
      iss: url.origin,
      sub: "fixture",
      aud: fields.get("client_id"),
      nonce,
      exp: Math.floor(Date.now() / 1000) + 600,
    };
    const body =
      encode({ alg: "RS256", kid: "fixture" }) + "." + encode(claims);
    return Response.json({
      id_token:
        body +
        "." +
        sign("RSA-SHA256", Buffer.from(body), privateKey).toString("base64url"),
      access_token: "test-plan",
      scope: "resource.invoke chatgpt.tokens.use.direct",
      expires_in: 600,
    });
  }
  if (url.hostname === "api.openai.com") {
    const token = request.headers.get("authorization");
    if (url.pathname.endsWith("/models")) {
      assert.equal(token, "Bearer test-plan");
      return Response.json({
        models: [{ visibility: "list", slug: "fixture-sol" }],
      });
    }
    assert.equal(url.pathname, "/v1/responses");
    if (!["Bearer test-plan", "Bearer test-key"].includes(token))
      return new Response(null, { status: 401 });
    const body = await request.json();
    assert.equal(body.store, false);
    assert.equal(body.stream, true);
    assert.equal(
      body.model,
      token === "Bearer test-plan" ? "fixture-sol" : "gpt-4.1-mini",
    );
    if (body.input[0].content.includes("teach by drawing")) {
      assert.match(body.input[0].content,/Correct answer:/);
      const content = body.input[0].content;
      // Earlier work is context for the full lesson, never a follow-up question.
      const withWork = content.includes("Student’s earlier reasoning:") && !content.includes("Prior lesson shown to the student");
      const text = JSON.stringify({steps:[{say:withWork ? "Start from your subtraction step." : "Check the constant term first.",marks:[],board:["x = 8"]}]});
      // Hitting the output cap ends the stream as response.incomplete; the route must still return the text.
      const type = content.includes("Cap this reply") ? "response.incomplete" : "response.completed";
      return new Response("data: "+JSON.stringify({type,response:{output:[{content:[{type:"output_text",text}]}]}})+"\n\n");
    }
    if (body.input[0].content.includes("Give one short hint")) {
      assert.doesNotMatch(body.input[0].content, /"explanation":|"answer":/);
      const text = body.input[0].content.includes(JSON.stringify({ studentWork: "I subtracted 3x on the left side." }))
        ? "Apply the same operation to both sides." : "Fixture hint.";
      return new Response("data: " + JSON.stringify({ type: "response.completed", response: { output: [{ content: [{ type: "output_text", text }] }] } }) + "\n\n");
    }
    assert.match(body.input[0].content, /provisional|Words in Context|Linear equations in one variable/);
    return new Response(
      'data: {"type":"response.completed","response":{"output":[{"content":[{"type":"output_text","text":"Fixture explanation."}]}]}}\n\n',
    );
  }
  return original(input, init);
};
