// Run against a local, gate-off server with Playwright on NODE_PATH.
/* eslint-disable @typescript-eslint/no-require-imports -- Resolve Playwright from NODE_PATH in the CommonJS browser runner. */
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const origin = process.env.PREVIEW_URL || "http://localhost:3876";
(async () => {
  const browser = await chromium.launch({ headless: true, channel: "chrome" });
  try {
    const page = await browser.newPage({ baseURL: origin });
    await page.route("https://**", route => route.abort());
    await page.goto("/onboarding");
    const click = name => page.getByRole("button", { name, exact: true }).click();
    const skip = () => click("Skip for now");
    await click("Let's go");
    await skip();
    await skip();
    await skip();
    const first = page.getByRole("radio").first();
    await first.click();
    await page.getByRole("radio", { name: "A different date" }).click();
    const blocked = await page.getByRole("button", { name: "Continue" }).isDisabled();
    await page.getByLabel("Custom test date").fill("2031-05-10");
    await click("Continue");
    await skip();
    await skip();
    await page.getByText("Save my plan", { exact: true }).click();
    await page.waitForURL("**/signup?**");
    const answers = await page.evaluate(() => JSON.parse(localStorage.getItem("ss_onboarding")));
    assert.deepEqual({ blocked, date: answers.testDate, goal: answers.targetScore },
      { blocked: true, date: "2031-05-10", goal: null });
    console.log("Custom date and skipped score passed");
  } finally {
    await browser.close();
  }
})();
