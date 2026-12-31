import { createServer } from "vite";
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const read = (path) => JSON.parse(readFileSync(path, "utf8"));
const vite = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
});
try {
  const { madurai } = await vite.ssrLoadModule("/src/scenarios.ts");
  const { Graph } = await vite.ssrLoadModule("/src/graph.ts");
  const { analyze } = await vite.ssrLoadModule("/src/intake.ts");
  const g = new Graph(read("public/madurai/roads.json"), madurai);
  const model = "qwen3:4b";
  const tags = await (
    await fetch("http://127.0.0.1:11434/api/tags", { redirect: "error" })
  ).json();
  const tag = tags.models.find(
    (m) => m.name === model && !m.remote_host && !m.remote_model,
  );
  assert.equal(tag?.details?.quantization_level, "Q4_K_M");
  const rows = [];
  for (const [group, text, expected] of read("tests/madurai-holdout.json")) {
    const ctrl = new AbortController();
    const options = { model, enabled: false, timeout: 120000, fallback: true };
    const offline = (await analyze(text, g, options, ctrl.signal)).facts
      .location;
    let generated = null;
    const live = await analyze(
      text,
      g,
      { ...options, enabled: true },
      ctrl.signal,
      null,
      (packet) => {
        generated = packet;
      },
    );
    rows.push({
      group,
      text,
      expected,
      offline,
      generated,
      review: live.facts.location,
      meta: live.meta,
    });
  }
  const summary = Object.fromEntries(
    [...new Set(rows.map((r) => r.group))].map((group) => {
      const samples = rows.filter((r) => r.group === group);
      const count = (fn) => samples.filter(fn).length;
      return [
        group,
        {
          total: samples.length,
          offline: count((r) => r.offline === r.expected),
          raw: count((r) => r.generated?.data.location === r.expected),
          valid: count((r) => r.generated),
          accepted: count((r) => r.meta.mode === "Ollama"),
          review: count((r) => r.review === r.expected),
        },
      ];
    }),
  );
  console.table(summary);
  assert.ok(rows.some((r) => r.generated?.generatedTokens > 0));
  writeFileSync(
    "tests/madurai-results.json",
    JSON.stringify({ tag, summary, rows }, null, 2) + "\n",
  );
} finally {
  await vite.close();
}
