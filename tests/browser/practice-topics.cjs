// Run against the built local preview with Playwright on NODE_PATH.
const verify = async () => {
  const assert = await import("node:assert/strict");
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- Playwright is installed outside this repo.
  const { chromium } = require("playwright");
  const origin = process.env.PREVIEW_URL || "http://127.0.0.1:3187";
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await browser.newPage({ baseURL: origin });
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.goto("/practice", { waitUntil: "networkidle" });
    const prefetchedPages = await page.evaluate(() => performance.getEntriesByType("resource")
      .map(resource => new URL(resource.name))
      .filter(url => url.searchParams.has("_rsc"))
      .map(url => url.pathname));
    assert.ok(!prefetchedPages.some(path => ["/practice", "/tutor", "/dashboard", "/tests", "/vocab", "/resources"].includes(path)),
      `Practice fetched unopened pages: ${prefetchedPages.join(", ")}`);
    await page.getByRole("heading", { name: "Algebra", exact: true }).waitFor();
    await page.keyboard.press("Tab");
    assert.equal(await page.locator(":focus").innerText(), "Skip to practice");
    await page.keyboard.press("Enter");
    assert.equal(await page.locator(":focus").getAttribute("id"), "practice-skills");
    for (const [width, height] of [[320, 640], [390, 844], [1280, 800], [2560, 1440], [3440, 1440]]) {
      await page.setViewportSize({ width, height });
      await page.goto("/practice");
      for (const section of ["Math", "Reading and Writing"]) {
        await page.getByRole("navigation", {name:"Practice subject"}).getByRole("link", {name:new RegExp(section)}).click();
        await page.waitForURL(url=>url.searchParams.get("section")===(section==="Math" ? "math" : "rw"));
        await page.getByRole("navigation", {name:"Practice subject"}).locator('a[aria-current="page"]').filter({hasText:section}).waitFor();
        await page.getByRole("heading", {name:section === "Math" ? "Algebra" : "Information and Ideas",exact:true}).waitFor();
        const topics = page.getByRole("navigation", {name:"Topics"});
        const links = topics.locator("a:not(.new-set)");
        assert.equal(await links.count(), 4);
        const names = await links.locator("span").allTextContents();
        for (const name of names) {
          if (await page.getByRole("heading",{name:name.trim(),exact:true}).isVisible()) continue;
          if (await topics.getByRole("combobox").isVisible()) {
            await topics.getByRole("combobox").selectOption(name.trim());
          } else {
            await topics.getByRole("link",{name:name.trim(),exact:true}).click();
          }
          await page.getByRole("heading", { name: name.trim(), exact: true }).waitFor();
          assert.ok(await page.locator("button.skill-start").count() > 0);
        }
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width));
      assert.equal(await page.getByRole("link", {name:"Resources",exact:true}).count(), width >= 1024 ? 1 : 0);
    }
    await page.getByRole("button", {name:"Select multiple skills"}).click();
    await page.locator(".skill-select").first().click();
    await page.getByRole("button", {name:"Practice selected"}).click();
    await page.getByRole("button", {name:"Ask tutor",exact:true}).waitFor();
    await page.getByRole("link", {name:"Exit practice"}).click();
    await page.getByRole("heading", {name:"Standard English Conventions",exact:true}).waitFor();
    await page.getByRole("link", {name:"New questions",exact:true}).click();
    await page.locator(".pi-stats").getByText("400",{exact:true}).waitFor();
    assert.equal(await page.locator(".pi-stats dd").nth(1).innerText(), "2");
    await page.getByRole("radiogroup",{name:"Set length"}).getByRole("radio",{name:"All"}).click();
    await page.locator("button.skill-start").first().click();
    await page.getByText("Question 1 of 200", {exact:true}).waitFor();
    await page.getByRole("button",{name:/Show question list/}).click();
    await page.getByRole("button",{name:"Next page of questions"}).click();
    await page.getByRole("button",{name:/Q25 /}).click();
    await page.getByText("Question 25 of 200",{exact:true}).waitFor();
    await page.goto("/tutor?section=math");
    // Streaming briefly keeps a hidden copy of the page; wait until only the live one remains.
    await page.waitForFunction(() => document.querySelectorAll(".guided-margin").length === 1);
    const tutor = page.locator(".guided-margin .tutor");
    await tutor.locator("summary").click();
    await page.getByRole("link",{name:"Go to AI hint"}).click();
    await tutor.getByLabel("Connection").waitFor();
    await tutor.getByLabel("Connection").selectOption("key");
    assert.ok(await tutor.getByRole("button", {name:"Use this key"}).isDisabled());
    await tutor.getByLabel("Connection").selectOption("provider");
    await tutor.getByRole("button", {name:/set up free AI/i}).click();
    await tutor.getByText("Google Gemini", {exact:true}).first().waitFor();
    await tutor.getByLabel("Connection").selectOption("plan");
    await tutor.getByRole("button", {name:"Continue with ChatGPT"}).waitFor();
    await page.reload();
    assert.equal(await tutor.getByLabel("Connection").inputValue(), "plan");
    await page.getByLabel("Your answer").fill("8");
    await page.getByRole("button", {name:"Check answer"}).click();
    await page.getByText("Correct", {exact:true}).waitFor();
    await tutor.getByRole("button",{name:"Continue with ChatGPT"}).waitFor();
    assert.equal(await tutor.locator('option[value="local"]').count(),0);
    assert.equal(await tutor.getByRole("button",{name:"Explain this answer"}).count(),0);
    await page.getByRole("link", {name:"Practice this skill"}).click();
    await page.getByText("Question 1 of 5", {exact:true}).waitFor();
    assert.deepEqual(errors, []);
    console.log("Subject, topic, skill, curated sets, AI connections and grading passed at five sizes");
  } finally { await browser.close(); }
};
verify().catch(error => { console.error(error); process.exitCode = 1; });
