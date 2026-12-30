import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
});
const page = await context.newPage(),
  errors = [];
page.setDefaultTimeout(25000);
page.on("pageerror", (e) => errors.push(e.stack));
page.on("dialog", (d) => d.accept());
const button = (name) => page.getByRole("button", { name, exact: true });
const click = async (name) => button(name).click();
const wait = async (text) =>
  page.getByText(text, { exact: true }).first().waitFor();
const shot = async (name) =>
  page.screenshot({ path: "screenshots/" + name + ".png" });
const csv = async (name) => {
  const [dl] = await Promise.all([page.waitForEvent("download"), click(name)]);
  const body = fs.readFileSync(await dl.path(), "utf8");
  assert.ok(body.length > 80);
  return body;
};
fs.mkdirSync("screenshots", { recursive: true });
try {
  const start = Date.now();
  await page.goto(process.env.RESQ_URL || "http://127.0.0.1:5173");
  await wait("Approve dispatch");
  console.log("Ready ms", Date.now() - start);
  await page.evaluate(() => document.fonts.ready);
  for (const [width, height] of [
    [1920, 1080],
    [1440, 900],
    [1366, 768],
    [768, 1024],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(650);
    await shot(width + "x" + height);
    console.log(
      width,
      await page.evaluate(() =>
        [...document.querySelectorAll("body,main,aside,header,footer")].map(
          (e) => e.scrollWidth - e.clientWidth,
        ),
      ),
    );
    assert.ok(
      await page.evaluate(() => document.body.scrollWidth <= innerWidth),
    );
  }
  await click("New incident");
  await page.locator("textarea").fill("Need assistance");
  await click("Analyze report");
  await page.getByRole("alert").waitFor();
  await page
    .locator("textarea")
    .fill("Collision at Union Square. 2 people affected. Ambulance requested.");
  await click("Analyze report");
  await page.locator("dialog").waitFor({ state: "hidden" });
  await wait("Union Square");
  await click("Reject");
  await click("Reset scenario");
  await wait("Approve dispatch");
  await click("Reject");
  await wait("Rejected");
  await click("New incident");
  await page
    .locator("textarea")
    .fill(
      "Traffic collision at Jones Street & Ellis Street. 2 people affected. Ambulance requested.",
    );
  await click("Analyze report");
  await page.locator("dialog").waitFor({ state: "hidden" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await wait("Approve dispatch");
  const issues = (
    await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze()
  ).violations;
  console.log(
    "axe",
    issues.map(
      (v) =>
        v.id + " " + JSON.stringify(v.nodes.map((n) => n.target).slice(0, 4)),
    ),
  );
  await click("Layers");
  await page.getByText("Congestion", { exact: true }).click();
  await page.getByText("Congestion", { exact: true }).click();
  await click("Layers");
  await click("Zoom in");
  await click("Fit incident");
  await click("10×");
  await click("Approve dispatch");
  await wait("Responding");
  const frames = await page.evaluate(
    () =>
      new Promise((resolve) => {
        let n = 0;
        const start = performance.now();
        function tick() {
          n++;
          if (performance.now() - start > 2000) resolve(n / 2);
          else requestAnimationFrame(tick);
        }
        tick();
      }),
  );
  console.log("Browser rAF/s at 10x", frames);
  await page.waitForTimeout(1600);
  await click("Pause");
  await page.waitForTimeout(300);
  await shot("response");
  const elapsed = () => page.locator(".timeline code").first().textContent();
  const t = await elapsed();
  await page.waitForTimeout(500);
  assert.equal(await elapsed(), t);
  await click("Resume");
  await page
    .getByText("Complete", { exact: true })
    .first()
    .waitFor({ timeout: 100000 });
  await wait("Measured");
  await click("AI Agents");
  await page.getByPlaceholder("Search ai agents").fill("granted");
  await page
    .getByText(/Priority granted/)
    .first()
    .waitFor();
  await click("Analytics");
  const json = JSON.parse(await csv("Results JSON"));
  console.log("results", json.results, json.elapsed);
  assert.equal(json.results[1].status, "Complete");
  assert.ok(json.results[1].prioritized > 0);
  assert.match(await csv("CSV"), /Complete/);
  await shot("analytics");
  await click("Run benchmarks");
  const results = JSON.parse(await csv("Export benchmarks"));
  assert.equal(results.length, 9);
  console.table(results);
  await click("Replay");
  await page.waitForTimeout(800);
  await click("Pause");
  assert.notEqual(await elapsed(), t);
  await click("Return live");
  await click("Fleet");
  await page.getByText("Take offline", { exact: true }).first().click();
  await click("Traffic Network");
  await click("Close segment");
  await click("Reopen");
  await click("Hospitals");
  await page.getByLabel("Westside Medical capacity").selectOption("0");
  await click("Settings");
  const data = await csv("Export scenario");
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name: "demo.json",
      mimeType: "application/json",
      buffer: Buffer.from(data),
    });
  await wait("Approve dispatch");
  await click("Road traffic accident");
  await click("Simultaneous incidents");
  await click("Approve dispatch");
  await page.getByLabel("Current incident").selectOption("2");
  await click("Approve dispatch");
  await wait("Responding");
  await click("Cancel");
  await wait("Cancelled");
  await click("Incidents");
  await page.getByPlaceholder("Search incidents").fill("Fall");
  await page
    .getByText(/Fall at Union Square/)
    .first()
    .waitFor();
  assert.deepEqual(errors, []);
  console.log("Workflow passed");
} finally {
  console.log("Page errors", errors);
  await browser.close();
}
