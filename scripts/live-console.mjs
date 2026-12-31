import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
const reload = process.argv.includes("--reload");
const timeout = reload ? 120000 : 60000;
const url = process.env.RESQ_URL || "http://127.0.0.1:4173";
assert.equal(new URL(url).hostname, "127.0.0.1");
const browser = await chromium.launch({ channel: "chrome" });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
});
const page = await context.newPage();
page.setDefaultTimeout(10000);
const dir = "screenshots/v1.2.0/verified/";
fs.mkdirSync(dir, { recursive: true });
const button = (name) => page.getByRole("button", { name, exact: true });
const click = (name) => button(name).click();
const dialog = page.locator("dialog.call");
const report = dialog.locator("textarea").first();
const state = dialog.locator(".review [role=status]");
const count = page.getByLabel("Affected people", { exact: true });
const place = page.getByRole("combobox", { name: "Confirmed location" });
const shot = async (name) => {
  await page.waitForTimeout(240);
  await page.screenshot({ path: dir + name + ".png" });
};
const errors = [],
  receipts = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("request", (req) => {
  const u = new URL(req.url());
  if (u.protocol.startsWith("http") && u.hostname !== "127.0.0.1")
    errors.push("Unexpected network origin " + u.origin);
});
async function turn(text) {
  await report.fill(text);
  const reply = page.waitForResponse("http://127.0.0.1:11434/api/generate", {
    timeout: timeout + 5000,
  });
  await click("Analyze report");
  const packet = await (await reply).json();
  assert.equal(packet.model, "qwen3:4b");
  assert.equal(packet.done, true);
  assert.ok(packet.eval_count > 0 && packet.total_duration > 0);
  await page.waitForFunction(
    () => document.querySelector("dialog textarea").value === "",
    undefined,
    { timeout: timeout + 5000 },
  );
  const status = await state.innerText();
  receipts.push({
    text,
    extraction: JSON.parse(packet.response),
    reply: await dialog.locator("p[lang]").last().innerText(),
    status,
    tokens: packet.eval_count,
    ...(reload ? { loadMs: packet.load_duration / 1e6 } : {}),
    ms: Math.round(packet.total_duration / 1e6),
  });
  console.log(receipts.at(-1));
}
async function scan() {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  for (const v of results.violations)
    errors.push([v.id, v.nodes[0].target, v.nodes[0].failureSummary]);
}
async function verify() {
  await page.goto(url);
  const paraphrase = "A pedestrian tripped at Union Square. One person.";
  const category = page.getByRole("combobox", { name: "Incident type" });
  await click("New incident");
  await report.fill(paraphrase);
  await click("Analyze report");
  await state.filter({ hasText: "Rules checked" }).waitFor();
  assert.equal(await category.inputValue(), "");
  assert.ok(await button("Confirm incident").isDisabled());
  await click("Clear session");
  await click("Close console");
  await dialog.waitFor({ state: "hidden" });
  await click("Settings");
  await page.getByLabel("Local Ollama for new reports").check();
  if (process.argv.includes("--voice")) {
    await click("Check Whisper");
    await page.getByText("Whisper endpoint reachable").waitFor();
  }
  await click("Test connection");
  await page.getByText(/Connected · \d+ local model/).waitFor();
  await page
    .getByRole("combobox", { name: "Model", exact: true })
    .selectOption("qwen3:4b");
  await page
    .getByRole("combobox", { name: "Request timeout" })
    .selectOption(String(timeout));
  await page.getByText("Local AI · optional", { exact: true }).evaluate((e) => {
    e.scrollIntoView();
    e.closest("aside").scrollTop -= 95;
  });
  if (!reload) await shot("model");
  await click("Command Center");
  await click("New incident");
  if (reload) {
    const loaded = async () => {
      const res = await context.request.get("http://127.0.0.1:11434/api/ps", {
        maxRedirects: 0,
      });
      assert.ok(res.ok());
      return (await res.json()).models.map((m) => m.name);
    };
    const before = await loaded();
    assert.ok(
      !before.includes("qwen3:4b"),
      "Wait for Qwen to leave memory first",
    );
    for (const mode of ["reload", "warm"]) {
      await turn("Union Square அருகில் fire. மூவர்.");
      assert.match(receipts.at(-1).status, /Validated/);
      assert.equal(await count.inputValue(), "3");
      assert.equal(await category.inputValue(), "Fire");
      assert.equal(await place.inputValue(), "Union Square");
      if (mode === "reload") await shot("mixed");
      await click("Clear session");
    }
    const after = await loaded();
    assert.ok(after.includes("qwen3:4b"));
    assert.deepEqual(errors, []);
    fs.writeFileSync(
      "tests/browser-reload.json",
      JSON.stringify({ before, after, receipts }, null, 2) + "\n",
    );
    return;
  }
  await turn(paraphrase);
  assert.equal(await category.inputValue(), "Fall");
  assert.match(receipts.at(-1).status, /Validated/);
  await shot("paraphrase");
  await click("Clear session");
  for (const [name, text, n] of [
    ["english", "A crash near Union Square. Two people.", 2],
    ["tamil", "மிஷன் பே அருகே விபத்து. மூன்று பேர் காயம்.", 3],
    ["romanized", "Chinatown la vibathu. Rendu peru.", 2],
  ]) {
    await turn(text);
    assert.equal(await count.inputValue(), String(n));
    assert.ok(await button("Confirm incident").isEnabled());
    await shot(name);
    await click("Clear session");
  }
  await turn("Jones Street pakkathula accident aayiduchu. Rendu peru injured.");
  assert.ok(await button("Confirm incident").isDisabled());
  assert.equal(await place.inputValue(), "");
  assert.equal(await count.inputValue(), "2");
  assert.equal(receipts.at(-1).reply, "எந்த இடம் அல்லது தெருச் சந்திப்பு?");
  await shot("clarification");
  await turn("Jones and Ellis Street.");
  assert.equal(await place.inputValue(), "Jones Street & Ellis Street");
  await turn("Correction, three people.");
  assert.equal(await count.inputValue(), "3");
  await shot("correction");
  await turn("Correction, two people.");
  assert.equal(await count.inputValue(), "2");
  assert.equal(await place.inputValue(), "Jones Street & Ellis Street");
  assert.match(receipts.at(-1).reply, /^அறிக்கை தயார்/);
  await shot("review");
  await scan();
  await click("Confirm incident");
  await dialog.waitFor({ state: "hidden" });
  await button("Approve dispatch").waitFor();
  await click("AI Agents");
  await page.locator(".stages button").first().click();
  await page.locator(".history details summary").first().click();
  await page
    .locator(".history details")
    .first()
    .evaluate((e) => e.scrollIntoView({ block: "center" }));
  await shot("history");
  await scan();
  await click("Command Center");
  await click("10×");
  await click("Approve dispatch");
  await page
    .locator(".incident .badge")
    .filter({ hasText: /^Complete$/ })
    .first()
    .waitFor({ timeout: 100000 });
  await shot("completed");
  await click("Analytics");
  const file = page.waitForEvent("download");
  await click("Results JSON");
  const { results, events } = JSON.parse(
    fs.readFileSync(await (await file).path(), "utf8"),
  );
  const r = results.at(-1);
  assert.deepEqual(
    [r.standard_s, r.response_s, r.duration_s, r.status],
    [265, 212, 388, "Complete"],
  );
  const history = events.filter((e) => e.call === 2 && e.stage === 0);
  assert.equal(history.length, 4);
  assert.ok(
    history.some(
      (e) => e.input.startsWith("Ollama") && e.input.includes("Validated"),
    ),
  );
  assert.equal(
    history.filter((e) => e.outcome === "Fallback").length,
    receipts.slice(-4).filter((e) => e.status.includes("fallback")).length,
  );
  assert.deepEqual(errors, []);
  fs.writeFileSync(
    "tests/browser-live.json",
    JSON.stringify({ receipts, history, mission: r }, null, 2) + "\n",
  );
  console.log(
    "Browser verified eight real responses, four committed events and a 388-second mission.",
  );
}
try {
  await verify();
} finally {
  console.log("Errors", errors);
  await browser.close();
}
