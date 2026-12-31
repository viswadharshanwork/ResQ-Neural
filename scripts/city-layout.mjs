import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
const root = ".research/layout14";
const browser = await chromium.launch({ channel: "chrome" });
const summary = { issues: [], timings: {}, screens: 0, scans: 0 };
try {
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  p.on("dialog", (d) => d.accept());
  p.on("pageerror", (e) => summary.issues.push(e.message));
  p.on("request", (r) => {
    if (
      r.url().startsWith("http") &&
      !r.url().startsWith("http://127.0.0.1:4173/")
    )
      summary.issues.push(r.url());
  });
  const start = Date.now();
  await p.goto("http://127.0.0.1:4173");
  const button = (name) => p.getByRole("button", { name, exact: true });
  const city = p.getByLabel("City", { exact: true });
  await button("Approve dispatch").waitFor();
  summary.timings.initialMs = Date.now() - start;
  for (const id of ["sf", "mdu"]) {
    const dir = root + "/" + id;
    fs.mkdirSync(dir, { recursive: true });
    if (id === "mdu") {
      const before = Date.now();
      await city.selectOption(id);
      await button("Switch city").click();
      await button("Temple road collision").waitFor();
      summary.timings.switchMs = Date.now() - before;
    }
    for (const [width, height] of [
      [1920, 1080],
      [1440, 900],
      [1366, 768],
      [768, 1024],
      [390, 844],
    ]) {
      await p.setViewportSize({ width, height });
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
        await button(name).click();
        await p.waitForTimeout(140);
        const issues = await p.evaluate(() =>
          [
            ...document.querySelectorAll(
              "body,header,main,aside,nav,footer,.top",
            ),
          ]
            .filter((e) => e.scrollWidth > e.clientWidth + 1)
            .map((e) => [e.tagName, e.className, e.scrollWidth, e.clientWidth]),
        );
        if (issues.length) summary.issues.push([id, name, width, issues]);
        assert.ok(await city.isVisible());
        if (width === 1440 || name === "Command Center") {
          await p.screenshot({
            path:
              dir +
              "/" +
              width +
              "-" +
              name.toLowerCase().replaceAll(" ", "-") +
              ".png",
          });
          summary.screens++;
        }
        if (width === 1440 || width === 390) {
          const scan = await new AxeBuilder({ page: p })
            .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
            .analyze();
          summary.scans++;
          for (const v of scan.violations)
            summary.issues.push([
              id,
              name,
              width,
              v.id,
              v.nodes[0].target,
              v.nodes[0].failureSummary,
            ]);
        }
      }
      console.log(id, width, summary.issues.length);
    }
    await button("Command Center").click();
    await button("New incident").click();
    await p
      .locator("dialog textarea")
      .first()
      .fill(
        id === "sf"
          ? "Fire at Union Square. Two people."
          : "மாட்டுத்தாவணி அருகே கார் விபத்து நடந்துள்ளது. இரண்டு பேர் காயமடைந்துள்ளனர். ஆம்புலன்ஸ் தேவை.",
      );
    await button("Analyze report").click();
    await p.waitForTimeout(200);
    assert.ok(await button("Confirm incident").isEnabled());
    assert.equal(
      await p.getByLabel("Confirmed location").inputValue(),
      id === "sf" ? "Union Square" : "Mattuthavani",
    );
    await p.screenshot({ path: dir + "/390-console.png" });
    const scan = await new AxeBuilder({ page: p })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    summary.scans++;
    for (const v of scan.violations)
      summary.issues.push([
        id,
        "console",
        v.id,
        v.nodes[0].target,
        v.nodes[0].failureSummary,
      ]);
    await button("Close console").click();
    await p.setViewportSize({ width: 1440, height: 900 });
  }
  await p.route("**/madurai/roads.json", (r) => r.abort());
  await p.reload();
  await button("Retry").waitFor();
  await p.unroute("**/madurai/roads.json");
  await button("Retry").click();
  await button("Temple road collision").waitFor();
  summary.timings.jsHeapMiB = await p.evaluate(() =>
    Math.round(performance.memory.usedJSHeapSize / 1048576),
  );
  fs.writeFileSync(
    root + "/layout.json",
    JSON.stringify(summary, null, 2) + "\n",
  );
  console.log(summary);
  assert.deepEqual(summary.issues, []);
} finally {
  await browser.close();
}
