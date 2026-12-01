// Run against a hosted-mode production preview with a disposable database and the study provider fixture.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- Playwright lives in the shared browser cache.
const { chromium } = require("playwright");

async function run() {
  const assert = await import("node:assert/strict");
  const fs = await import("node:fs");
  const path = await import("node:path");
  const baseURL = process.env.LAUNCH_TEST_URL;
  if (!baseURL || !/^http:\/\/127\.0\.0\.1:\d+$/.test(baseURL)) throw new Error("Set LAUNCH_TEST_URL to the isolated local preview.");
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const context = await browser.newContext({ baseURL, timezoneId: "America/Los_Angeles", reducedMotion: "reduce" });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.setDefaultTimeout(12_000);
  page.setDefaultNavigationTimeout(30_000);

  try {
    await page.goto("/signup");
    const signup = [
      page.getByLabel("First name"),
      page.getByLabel("Email"),
      page.locator('input[name="password"]'),
      page.getByRole("button", { name: "Show password" }),
      page.getByRole("button", { name: "Create free account", exact: true }),
      page.getByRole("link", { name: "Log in", exact: true }),
    ];
    await signup[0].focus();
    for (const control of signup.slice(1)) {
      await page.keyboard.press("Tab");
      assert.ok(await control.evaluate((element) => document.activeElement === element));
    }
    for (const control of signup.slice(0, -1).reverse()) {
      await page.keyboard.press("Shift+Tab");
      assert.ok(await control.evaluate((element) => document.activeElement === element));
    }

    await page.goto("/tutor");
    const connection = page.getByLabel("Connection", { exact: true });
    assert.equal(await connection.inputValue(), "key");
    assert.equal(await connection.locator('option[value="plan"]').count(), 0);
    let aiRequests = 0;
    page.on("request", (request) => { if (request.url().endsWith("/api/study/tutor")) aiRequests++; });
    await page.getByRole("link", { name: "Go to AI hint" }).click();
    assert.equal(aiRequests, 0);
    await page.getByLabel("OpenAI API key", { exact: true }).fill("invalid");
    await page.getByRole("button", { name: "Use this key" }).click();
    await page.getByRole("button", { name: "Give me a hint" }).click();
    await page.getByRole("alert").filter({ hasText: "OpenAI declined" }).waitFor();
    await page.getByRole("button", { name: "Remove key" }).click();
    await page.getByLabel("OpenAI API key", { exact: true }).fill("test-key");
    await page.getByRole("button", { name: "Use this key" }).click();
    await page.getByRole("button", { name: "Give me a hint" }).click();
    await page.getByText("Fixture hint.", { exact: true }).waitFor();
    await page.getByRole("link", { name: "Math", exact: true }).click();
    await page.getByRole("heading", { name: "Linear equations in one variable" }).waitFor();
    await page.getByLabel("Your answer").fill("8");
    await page.getByRole("button", { name: "Check answer" }).click();
    await page.getByRole("button", { name: "Explain this answer" }).click();
    await page.getByText("Fixture explanation.", { exact: true }).waitFor();
    assert.equal(aiRequests, 3);

    await page.getByRole("button", { name: "Remove key" }).click();
    await page.goto("/practice/play?ids=m56bc0dd7,r5f0e707a");
    await page.getByLabel("Your answer").fill("8");
    await page.getByRole("button", { name: "Check", exact: true }).click();
    await page.getByRole("button", { name: "Annotated AI lesson" }).click();
    const tray = page.getByRole("region", { name: "Tutor", exact: true });
    await tray.getByLabel("OpenAI API key", { exact: true }).fill("test-key");
    assert.equal(aiRequests, 3, "Typing a key must not send requests");
    await tray.getByRole("button", { name: "Use this key" }).click();
    await tray.getByText("Check the constant term first.").waitFor();

    const user = { name: "Alexandra Rivera-Wiśniewska", email: `launch-${Date.now()}@example.invalid`, password: "isolated-preview-fixture" };
    assert.equal((await context.request.post("/api/auth/signup", { data: user })).status(), 200);
    assert.equal((await context.request.post("/api/onboarding", { data: { skip: true } })).status(), 200);
    const day = Math.floor(Date.now() / 86400000);
    for (const endpoint of ["/api/daily", "/api/daily/answer"]) {
      assert.equal((await context.request.post(endpoint, { data: { section: "math", choice: "D", day: day - 1 } })).status(), 409);
      assert.equal((await context.request.post(endpoint, { data: { section: "math", choice: "D" } })).status(), 400);
    }

    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto("/diagnostics");
    const math = page.getByRole("region", { name: "Math daily question", exact: true });
    assert.ok(await math.getByRole("button", { name: "Submit answer" }).isDisabled());
    const firstChoice = math.getByRole("radio").first();
    await firstChoice.focus();
    await firstChoice.press("Space");
    assert.ok(await firstChoice.isChecked());
    await page.route("**/api/daily/answer", (route) => route.abort("failed"), { times: 1 });
    await math.getByRole("button", { name: "Submit answer" }).click();
    await math.getByRole("alert").waitFor();
    assert.ok(await firstChoice.isChecked());
    await math.getByRole("button", { name: "Submit answer" }).click();
    await math.getByText(/The answer is [A-D]/).waitFor();
    const emptyBar = math.getByRole("img", { name: /^0 percent of/ }).first();
    assert.equal(await emptyBar.locator("[style]").evaluate((bar) => bar.getBoundingClientRect().width), 0);
    const vote = await context.request.post("/api/daily/answer", { data: { section: "math", choice: "B", day } });
    assert.equal((await vote.json()).poll.mine, "A");
    await page.reload();
    await math.getByText(/The answer is [A-D]/).waitFor();
    await page.getByRole("button", { name: "Reading and Writing", exact: true }).click();
    const reading = page.getByRole("region", { name: "Reading and Writing daily question" });
    assert.equal(await reading.getByText(/The answer is [A-D]/).count(), 0);
    await reading.locator("fieldset label").first().click();
    await reading.getByRole("button", { name: "Submit answer" }).click();
    await reading.getByText(/The answer is [A-D]/).waitFor();

    // The full page still keeps the poll-only contract. A failed vote allows another attempt.
    await page.goto("/daily/math");
    await page.getByText(/You picked A/).waitFor();
    assert.equal(await page.getByText(/The answer is [A-D]/).count(), 0);
    assert.equal(await page.getByText(/You picked A/).count(), 1);

    const bank = JSON.parse(fs.readFileSync(path.join(__dirname, "../../src/data/questions.json"), "utf8"));
    for (const section of ["math", "rw"]) {
      const exercise = bank.find((question) => question.collection === "skill-workshop" && question.section === section);
      assert.equal((await context.request.post("/api/attempt", { data: { id: exercise.id, response: exercise.answer } })).status(), 200);
    }
    const bookmarkedId = bank.find((question) => question.section === "math").id;
    for (let retry = 0; retry < 2; retry++) {
      const save = await context.request.post("/api/bookmark", { data: { id: bookmarkedId, bookmarked: true } });
      assert.deepEqual(await save.json(), { bookmarked: true });
    }

    await page.goto("/diagnostics");
    await page.getByText("Math: 1 | Reading & Writing: 1").waitFor();
    const openCalculator = page.getByRole("button", { name: "Score calculator", exact: true });
    await openCalculator.click();
    const calculator = page.getByRole("dialog", { name: "Score Calculator" });
    await calculator.getByRole("spinbutton", { name: "Math Module 1 correct answers" }).fill("19");
    await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(() => document.activeElement.closest("dialog")?.open), true);
    await page.keyboard.press("Escape");
    await calculator.waitFor({ state: "hidden" });
    assert.ok(await openCalculator.evaluate((button) => button === document.activeElement));

    const chart = page.getByRole("group", { name: /Questions answered per day/ });
    await chart.focus();
    await chart.press("ArrowLeft");
    await page.getByText(/2 correct, 0 incorrect/).waitFor();

    for (const width of [320, 375, 768, 1280, 2560, 3440]) {
      await page.setViewportSize({ width, height: width < 400 ? 667 : width >= 2560 ? 1440 : 900 });
      for (const route of ["/diagnostics", "/tutor"]) {
        const response = await page.goto(route);
        assert.equal(response.status(), 200);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), width + " " + route);
      }
    }
    assert.deepEqual(errors, []);
    console.log("Hosted tutor, retry, both subjects, annotated key setup, daily stale/duplicate/network checks and 6 responsive widths passed.");
  } finally {
    await browser.close();
  }
}
run().catch((error) => { console.error(error); process.exitCode = 1; });
