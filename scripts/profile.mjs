import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
import { gzipSync } from "node:zlib";
const stage = process.argv[2];
assert.ok(["before", "after", "check"].includes(stage));
const dir =
  stage === "check" ? ".research/profile" : "screenshots/v1.4.0/" + stage;
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-precise-memory-info"],
});
const summary = { chrome: browser.version(), js: {}, runs: [] };
for (const name of fs
  .readdirSync("dist/assets")
  .filter((n) => n.endsWith(".js"))) {
  const f = fs.readFileSync("dist/assets/" + name);
  summary.js[name] = [f.length, gzipSync(f).length];
}
try {
  for (const id of ["sf", "mdu"]) {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
    });
    const button = (name) => page.getByRole("button", { name, exact: true });
    const click = (name) => button(name).click();
    page.on("dialog", (d) => d.accept());
    await page.addInitScript((city) => {
      localStorage.setItem("resq-city", city);
      localStorage.setItem("resq-tour", "1");
      const p = (window.profile = {});
      window.Worker = class extends Worker {
        constructor(...args) {
          super(...args);
          this.addEventListener("message", (e) => {
            if (e.data.view && !p.ready) p.ready = performance.now();
          });
        }
        postMessage(m, ...args) {
          if (m.type === "init") p.init = performance.now();
          super.postMessage(m, ...args);
        }
      };
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (f) =>
        raf((t) => {
          const start = performance.now();
          f(t);
          if (p.measure) p.draw.push(performance.now() - start);
        });
      window.sample = () =>
        new Promise((resolve) => {
          p.draw = [];
          p.measure = true;
          const frames = [];
          const start = performance.now();
          let last = start;
          function tick() {
            const now = performance.now();
            frames.push(now - last);
            last = now;
            if (now - start < 6000) return raf(tick);
            p.measure = false;
            const stats = (a) => {
              a.sort((a, b) => a - b);
              return [
                a.length,
                Math.round(a.reduce((x, y) => x + y, 0)),
                +a[Math.floor(a.length * 0.95)]?.toFixed(2),
              ];
            };
            resolve({
              frames: stats(frames),
              callbacks: stats(p.draw),
              heap: performance.memory.usedJSHeapSize,
            });
          }
          raf(tick);
        });
    }, id);
    await page.goto("http://127.0.0.1:4173");
    await button("Approve dispatch").waitFor();
    const row = await page.evaluate(() => ({
      city: localStorage.getItem("resq-city"),
      ...window.profile,
      geo: performance
        .getEntriesByType("resource")
        .filter((e) => e.name.includes(".json"))
        .map((e) => [
          new URL(e.name).pathname,
          e.decodedBodySize,
          Math.round(e.responseEnd),
        ]),
    }));
    assert.equal(row.city, id);
    assert.equal(row.geo.length, 2);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(550);
    const shot = (name) =>
      page.screenshot({ path: dir + "/" + id + "-" + name + ".png" });
    await shot("desktop");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(500);
    await shot("mobile");
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForTimeout(600);
    await click("10×");
    await click("Approve dispatch");
    row.active = await page.evaluate(() => window.sample());
    await click("Pause");
    await shot("response");
    await click("Analytics");
    await click("Run benchmarks");
    const download = page.waitForEvent("download");
    await click(id === "sf" ? "Detailed JSON" : "Export benchmarks");
    const file = dir + "/" + id + "-benchmarks.json";
    await (await download).saveAs(file);
    const read = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
    assert.deepEqual(read(file), read("tests/" + id + "-benchmarks.json"));
    summary.runs.push(row);
    console.log(row);
    await page.close();
  }
  fs.writeFileSync(
    dir + "/profile.json",
    JSON.stringify(summary, null, 2) + "\n",
  );
} finally {
  await browser.close();
}
