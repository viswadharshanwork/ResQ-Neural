import { expect, it } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import { Graph } from "../src/graph";
import { analyze, conversation, type Turn } from "../src/intake";
import { fields } from "../src/ollama";
import cases from "./reports.json";
const g = new Graph(JSON.parse(readFileSync("public/roads.json", "utf8")));
const model = process.env.RESQ_EVAL_MODEL ?? "";
const keys = ["type", "location", "people"] as const;
const stats = (a: number[]) => {
  if (!a.length) return null;
  const sorted = [...a].sort((a, b) => a - b);
  return {
    n: a.length,
    mean: a.reduce((x, y) => x + y, 0) / a.length,
    median:
      (sorted[Math.floor((a.length - 1) / 2)] +
        sorted[Math.floor(a.length / 2)]) /
      2,
    p95: sorted[Math.ceil(0.95 * a.length) - 1],
  };
};
it("scores the fixed multilingual evaluation corpus independently of simulation timing", async () => {
  const rows = [];
  for (const [i, item] of cases.entries()) {
    const turns: Turn[] = [];
    let reason = "";
    try {
      for (const text of item.turns)
        turns.push(
          await analyze(
            text,
            g,
            { enabled: !!model, model, timeout: 60000, fallback: true },
            new AbortController().signal,
          ),
        );
    } catch (e) {
      reason = (e as Error).message;
    }
    const expected = item.expected;
    const r = conversation(turns, "auto");
    const correct = keys.map(
      (k) => !!expected && !reason && r.facts[k] === expected[k],
    );
    const missing =
      !!expected &&
      !reason &&
      keys.every((k) => r.missing.includes(k) === (expected[k] === null));
    const invented =
      !!expected &&
      !reason &&
      keys.some((k) => expected[k] === null && r.facts[k] !== null);
    const valid =
      !!expected &&
      !reason &&
      fields.safeParse({ ...r.facts, evidence: "" }).success;
    const exact = expected ? correct.every(Boolean) : !!reason;
    rows.push({
      id: i + 1,
      group: item.group,
      expected,
      actual: reason ? null : r.facts,
      reason,
      correct,
      missing,
      invented,
      valid,
      exact,
      reply: reason ? "" : r.reply,
      telemetry: turns.map((t) => t.meta),
    });
  }
  const scored = rows.filter((r) => r.expected);
  const accepted = scored.filter((r) => r.valid);
  const attempted = rows.flatMap((r) => r.telemetry);
  const fallback = scored.filter((r) =>
    r.telemetry.some((t) => t.mode === "Offline fallback"),
  );
  const counts = {
    total: rows.length,
    scored: scored.length,
    category: scored.filter((r) => r.correct[0]).length,
    location: scored.filter((r) => r.correct[1]).length,
    people: scored.filter((r) => r.correct[2]).length,
    missing: scored.filter((r) => r.missing).length,
    invented: scored.filter((r) => r.invented).length,
    valid: accepted.length,
    blocked: rows.filter((r) => !r.expected && r.reason).length,
    exact: rows.filter((r) => r.exact).length,
    failures: rows.filter((r) => !r.exact).map((r) => r.id),
    groups: [...new Set(rows.map((r) => r.group))].map((k) => [
      k,
      rows.filter((r) => r.group === k && r.exact).length,
      rows.filter((r) => r.group === k).length,
    ]),
    validatedModelTurns: attempted.filter((t) => t.mode === "Ollama").length,
    turnMs: stats(attempted.map((t) => t.ms)),
    inferenceMs: stats(
      attempted.flatMap((t) => (t.inference === null ? [] : [t.inference])),
    ),
    fallbackCases: fallback.length,
    fallbackExact: fallback.filter((r) => r.exact).length,
  };
  if (process.env.RESQ_SAVE_EVAL) {
    console.log(JSON.stringify(counts));
    writeFileSync(
      model
        ? counts.validatedModelTurns
          ? "tests/ollama-results.json"
          : "tests/fallback-results.json"
        : "tests/offline-results.json",
      JSON.stringify({ model: model || null, counts, rows }, null, 2) + "\n",
    );
  }
  expect(rows.filter((r) => !r.expected && !r.reason)).toHaveLength(0);
  expect(counts.valid).toBe(scored.length);
  expect(counts.invented).toBe(0);
  expect(counts.total).toBeGreaterThanOrEqual(40);
}, 3600000);
