import assert from "node:assert/strict";
import { chromium } from "playwright";
import fs from "node:fs";
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
});
const page = await browser.newPage({
  reducedMotion: "reduce",
  viewport: { width: 1440, height: 900 },
});
const output = "screenshots/v1.2.0/after";
fs.mkdirSync(output, { recursive: true });
page.setDefaultTimeout(7500);
const errors = [];
const button = (name) => page.getByRole("button", { name, exact: true });
const click = (name) => button(name).click();
const screen = async (name) => {
  await page.waitForTimeout(300);
  await page.screenshot({ path: output + "/" + name + ".png" });
};
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
page.on("dialog", (d) => d.dismiss());
try {
  await page.goto(process.env.RESQ_URL || "http://127.0.0.1:5173");
  await button("Approve dispatch").waitFor();
  const width = () => page.locator("aside").evaluate((e) => e.clientWidth);
  const initial = await width();
  await button("Resize mission panel").press("ArrowLeft");
  assert.ok((await width()) > initial);
  await button("Resize mission panel").press("Home");
  await click("Settings");
  assert.equal(
    await page.getByLabel("Smooth movement & lights").isChecked(),
    false,
  );
  assert.equal(
    await page.getByLabel("Local Ollama for new reports").isChecked(),
    false,
  );
  await page.getByLabel("Automatic route framing").uncheck();
  await page.getByRole("combobox", { name: "Playback" }).selectOption("5");
  await page.reload();
  await click("Settings");
  assert.equal(
    await page.getByLabel("Automatic route framing").isChecked(),
    false,
  );
  assert.equal(
    await page.getByRole("combobox", { name: "Playback" }).inputValue(),
    "5",
  );
  await click("Reset demonstration data");
  assert.equal(
    await page.getByRole("combobox", { name: "Playback" }).inputValue(),
    "5",
  );
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name: "bad.json",
      mimeType: "application/json",
      buffer: Buffer.from('{"wrong":1}'),
    });
  await page.getByText(/Invalid scenario file/).waitFor();
  await click("Fleet");
  await page.getByLabel("Capability").selectOption("Standard");
  assert.equal(await page.locator(".results section").count(), 1);
  await page.getByRole("searchbox").fill("No matching unit");
  assert.equal(await page.locator(".results section").count(), 0);
  await click("Incidents");
  await page.getByText("Assignment & history").click();
  await click("Locate incident");
  await click("AI Agents");
  await page.locator(".stages button").first().click();
  await page.locator(".history details summary").first().click();
  await page.getByLabel("Execution result").selectOption("Failure");
  await page.getByText("No matching executions").waitFor();
  await click("Traffic Network");
  await page.getByLabel("Show unrelated signals").uncheck();
  await click("Fit active route");
  await click("Zoom in");
  await click("Zoom in");
  await page.getByLabel("Show unrelated signals").check();
  await screen("traffic-detail");
  await click("Command Center");
  await click("Approve dispatch");
  assert.equal(await button("Follow ambulance").isDisabled(), true);
  await click("Pause");
  await click("Fleet");
  assert.equal(
    await page
      .locator(".results section")
      .first()
      .getByText("Take offline")
      .isDisabled(),
    true,
  );
  await click("Command Center");
  await click("Cancel");
  await page.getByText("Responding", { exact: true }).first().waitFor();
  await page.reload();
  const pages = [
    "Command Center",
    "Incidents",
    "Fleet",
    "Traffic Network",
    "Hospitals",
    "AI Agents",
    "Analytics",
    "Settings",
  ];
  for (const [width, height] of [
    [1920, 1080],
    [1440, 900],
    [1366, 768],
    [768, 1024],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    for (const name of pages) {
      await click(name);
      await page.waitForTimeout(80);
      const issues = await page.evaluate(() =>
        [...document.querySelectorAll("body,main,aside,header,footer,nav")]
          .filter((e) => e.scrollWidth > e.clientWidth + 1)
          .map((e) => e.tagName + " " + e.scrollWidth + " > " + e.clientWidth),
      );
      assert.deepEqual(issues, [], name + " " + width + " " + issues);
      if (name === "Command Center" && width <= 768) {
        await click("Collapse panel");
        assert.equal(await button("Approve dispatch").isVisible(), false);
        await click("Open panel");
        await button("Approve dispatch").waitFor();
      }
      if (["AI Agents", "Analytics"].includes(name)) {
        await click("Expand workspace");
        assert.ok(await page.locator(".map").isVisible());
        assert.equal(
          await page
            .locator("aside")
            .evaluate((e) => e.scrollWidth - e.clientWidth),
          0,
        );
        await click("Compact workspace");
      }
    }
    console.log(
      "Eight workspaces and expanded views checked at",
      width,
      height,
    );
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
