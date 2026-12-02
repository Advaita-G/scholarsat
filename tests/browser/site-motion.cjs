// Run against the production preview with PREVIEW_URL and Playwright on NODE_PATH.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- Shared browser runner.
const { chromium } = require("playwright");

async function run() {
  const assert = await import("node:assert/strict");
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    for (const preference of ["normal", "system", "account"]) {
      const page = await browser.newPage({
        baseURL: process.env.PREVIEW_URL,
        reducedMotion: preference === "system" ? "reduce" : "no-preference",
      });
      await page.addInitScript((accountPreference) => {
        if (accountPreference) localStorage.setItem("ss_reduce_motion", "true");
        window.routeEntrances = [];
        new MutationObserver(records => {
          for (const { target } of records) {
            if (target.matches("main, [data-page-content]") && target.style.opacity && Number(target.style.opacity) < 1)
              window.routeEntrances.push(location.pathname);
          }
        }).observe(document, { subtree: true, attributes: true, attributeFilter: ["style"] });
      }, preference === "account");
      await page.goto("/login");
      await page.getByRole("link", { name: "Privacy Policy" }).click();
      await page.getByRole("heading", { name: "Privacy", exact: true }).waitFor();
      if (preference === "normal")
        await page.waitForFunction(() => window.routeEntrances.includes("/privacy"));
      await page.waitForFunction(() => document.querySelector("main").style.opacity === "");
      const paths = await page.evaluate(() => [...new Set(window.routeEntrances)]);
      assert.deepEqual(paths, preference === "normal" ? ["/login", "/privacy"] : [], preference);
      await page.close();
    }
    console.log("GSAP runs on client navigation and respects both reduced-motion settings.");
  } finally { await browser.close(); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
