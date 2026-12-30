import { chromium } from "playwright";
import { resolve } from "node:path";
import fs from "node:fs";
import assert from "node:assert/strict";
const wav = resolve(".research/call.wav");
assert.ok(fs.existsSync(wav), "Generate the synthetic WAV first.");
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
    "--use-file-for-fake-audio-capture=" + wav + "%noloop",
  ],
});
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  p.setDefaultTimeout(16000);
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await p.goto(process.env.RESQ_URL || "http://127.0.0.1:5173");
  await click("New incident");
  await p.getByRole("combobox", { name: "Speech input" }).selectOption("local");
  await p
    .getByRole("combobox", { name: "Language", exact: true })
    .selectOption("en");
  await click("Record");
  await p.getByText("Recording", { exact: true }).waitFor();
  await p.waitForTimeout(5700);
  await click("Stop");
  await p
    .getByText(/Speech · .* ms/)
    .first()
    .waitFor();
  const t = await p.locator("dialog textarea").first().inputValue();
  console.log("Synthetic microphone", t);
  assert.match(t, /accident/i);
  await click("Analyze report");
  await p
    .locator(".review")
    .getByText(/Speech .* ms/)
    .waitFor();
  await p.screenshot({ path: "screenshots/v1.2.0/voice-fixture.png" });
  console.log(await p.locator(".review [role=status]").textContent());
  await click("Cancel");
  await p.evaluate(() => {
    const play = HTMLMediaElement.prototype.play;
    window.heard = [];
    HTMLMediaElement.prototype.play = async function () {
      await play.call(this);
      window.heard.push(this.duration);
    };
  });
  await click("Settings");
  await p.getByLabel("Enable local speech output").check();
  for (const [id, lang] of [
    ["ta", "Tamil"],
    ["en", "English"],
  ]) {
    await p
      .getByRole("combobox", { name: "Language", exact: true })
      .selectOption(id);
    await p
      .getByRole("combobox", { name: lang + " voice" })
      .selectOption("eSpeak NG");
    const n = await p.evaluate(() => window.heard.length);
    await click("Test voice");
    await p.waitForFunction((n) => window.heard.length > n, n);
    console.log(
      lang,
      "synthetic playback duration (s)",
      await p.evaluate(() => window.heard.at(-1)),
    );
    await click("Stop");
  }
  await p.getByText("Language & voice", { exact: true }).evaluate((e) => {
    e.scrollIntoView();
    e.closest("aside").scrollTop -= 84;
  });
  await p.screenshot({ path: "screenshots/v1.2.0/voices.png" });
  const rejected = await p.request.post("http://127.0.0.1:8765/speak", {
    headers: {
      Origin: "https://example.invalid",
      "X-ResQ-Language": "en",
      "Content-Type": "application/octet-stream",
    },
    data: "Synthetic",
  });
  assert.equal(rejected.status(), 403);
} finally {
  await browser.close();
}
