import { chromium } from "playwright";
import fs from "node:fs";
import assert from "node:assert/strict";
const dir = "screenshots/v1.2.0/after";
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
page.on("dialog", (d) => d.accept());
const click = (name) => page.getByRole("button", { name, exact: true }).click();
const capture = async (name) => {
  await page.waitForTimeout(510);
  await page.screenshot({ path: dir + "/" + name + ".png" });
};
try {
  await page.goto(process.env.RESQ_URL || "http://127.0.0.1:5173");
  await page.getByText("Approve dispatch").waitFor();
  await page.evaluate(() => document.fonts.ready);
  for (const name of [
    "Command Center",
    "Incidents",
    "Fleet",
    "Traffic Network",
    "Hospitals",
    "AI Agents",
    "Analytics",
    "Settings",
  ]) {
    await click(name);
    const slug = name.toLowerCase().replaceAll(" ", "-");
    if (name === "Analytics") {
      await click("Run benchmarks");
      const pending = page.waitForEvent("download");
      await click("Export benchmarks");
      const file = await pending;
      await file.saveAs(dir + "/benchmarks.json");
      const rows = JSON.parse(
        fs.readFileSync(dir + "/benchmarks.json", "utf8"),
      );
      assert.deepEqual(
        rows,
        JSON.parse(
          fs.readFileSync("screenshots/v1.2.0/before/benchmarks.json", "utf8"),
        ),
      );
      console.log(rows.map((r) => [r.name, r.standard, r.optimized]));
    }
    await page.locator("aside").evaluate((e) => (e.scrollTop = 0));
    await capture(slug);
    if (["Analytics", "AI Agents"].includes(name)) {
      await click("Expand workspace");
      await capture(slug + "-expanded");
      await click("Compact workspace");
    }
  }
  console.log(
    "Heap MB",
    await page.evaluate(() =>
      Math.round(performance.memory.usedJSHeapSize / 1048576),
    ),
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
