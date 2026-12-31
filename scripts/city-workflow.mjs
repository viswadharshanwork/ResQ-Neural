import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
const root = process.env.RESQ_CAPTURE || ".research/workflow14";
fs.mkdirSync(root, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  const errors = [],
    requests = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (req) => {
    if (req.url().startsWith("http")) requests.push(new URL(req.url()));
  });
  let accept = true;
  page.on("dialog", (d) => (accept ? d.accept() : d.dismiss()));
  const button = (name) => page.getByRole("button", { name, exact: true });
  const click = (name) => button(name).click();
  const city = page.getByLabel("City", { exact: true });
  const capture = async (name) => {
    await page.waitForTimeout(450);
    await page.screenshot({ path: root + "/" + name + ".png" });
  };
  const download = async (name) => {
    const file = page.waitForEvent("download");
    await click(name);
    return fs.readFileSync(await (await file).path(), "utf8");
  };
  await page.goto("http://127.0.0.1:4173");
  await button("Approve dispatch").waitFor();
  assert.equal(await city.inputValue(), "sf");
  assert.ok(!requests.some((r) => r.pathname.startsWith("/madurai/")));
  await click("Analytics");
  await click("Run benchmarks");
  assert.equal(
    await download("Export benchmarks"),
    fs.readFileSync("screenshots/v1.3.0/before/benchmarks.json", "utf8"),
  );
  assert.deepEqual(
    JSON.parse(await download("Detailed JSON")),
    JSON.parse(fs.readFileSync("tests/sf-benchmarks.json", "utf8")),
  );
  await city.selectOption("mdu");
  await click("Switch city");
  await button("Temple road collision").waitFor();
  assert.match(await page.locator(".credit").innerText(), /Geofabrik/);
  await page.reload();
  await button("Temple road collision").waitFor();
  assert.equal(await city.inputValue(), "mdu");
  await click("Temple road collision");
  await click("Peak congestion");
  await page.locator(".top").getByText("Peak congestion").waitFor();
  await click("Peak congestion");
  await click("Temple road collision");
  await page.locator(".top").getByText("Temple road collision").waitFor();
  await context.setOffline(true);
  await click("Reject");
  await click("New incident");
  const input = page.locator("dialog textarea").first();
  await input.fill("மீனாட்சி அம்மன் கோவில் அருகே கார் விபத்து. இரண்டு பேர் காயம்.");
  await click("Analyze report");
  assert.equal(
    await page.getByLabel("Confirmed location").inputValue(),
    "Meenakshi Amman Temple",
  );
  assert.equal(
    await page.getByLabel("Affected people", { exact: true }).inputValue(),
    "2",
  );
  await capture("review");
  await click("Confirm incident");
  await button("Approve dispatch").waitFor();
  assert.match(await page.locator("aside").innerText(), /MDU-01/);
  await click("10×");
  await click("Approve dispatch");
  await button("Pause").waitFor();
  await page.waitForTimeout(3600);
  await capture("response");
  accept = false;
  await city.selectOption("sf");
  await click("Keep current city");
  accept = true;
  assert.equal(await city.inputValue(), "mdu");
  await page.waitForTimeout(2500);
  await capture("travel");
  await page
    .locator(".incident .badge")
    .filter({ hasText: /^Transfer$/ })
    .first()
    .waitFor({ timeout: 60000 });
  await capture("transfer");
  await page
    .locator(".incident .badge")
    .filter({ hasText: /^Complete$/ })
    .first()
    .waitFor({ timeout: 130000 });
  await capture("completed");
  await click("Analytics");
  const mission = JSON.parse(await download("Results JSON"));
  const r = mission.results.at(-1);
  assert.deepEqual(
    [r.city, r.status, r.standard_s, r.response_s, r.duration_s],
    ["mdu", "Complete", 247, 191, 613],
  );
  assert.ok(mission.events.every((e) => e.city === "mdu"));
  for (const label of ["Priority granted", "Normal cycle restored"])
    assert.ok(mission.events.some((e) => e.output.includes(label)));
  await click("Run benchmarks");
  assert.deepEqual(
    JSON.parse(await download("Export benchmarks")),
    JSON.parse(fs.readFileSync("tests/mdu-benchmarks.json", "utf8")),
  );
  await capture("analytics");
  await click("Command Center");
  await click("Replay");
  await page.waitForTimeout(2200);
  await click("Pause");
  await capture("replay");
  await click("Return live");
  await context.setOffline(false);
  await city.selectOption("sf");
  await click("Switch city");
  await button("Road traffic accident").waitFor();
  assert.match(await page.locator("aside").innerText(), /AMB-12/);
  assert.ok(await button("Replay").isDisabled());
  assert.ok(!requests.some((r) => r.origin !== "http://127.0.0.1:4173"));
  assert.deepEqual(errors, []);
  await capture("return");
  fs.writeFileSync(
    root + "/mission.json",
    JSON.stringify(mission, null, 2) + "\n",
  );
  console.log("City workflow passed", r);
} finally {
  await browser.close();
}
