// Run against a production preview configured with a disposable DATA_DIR and the study-provider fixture.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- Headless browser lives in the shared browser cache.
const { chromium } = require("playwright");

async function run() {
  const assert = await import("node:assert/strict");
  const fs = await import("node:fs");
  const path = await import("node:path");
  const baseURL = process.env.WORKSHOP_TEST_URL;
  if (!baseURL || !/^http:\/\/127\.0\.0\.1:\d+$/.test(baseURL)) throw new Error("Set WORKSHOP_TEST_URL to the isolated local fixture server.");
  const browser = await chromium.launch({channel:"chrome",headless:true});
  const ctx = await browser.newContext({baseURL});
  const page = await ctx.newPage();
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  try {
    const user = {name:"Practice Reviewer",email:`study-${Date.now()}@example.invalid`,password:"isolated-practice-preview"};
    assert.equal((await ctx.request.post("/api/auth/signup",{data:user})).status(),200);
    assert.equal((await ctx.request.post("/api/onboarding",{data:{skip:true}})).status(),200);
    for(const width of [320,1280]) {
      await page.setViewportSize({width,height:850});
      for(const route of ["/dashboard","/practice","/tutor","/tests","/review","/diagnostics","/vocab","/settings"]) {
        await page.goto(route);
        assert.equal(new URL(page.url()).pathname,route);
        await page.getByRole("heading",{level:1}).first().waitFor();
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),width+" "+route);
      }
    }
    // Work through one new question in every skill, using the same public API as the player.
    const fresh=JSON.parse(fs.readFileSync(path.join(__dirname,"../../src/data/questions.json"),"utf8")).filter(q=>q.collection==="skill-workshop");
    const bySkill=new Map(fresh.map(q=>[q.skill,q]));
    assert.equal(bySkill.size,29);
    for(const q of bySkill.values()) {
      const out=await (await ctx.request.get("/api/q/"+q.id)).json();
      assert.equal(out.question.id,q.id);
      assert.equal(out.question.answer,undefined);
      const graded=await (await ctx.request.post("/api/attempt",{data:{id:q.id,response:q.answer,timeMs:1000}})).json();
      assert.equal(graded.correct,true,q.id);
      assert.equal(graded.saved,true,q.id);
    }
    // Issue and complete synthetic PKCE consent for the same browser session.
    const start=await ctx.request.post("/api/study/connect",{headers:{origin:baseURL},maxRedirects:0});
    assert.equal(start.status(),303);
    const auth=new URL(start.headers().location).searchParams;
    const callback="/auth/callback?"+new URLSearchParams({state:auth.get("state"),code:auth.get("nonce")+"."+auth.get("code_challenge"),client_id:"oaiapp_fixture"});
    await page.goto(callback); await page.getByRole("heading",{name:"Your ChatGPT plan is connected"}).waitFor();
    await page.getByRole("link",{name:/Open the AI tutor/}).click();
    await page.getByText("Connected",{exact:true}).waitFor();
    // Annotated lessons must honor the same plan, without asking the learner for a separate provider key.
    let lessonRequests = 0;
    page.on("request", request => {
      if (request.url().endsWith("/api/study/tutor") && request.postDataJSON()?.task === "lesson") lessonRequests++;
    });
    await page.goto("/practice/play?ids=m56bc0dd7,r5f0e707a");
    const help = page.getByRole("button", {name:"Ask tutor", exact:true});
    const tutor = page.getByRole("complementary", {name:"Practice tutor"});
    assert.equal(await tutor.count(), 0);
    await help.click();
    const field = tutor.getByLabel("Your question or next step");
    await field.fill("I subtracted 3x");
    await field.press("Shift+Enter");
    assert.equal(await field.inputValue(), "I subtracted 3x\n");
    const hintRequest = page.waitForRequest(req => req.url().endsWith("/api/study/tutor"));
    await field.fill("I subtracted 3x on the left side.");
    await field.press("Enter");
    assert.equal((await hintRequest).postDataJSON().followup, "I subtracted 3x on the left side.");
    const question = await page.locator(".desk-scroll").boundingBox();
    const panel = await page.locator("#desk-tutor").boundingBox();
    assert.ok(panel.x >= question.x + question.width - 1 && Math.abs(panel.y - question.y) <= 1);
    await tutor.getByText("Apply the same operation to both sides.").waitFor();
    const secondHint = page.waitForRequest(req => req.url().endsWith("/api/study/tutor") && req.postDataJSON()?.task === "hint");
    await tutor.getByRole("button", {name:"Give me another hint"}).click();
    assert.match((await secondHint).postDataJSON().previous, /Apply the same operation/);
    await tutor.getByText("Fixture hint.").waitFor();
    await tutor.getByRole("button", {name:"Close tutor"}).click();
    await help.click();
    await tutor.getByText("Apply the same operation to both sides.").waitFor();
    let releaseGrade;
    const gradeGate = new Promise(resolve => { releaseGrade = resolve; });
    await page.route("**/api/attempt", async route => {
      await gradeGate;
      await route.continue();
    });
    await page.getByLabel("Your answer").fill("X=8");
    await page.getByRole("button",{name:"Check",exact:true}).click();
    await page.getByRole("button",{name:"Checking…"}).waitFor();
    assert.equal(await page.getByLabel("Your answer").isDisabled(),true);
    releaseGrade();
    await page.getByRole("heading",{name:"Correct",exact:true}).waitFor();
    const lessonRequest = page.waitForRequest(req => req.url().endsWith("/api/study/tutor") && req.postDataJSON()?.task === "lesson");
    await page.getByRole("button",{name:"Walk me through it"}).click();
    // The hint-tutor work is context for the full lesson, not a follow-up question.
    const lessonBody = (await lessonRequest).postDataJSON();
    assert.equal(lessonBody.work, "I subtracted 3x on the left side.");
    assert.equal(lessonBody.followup, undefined);
    await page.getByText("Start from your subtraction step.").waitFor();
    const followup = page.getByLabel("Ask the tutor a question");
    await followup.fill("Why subtract?");
    await followup.press("Shift+Enter");
    await followup.press("X");
    const followRequest = page.waitForRequest(req => req.url().endsWith("/api/study/tutor"));
    await followup.press("Enter");
    assert.equal((await followRequest).postDataJSON().followup, "Why subtract?\nX");
    await page.getByText("Check the constant term first.").waitFor();
    await page.locator("footer").getByRole("button",{name:"Next",exact:true}).click();
    await page.getByText("Question 2 of 2",{exact:true}).waitFor();
    await page.locator("footer").getByRole("button",{name:"Back",exact:true}).click();
    await page.getByRole("button",{name:"Walk me through it"}).waitFor();
    assert.equal(await page.getByRole("region",{name:"Tutor",exact:true}).count(),0);
    assert.equal(lessonRequests,2);
    await page.goto("/tutor?connection=plan");
    await page.getByRole("button",{name:"Disconnect ChatGPT"}).click();
    await page.getByRole("button",{name:"Continue with ChatGPT"}).waitFor();
    assert.deepEqual(errors,[]);
    console.log("All 29 skills graded; 8 signed-in screens at 2 widths; plan callback, annotation and disconnect passed.");
  } finally {await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
