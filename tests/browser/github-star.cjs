// Run only against a local test server with tests/fixtures/github.cjs preloaded.
/* eslint-disable @typescript-eslint/no-require-imports -- Resolve Playwright from NODE_PATH in the CommonJS browser runner. */
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const origin = process.env.PREVIEW_URL || "http://localhost:3876";
assert.equal(new URL(origin).hostname, "localhost");

(async () => {
  const browser = await chromium.launch({ headless: true, channel: "chrome" });
  try {
    const context = await browser.newContext({ baseURL: origin, serviceWorkers: "block", viewport: { width: 1322, height: 815 } });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await context.route("https://**", route => route.request().url().startsWith("https://github.com/")
      ? route.fulfill({ body: "Local GitHub fixture" }) : route.abort());
    const request = context.request;
    const dest = "/practice?section=math";
    const check = async (path, status) => {
      const res = await request.get(path, { maxRedirects: 0 });
      assert.equal(res.status(), status, path);
      return res.headers().location;
    };
    await check("/api/health", 200);
    await check("/api/offline-pack?section=math", 401);
    await page.goto(dest);
    await page.waitForURL("**/signup?**");
    const email = "local" + Date.now() + "@example.test";
    await page.locator('[name="name"]').fill("Sam");
    await page.locator('[name="email"]').fill(email);
    await page.locator('[name="password"]').fill("local-test-only");
    await page.locator('button[type="submit"]').click();
    await page.waitForURL("**/onboarding/star?**");
    assert.equal((await request.post("/api/onboarding", { data: { skip: true } })).status(), 200);
    for (const path of ["/practice/play", "/dashboard", "/class/ABC", "/tests", "/sat", "/daily/math", "/offline"]) {
      assert.match(await check(path, 307), /onboarding\/star/);
    }
    for (const path of ["/api/offline-pack?section=math", "/api/q/1", "/api/tests", "/api/study/tutor"]) await check(path, 403);
    await page.setViewportSize({ width: 375, height: 812 });
    const [popup] = await Promise.all([
      page.waitForEvent("popup"),
      page.getByRole("link", { name: /Open GitHub/ }).click(),
    ]);
    await popup.waitForLoadState();
    assert.equal(popup.url(), "https://github.com/Codestarters-Foundation/scholarsat");
    await popup.close();
    assert.match(await page.locator("main p").first().innerText(), /Starred/);
    const primary = page.getByRole("link", { name: "Verify my star" });
    const secondary = page.getByRole("link", { name: "Reopen GitHub" });
    assert.ok((await primary.boundingBox()).x < (await secondary.boundingBox()).x);
    await check("/api/tests", 403);
    // Stop at the first redirect, before leaving localhost.
    await page.route("**/api/github/star?**", async route => {
      const response = await route.fetch({ maxRedirects: 0 });
      const url = new URL(response.headers().location);
      assert.equal(url.origin + url.pathname, "https://github.com/login/oauth/authorize");
      const state = url.searchParams.get("state");
      await route.fulfill({ status: 307, headers: { location: "/api/github/star/callback?state=" + state + "&code=missing" } });
    });
    await primary.click();
    assert.match(await page.getByRole("alert").innerText(), /couldn’t find your star/);
    assert.equal(await page.evaluate(() => document.body.scrollWidth), 375);
    const start = "/api/github/star?next=" + encodeURIComponent(dest);
    const callback = "/api/github/star/callback";
    async function authorize(code) {
      const url = new URL(await check(start, 307));
      assert.equal(url.origin, "https://github.com");
      assert.equal(url.searchParams.get("code_challenge_method"), "S256");
      assert.equal(url.searchParams.get("redirect_uri"), origin + callback);
      const state = url.searchParams.get("state");
      const path = callback + "?state=" + state + "&" + code;
      const location = await check(path, 307);
      assert.match(await check(path, 307), /error=expired/);
      return location;
    }
    assert.match(await check(callback + "?state=invalid&code=starred", 307), /error=expired/);
    assert.match(await authorize("error=access_denied"), /error=cancelled/);
    assert.match(await authorize("code=missing"), /error=missing/);
    assert.match(await authorize("code=unavailable"), /error=unavailable/);
    await check("/api/tests", 403);
    const completed = new URL(await authorize("code=starred"));
    assert.equal(completed.pathname + completed.search, dest);
    await page.goto(completed.href);
    await page.waitForURL(origin + dest);
    await check("/api/offline-pack?section=math", 200);
    await request.post("/api/auth/logout");
    await check("/api/tests", 401);
    await request.post("/api/auth/login", { data: { email, password: "local-test-only" } });
    await check("/api/offline-pack?section=math", 200);
    assert.deepEqual(errors, []);
    console.log("Guest, account, denial, replay, GitHub errors, confirmation and return visit passed");
  } finally {
    await browser.close();
  }
})();
