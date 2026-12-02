// Run against an isolated localhost build with a disposable DATA_DIR.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- Playwright is supplied by the browser test environment.
const { chromium } = require("playwright");
// eslint-disable-next-line @typescript-eslint/no-require-imports -- This browser harness is CommonJS.
const assert = require("node:assert/strict");
// eslint-disable-next-line @typescript-eslint/no-require-imports -- The word bank is TypeScript.
require("tsx/cjs");
// eslint-disable-next-line @typescript-eslint/no-require-imports -- The word bank provides the correct quiz choice.
const { VOCAB } = require("../../src/data/vocab.ts");

async function run() {
  const baseURL = process.env.WORKSHOP_TEST_URL;
  assert.match(baseURL ?? "", /^http:\/\/127\.0\.0\.1:\d+$/);
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  let releaseAnswer = () => {};
  try {
    const context = await browser.newContext({ baseURL, viewport: { width: 1280, height: 850 } });
    const page = await context.newPage();
    page.setDefaultTimeout(7000);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    const account = { name: "Study reviewer", email: `recovery-${Date.now()}@example.invalid`, password: "disposable-study-password" };
    await page.goto("/signup");
    await page.getByLabel("First name").fill(account.name);
    await page.getByLabel("Email").fill(account.email);
    await page.getByLabel("Password", { exact: true }).fill(account.password);
    await page.route("**/api/auth/signup", route => route.abort("failed"));
    const signup = page.getByRole("button", { name: "Create free account" });
    await signup.click();
    await page.getByRole("alert").filter({ hasText: "Could not connect" }).waitFor();
    assert.equal(await signup.isEnabled(), true);
    assert.equal(await page.getByLabel("Email").inputValue(), account.email);
    await page.unroute("**/api/auth/signup");
    await signup.click();
    await page.waitForURL("**/onboarding");

    const plan = { targetScore: 1540, studyMinutes: 30 };
    await page.evaluate(draft => localStorage.setItem("ss_onboarding", JSON.stringify(draft)), plan);
    await page.route("**/api/onboarding", route => route.fulfill({ status: 503, json: { error: "Unavailable" } }));
    await page.getByRole("button", { name: "Close onboarding" }).click();
    await page.getByRole("alert").filter({ hasText: "Could not save your plan" }).waitFor();
    assert.equal(new URL(page.url()).pathname, "/onboarding");
    await page.goto("/onboarding/finish");
    await page.getByRole("alert").filter({ hasText: "Could not save your plan" }).waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem("ss_onboarding")), JSON.stringify(plan));
    await page.unroute("**/api/onboarding");
    assert.equal((await context.request.post("/api/auth/logout")).status(), 200);
    await page.getByRole("button", { name: "Try again" }).click();
    await page.waitForURL("**/login?next=/onboarding/finish");
    await page.getByLabel("Email").fill(account.email);
    await page.getByLabel("Password", { exact: true }).fill(account.password);
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    await page.waitForURL("**/dashboard");
    assert.equal(await page.evaluate(() => localStorage.getItem("ss_onboarding")), null);
    await page.goto("/settings");
    await page.getByRole("tab", { name: "Goal & Data" }).click();
    assert.equal(await page.getByLabel("Target score (400–1600)").inputValue(), "1540");

    await page.setViewportSize({ width: 390, height: 660 });
    await page.goto("/onboarding");
    await page.evaluate(() => {
      window.onboardingWidth = 0;
      const start = performance.now();
      const measure = () => {
        window.onboardingWidth = Math.max(window.onboardingWidth, document.documentElement.scrollWidth);
        if (performance.now() - start < 700) requestAnimationFrame(measure);
      };
      measure();
    });
    await page.getByRole("button", { name: "Let's go" }).click();
    await page.getByRole("heading", { name: "Where are you right now?" }).waitFor();
    await page.waitForFunction(() => document.querySelector("main section")?.getAnimations().every(animation => animation.playState === "finished"));
    assert.equal(await page.evaluate(() => window.onboardingWidth), 390);

    await page.goto("/vocab");
    await page.getByRole("button", { name: "Quick Quiz" }).click();
    await page.getByRole("button", { name: "Starred (0)" }).click();
    await page.getByRole("status").filter({ hasText: "No words in this deck" }).waitFor();
    await page.getByRole("button", { name: /^Learning \(/ }).click();
    const promptBlock = page.getByText("Which word matches this definition?").locator("..");
    const prompt = promptBlock.locator("p").nth(1);
    const definition = await prompt.innerText();
    const partOfSpeech = (await promptBlock.locator("p").nth(2).innerText()).replace("Part of speech: ", "");
    const vocabAnswer = VOCAB.find(word => definition === `“${word.def}”` && word.pos === partOfSpeech);
    assert.ok(vocabAnswer, definition);
    await page.getByRole("button", { name: vocabAnswer.word, exact: true }).click();
    await page.getByText("Score: 1 / 5", { exact: true }).waitFor();
    assert.equal(await prompt.innerText(), definition);
    await page.getByRole("button", { name: /Next question/ }).click();
    assert.notEqual(await prompt.innerText(), definition);

    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 660 });
      for (const mode of ["Learn", "Context studio", "Flashcards", "Browse & Search", "Quick Quiz"]) {
        await page.getByRole("button", { name: mode, exact: true }).click();
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${mode} overflowed at ${width}px`);
      }
    }

    await page.setViewportSize({ width: 1280, height: 850 });

    const studyRequests = [];
    page.on("request", request => {
      if (new URL(request.url()).pathname.startsWith("/api/study/")) studyRequests.push(request.url());
    });
    await page.goto("/tests");
    await page.getByRole("button", { name: "New test" }).click();
    const begin = page.getByRole("button", { name: "Begin module" });
    await begin.waitFor();
    const testPath = new URL(page.url()).pathname;
    const apiPath = "/api" + testPath;
    const pattern = "**" + apiPath;
    await page.route(pattern, route => route.fulfill({ status: 503, json: { error: "Unavailable" } }));
    await page.reload();
    await page.getByRole("alert").filter({ hasText: "Could not load your test" }).waitFor();
    await page.unroute(pattern);
    await page.getByRole("button", { name: "Try again" }).click();
    await begin.waitFor();
    await page.route(pattern, route => route.abort("failed"));
    await begin.click();
    await page.getByRole("alert").filter({ hasText: "Could not start this module" }).waitFor();
    await page.unroute(pattern);
    await begin.click();

    const choice = page.getByRole("group", { name: "Answer choices" }).locator("label").first();
    await choice.waitFor();
    assert.equal(await page.getByRole("button", { name: /hint|annotated ai lesson/i }).count(), 0);
    const submit = async () => {
      await page.getByRole("button", { name: "Submit module", exact: true }).click();
      await page.getByRole("dialog").getByRole("button", { name: "Submit module" }).click();
    };
    await page.route(pattern, route => route.abort("failed"));
    await choice.click();
    await page.getByRole("alert").filter({ hasText: "could not be saved" }).waitFor();
    await page.unroute(pattern);
    await submit();
    await page.getByRole("button", { name: "Retry saving" }).waitFor();
    assert.equal((await (await context.request.get(apiPath)).json()).current, 0);

    const answerGate = new Promise(resolve => { releaseAnswer = resolve; });
    let answerArrived;
    const answerRequest = new Promise(resolve => { answerArrived = resolve; });
    let submitRequests = 0;
    await page.route(pattern, async route => {
      const body = route.request().postDataJSON();
      if (body.action === "answer") {
        answerArrived();
        await answerGate;
      } else if (body.action === "submit" && ++submitRequests === 1) {
        assert.equal((await route.fetch()).status(), 200);
        await route.abort("failed");
        return;
      }
      await route.continue();
    });
    await page.getByRole("button", { name: "Retry saving" }).click();
    await answerRequest;
    await submit();
    await page.getByRole("status").filter({ hasText: "Submitting module" }).waitFor();
    assert.equal(submitRequests, 0);
    releaseAnswer();
    await page.getByRole("alert").filter({ hasText: "Could not submit this module" }).waitFor();
    await submit();
    await begin.waitFor();
    assert.equal((await (await context.request.get(apiPath)).json()).current, 1);
    await page.unroute(pattern);

    const moduleSizes = [27];
    for (const index of [1, 2, 3]) {
      const view = await (await context.request.get(apiPath)).json();
      moduleSizes.push(view.questions.length);
      assert.equal(view.current, index);
      assert.equal((await context.request.post(apiPath, { data: { action: "start", module: index } })).status(), 200);
      assert.equal((await context.request.post(apiPath, { data: { action: "submit", module: index } })).status(), 200);
    }
    assert.deepEqual(moduleSizes, [27, 27, 22, 22]);
    await page.setViewportSize({ width: 390, height: 660 });
    await page.goto(testPath + "/report");
    await page.getByRole("heading", { name: /score report/ }).waitFor();
    await page.getByText("Retry a question to answer it again and see the explanation.", { exact: true }).waitFor();
    assert.equal(await page.locator('a[href*="Test%20%23"]').count(), 98);
    assert.match(await page.locator('a[href*="Test%20%23"]').first().getAttribute("title"), /incorrect|correct/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(studyRequests, []);
    assert.deepEqual(errors, []);
    console.log("Signup retry, retained onboarding on 503 and session expiry, phone onboarding transition, stable vocab quiz, test recovery and 98-question report passed.");
  } finally {
    releaseAnswer();
    await browser.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
