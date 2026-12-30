import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
});
try {
  const ctx = await browser.newContext({
    viewport: { width: 1366, height: 768 },
  });
  const page = await ctx.newPage();
  const errors = [];
  await page.goto(process.env.RESQ_URL || "http://127.0.0.1:5173");
  await page.getByText("Approve dispatch").waitFor();
  for (const name of [
    "Command Center",
    "Incidents",
    "Fleet",
    "Traffic Network",
    "Hospitals",
    "AI Agents",
    "Analytics",
    "Settings",
    "New incident",
  ]) {
    if (name === "New incident")
      await page
        .getByRole("button", { name: "Command Center", exact: true })
        .click();
    await page.getByRole("button", { name, exact: true }).click();
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    for (const v of results.violations)
      errors.push([name, v.id, v.nodes[0].target, v.nodes[0].failureSummary]);
    console.log(name, results.violations.length);
  }
  await page.keyboard.press("Escape");
  await page.locator("canvas[tabindex]").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("+");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
