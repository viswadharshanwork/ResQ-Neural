import assert from "node:assert/strict";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs";
const out = "screenshots/v1.2.0/";
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
});
const page = await context.newPage();
const url = process.env.RESQ_URL || "http://127.0.0.1:5173";
const button = (name) => page.getByRole("button", { name, exact: true });
const click = (name) => button(name).click();
const input = page.locator("dialog textarea").first();
const report = async (s) => {
  await input.fill(s);
  await click("Analyze report");
  await page.waitForFunction(
    () => document.querySelector("dialog textarea").value === "",
    undefined,
    { timeout: 65000 },
  );
};
const capture = async (name) => {
  await page.waitForTimeout(280);
  await page.screenshot({ path: out + name + ".png" });
};
const issues = [];
page.on("pageerror", (e) => issues.push(e.message));
page.setDefaultTimeout(8500);
async function scan(name) {
  const errors = (
    await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze()
  ).violations;
  for (const e of errors)
    issues.push([name, e.id, e.nodes[0].target, e.nodes[0].failureSummary]);
}
try {
  await page.goto(url);
  await click("New incident");
  await capture("console");
  await report("There's been a car accident near Jones Street.");
  assert.ok(await button("Confirm incident").isDisabled());
  await capture("english");
  await report("Jones and Ellis Street. Two people.");
  assert.equal(
    await page.getByLabel("Affected people", { exact: true }).inputValue(),
    "2",
  );
  assert.ok(await button("Confirm incident").isEnabled());
  await capture("review");
  await scan("review");
  await click("Clear session");
  await page
    .getByRole("combobox", { name: "Language", exact: true })
    .selectOption("ta");
  await report("ஜோன்ஸ் தெருவில் விபத்து. இரண்டு பேர் காயம்.");
  assert.ok(await button("Confirm incident").isDisabled());
  await report("ஜோன்ஸ் தெரு மற்றும் எல்லிஸ் தெரு சந்திப்பு.");
  assert.ok(await button("Confirm incident").isEnabled());
  await capture("tamil");
  await scan("tamil");
  for (const [width, height] of [
    [1920, 1080],
    [1440, 900],
    [1366, 768],
    [768, 1024],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.locator("dialog").evaluate((d) => (d.scrollTop = 0));
    await capture("console-" + width);
    const overflow = await page.evaluate(() =>
      [
        ...document.querySelectorAll(
          "body, dialog, .review,.conversation,.callTools,.turns,.pair",
        ),
      ]
        .filter((e) => e.scrollWidth > e.clientWidth + 1)
        .map((e) => [e.className, e.scrollWidth, e.clientWidth]),
    );
    assert.deepEqual(
      overflow,
      [],
      "overflow " + width + JSON.stringify(overflow),
    );
    await button("Confirm incident").click({ trial: true });
    if (width === 390) await capture("mobile-review");
    await input.click({ trial: true });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await click("Clear session");
  await page
    .getByRole("combobox", { name: "Language", exact: true })
    .selectOption("auto");
  await page.getByLabel("Speech input").selectOption("local");
  await page.evaluate(() =>
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      value: () =>
        Promise.reject(new DOMException("Denied", "NotAllowedError")),
    }),
  );
  await click("Record");
  await page.getByText(/Microphone permission denied/).waitFor();
  await page.getByLabel("Speech input").selectOption("off");
  await click("Cancel");
  await click("Settings");
  await page.getByLabel("Local Ollama for new reports").check();
  await click("Test connection");
  await page
    .getByText(/Service unavailable|Connected|HTTP|timed out/)
    .first()
    .waitFor();
  await page.getByText("Local AI · optional", { exact: true }).evaluate((e) => {
    e.scrollIntoView();
    e.closest("aside").scrollTop -= 90;
  });
  await capture("provider");
  await scan("provider");
  await click("Command Center");
  await click("New incident");
  await report(
    "Jones Street pakkathula accident aayiduchu. Rendu peru injured.",
  );
  await report("Jones and Ellis Street.");
  const fallback = await page.locator(".review [role=status]").innerText();
  console.log("Actual connection result", fallback);
  await capture(fallback.includes("fallback") ? "fallback" : "local-model");
  await click("Confirm incident");
  await page.locator("dialog").waitFor({ state: "hidden" });
  await button("Approve dispatch").waitFor();
  await click("AI Agents");
  await page.locator(".stages button").first().click();
  await page.locator(".history details summary").first().click();
  await page
    .locator(".history details")
    .first()
    .evaluate((e) => e.scrollIntoView({ block: "center" }));
  await capture(
    fallback.includes("fallback") ? "fallback-history" : "model-history",
  );
  await scan("history");
  await click("Command Center");
  await click("10×");
  await click("Approve dispatch");
  await page
    .locator(".incident .badge")
    .filter({ hasText: /^Complete$/ })
    .first()
    .waitFor({ timeout: 100000 });
  await click("Analytics");
  const pending = page.waitForEvent("download");
  await click("Results JSON");
  const results = JSON.parse(
    fs.readFileSync(await (await pending).path(), "utf8"),
  );
  const record = results.results.at(-1);
  assert.deepEqual(
    [record.standard_s, record.response_s, record.duration_s, record.status],
    [265, 212, 388, "Complete"],
  );
  assert.ok(
    results.events.some(
      (e) =>
        e.stage === 0 &&
        e.input.includes(
          fallback.includes("fallback") ? "Offline fallback" : "Ollama",
        ),
    ),
  );
  console.log("Confirmed multilingual mission", record.duration_s);
  assert.deepEqual(issues, []);
  console.log(
    "Intake, permission denial, 5 layouts, review, 4 scans and history passed",
  );
} finally {
  console.log("Issues", issues);
  await browser.close();
}
