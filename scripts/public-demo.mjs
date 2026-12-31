import fs from "node:fs";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
const root = process.env.RESQ_CAPTURE || ".research/demo";
fs.mkdirSync(root, { recursive: true });
const host = "https://simulation.invalid";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-precise-memory-info"],
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  reducedMotion: "reduce",
});
const p = await context.newPage();
p.setDefaultTimeout(12000);
const button = (name) => p.getByRole("button", { name, exact: true }),
  click = (name) => button(name).click();
const shot = async (name) => {
  await p.waitForTimeout(350);
  await p.screenshot({ path: root + "/" + name + ".png" });
};
const errors = [],
  checks = { scans: 0, errors, measurements: [], heapBytes: [], requests: [] };
const sample = async () =>
  checks.heapBytes.push(
    await p.evaluate(() => performance.memory.usedJSHeapSize),
  );
const scan = async () => {
  const a = await new AxeBuilder({ page: p })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  checks.scans++;
  for (const v of a.violations)
    errors.push([v.id, v.nodes[0].target, v.nodes[0].failureSummary]);
};
const download = async (name) => {
  const [d] = await Promise.all([p.waitForEvent("download"), click(name)]);
  return fs.readFileSync(await d.path(), "utf8");
};
const city = p.getByLabel("City", { exact: true });
const cfg = JSON.parse(fs.readFileSync("vercel.json", "utf8"));
const headers = Object.fromEntries(
  cfg.headers
    .find((h) => h.source === "/(.*)")
    .headers.map((h) => [h.key, h.value]),
);
checks.headers = headers;
p.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
p.on("pageerror", (e) => errors.push(e.message));
p.on("dialog", (d) => d.accept());
await context.route("**/*", (route) => {
  const u = new URL(route.request().url());
  if (u.origin !== host) {
    errors.push(u.origin);
    return route.abort();
  }
  const file = u.pathname === "/" ? "/index.html" : u.pathname;
  checks.requests.push(file);
  if (!fs.existsSync("dist" + file)) {
    errors.push(file);
    return route.abort();
  }
  return route.fulfill({ path: "dist" + file, headers });
});
await p.addInitScript(() => {
  if (!localStorage.getItem("resq1"))
    localStorage.setItem(
      "resq1",
      JSON.stringify({
        enabled: true,
        recognizer: "local",
        speak: true,
        motion: true,
        taVoice: "eSpeak NG",
      }),
    );
});
async function benchmarks(id) {
  await click("Analytics");
  await click("Run benchmarks");
  const rows = JSON.parse(
    await download(id === "sf" ? "Detailed JSON" : "Export benchmarks"),
  );
  assert.deepEqual(
    rows,
    JSON.parse(fs.readFileSync("tests/" + id + "-benchmarks.json", "utf8")),
  );
  checks[id + "Scenarios"] = new Set(rows.map((r) => r.index)).size;
  await click("Command Center");
}
const finished = () =>
  p
    .locator(".incident .badge")
    .filter({ hasText: /^Complete$/ })
    .waitFor({ timeout: 110000 });
try {
  await p.goto(host);
  await button("Start guided tour").waitFor();
  await scan();
  await click("Dismiss introduction");
  await p.reload();
  await button("Approve dispatch").waitFor();
  assert.equal(await button("Start guided tour").count(), 0);
  await benchmarks("sf");
  await click("Settings");
  assert.ok(await p.getByText("Public simulation · offline rules").isVisible());
  assert.equal(await p.getByLabel("Speech input").inputValue(), "off");
  assert.equal(
    await p.getByLabel("Local Ollama for new reports").isEnabled(),
    false,
  );
  await button("Quick Demo").press("Enter");
  await p.locator(".decision").waitFor();
  await scan();
  await shot("presets");
  await p.keyboard.press("Escape");
  await p.locator(".decision").waitFor({ state: "hidden" });
  await click("Quick Demo");
  await p.locator(".preset").filter({ hasText: "San Francisco" }).click();
  await p.getByLabel("Guided mission").waitFor();
  assert.equal(await button("10×").getAttribute("aria-pressed"), "true");
  await scan();
  await sample();
  await context.setOffline(true);
  await click("Approve dispatch");
  await button("Pause").waitFor();
  await p.waitForTimeout(2400);
  await click("Pause");
  await shot("guided");
  await click("Resume");
  await p.getByText("04 / Hospital transfer").waitFor({ timeout: 60000 });
  await finished();
  await sample();
  await shot("summary");
  await scan();
  assert.match(
    await p.locator(".guide").innerText(),
    /Standard 265 s · Optimized 212 s · 53 s saved/,
  );
  assert.equal(
    await p
      .locator("progress")
      .first()
      .evaluate((e) => e.position),
    1,
  );
  await click("View analytics");
  const sf = JSON.parse(await download("Results JSON")).results[0];
  assert.equal(sf.duration_s, 388);
  checks.measurements.push(sf);
  await click("Command Center");
  await city.selectOption("mdu");
  await click("Keep current city");
  assert.equal(await city.inputValue(), "sf");
  await finished();
  await click("Restart demo");
  await p.locator(".preset").filter({ hasText: "San Francisco" }).click();
  await button("Approve dispatch").waitFor();
  assert.ok(await button("Replay").isDisabled());
  await context.setOffline(false);
  await city.selectOption("mdu");
  await click("Switch city");
  await button("Temple road collision").waitFor();
  await p.reload();
  await button("Temple road collision").waitFor();
  assert.equal(await city.inputValue(), "mdu");
  await click("Quick Demo");
  await p.locator(".preset").filter({ hasText: "Madurai" }).click();
  await p.getByLabel("Guided mission").waitFor();
  await click("End tour");
  await benchmarks("mdu");
  for (const [report, expected] of [
    ["Two injured in a traffic collision at Anna Nagar.", "Anna Nagar"],
    [
      "Mattuthavani pakkathula car accident aayiduchu. Rendu peru injured.",
      "Mattuthavani",
    ],
    ["Anna Nagar அருகே car accident. இரண்டு பேர் காயம்.", "Anna Nagar"],
    ["Traffic collision. Two injured.", ""],
    ["Traffic collision at Anna Nagar or Sellur. Two injured.", ""],
  ]) {
    await click("New incident");
    await p.locator("dialog textarea").first().fill(report);
    await click("Analyze report");
    await p
      .locator(".review [role=status]")
      .filter({ hasText: "Offline" })
      .waitFor();
    assert.equal(
      await p.getByLabel("Confirmed location").inputValue(),
      expected,
    );
    if (!expected) assert.ok(await button("Confirm incident").isDisabled());
    await click("Close console");
  }
  await click("Reject");
  await context.setOffline(true);
  await click("New incident");
  await p
    .locator("dialog textarea")
    .first()
    .fill("அண்ணா நகர் அருகே கார் விபத்து. இரண்டு பேர் காயம்.");
  await click("Analyze report");
  assert.equal(
    await p.getByLabel("Confirmed location").inputValue(),
    "Anna Nagar",
  );
  assert.equal(
    await p.getByLabel("Affected people", { exact: true }).inputValue(),
    "2",
  );
  await shot("tamil");
  await click("Confirm incident");
  await button("Approve dispatch").waitFor();
  assert.match(await p.locator("aside").innerText(), /MDU-04/);
  await click("Approve dispatch");
  await button("Pause").waitFor();
  await sample();
  await finished();
  await button("Restart").waitFor({ timeout: 25000 });
  await sample();
  await click("Analytics");
  const j = JSON.parse(await download("Results JSON")),
    r = j.results.at(-1);
  assert.deepEqual(
    [r.unit, r.standard_s, r.response_s, r.saved_s, r.duration_s],
    ["MDU-04", 375, 243, 132, 321],
  );
  assert.ok(j.events.every((e) => e.city === "mdu"));
  for (const label of [
    "Priority granted",
    "Normal cycle restored",
    "unit released",
  ])
    assert.ok(j.events.some((e) => e.output.includes(label)));
  checks.measurements.push(r);
  assert.ok((await download("CSV")).includes("MDU-04"));
  await shot("anna-nagar");
  await click("Command Center");
  await click("Replay");
  await click("Pause");
  await click("Return live");
  await finished();
  await context.setOffline(false);
  await city.selectOption("sf");
  await click("Switch city");
  await button("Road traffic accident").waitFor();
  assert.ok(await button("Replay").isDisabled());
  assert.doesNotMatch(await p.locator("aside").innerText(), /MDU-|Anna Nagar/);
  await p.setViewportSize({ width: 390, height: 844 });
  await click("Quick Demo");
  await scan();
  await shot("mobile-tour");
  assert.deepEqual(errors, []);
  fs.writeFileSync(
    root + "/verification.json",
    JSON.stringify(checks, null, 2) + "\n",
  );
  console.log("Public checks passed", checks.scans, checks.heapBytes);
} catch (e) {
  console.log(errors, (await p.locator("body").innerText()).slice(0, 640));
  await p.screenshot({ path: ".research/demo-error.png" });
  throw e;
} finally {
  await browser.close();
}
