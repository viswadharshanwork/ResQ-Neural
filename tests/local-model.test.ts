import { it, expect } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import { Graph } from "../src/graph";
import { analyze, conversation, type Turn } from "../src/intake";
import type { infer } from "../src/ollama";
import original from "./reports.json";
import held from "./holdout.json";

const fields = ["type", "location", "people"] as const;
const model = "qwen3:4b";
const run = process.env.RESQ_LIVE_RUN;
type Packet = Awaited<ReturnType<typeof infer>>;
type Target = {
  type: string | null;
  location: string | null;
  people: number | null;
};
type RecordRow = {
  id: number;
  group: string;
  expected: Target | null;
  offline: Target | null;
  result: Target | null;
  missing: string[];
  reply: string;
  rejected: string;
  events: { packet: Packet | null; meta: Turn["meta"] }[];
};

it("keeps the frozen multilingual test set disjoint from development inputs", () => {
  const seen = new Set(original.flatMap((r) => r.turns));
  const instructions = readFileSync("src/ollama.ts", "utf8");
  expect(held).toHaveLength(32);
  for (const r of held)
    for (const t of r.turns) {
      expect(seen.has(t)).toBe(false);
      expect(instructions.includes(t)).toBe(false);
    }
  expect(new Set(held.map((r) => r.group)).size).toBe(4);
});
function score(rows: RecordRow[]) {
  const accepted = rows.filter((r) => r.expected);
  const single = accepted.filter((r) => r.events.length === 1);
  const all = accepted.flatMap((r) => r.events);
  const exact = (a: Target | null | undefined, b: Target | null) =>
    !!a && !!b && fields.every((k) => a[k] === b[k]);
  const raw = (r: RecordRow) => r.events[0]?.packet?.data;
  const fallback = accepted.filter((r) =>
    r.events.some((e) => e.meta.mode === "Offline fallback"),
  );
  const values = all
    .flatMap((e) => (e.packet ? [e.packet.ms] : []))
    .sort((x, y) => x - y);
  return {
    cases: rows.length,
    scored: accepted.length,
    blocked: rows.filter((r) => !r.expected && r.rejected).length,
    turns: all.length,
    validPackets: values.length,
    validated: all.filter((e) => e.meta.mode === "Ollama").length,
    rawSingle: single.length,
    rawSingleExact: single.filter((r) => exact(raw(r), r.expected)).length,
    rawSingleFields: fields.map(
      (k) => single.filter((r) => raw(r)?.[k] === r.expected![k]).length,
    ),
    rawFilledUnknown: single.filter((r) =>
      fields.some((k) => r.expected![k] === null && raw(r)?.[k] != null),
    ).length,
    offlineExact: accepted.filter((r) => exact(r.offline, r.expected)).length,
    resultExact: accepted.filter((r) => exact(r.result, r.expected)).length,
    resultFields: fields.map(
      (k) => accepted.filter((r) => r.result?.[k] === r.expected![k]).length,
    ),
    resultFilledUnknown: accepted.filter((r) =>
      fields.some((k) => r.expected![k] === null && r.result?.[k] != null),
    ).length,
    missingExact: accepted.filter((r) =>
      fields.every((k) => r.missing.includes(k) === (r.expected![k] === null)),
    ).length,
    fallback: fallback.length,
    fallbackExact: fallback.filter((r) => exact(r.result, r.expected)).length,
    failedResultIDs: accepted
      .filter((r) => !exact(r.result, r.expected))
      .map((r) => r.id),
    meanMs: values.length
      ? values.reduce((x, y) => x + y, 0) / values.length
      : null,
    medianMs: !values.length
      ? null
      : (values[Math.floor((values.length - 1) / 2)] +
          values[Math.floor(values.length / 2)]) /
        2,
    p95Ms: values[Math.ceil(values.length * 0.95) - 1] ?? null,
  };
}
const api = async (path: string) => {
  const res = await fetch("http://127.0.0.1:11434/api/" + path, {
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw Error("Local service failed " + res.status);
  return res.json();
};
if (run)
  it("runs real Ollama inference, scoring raw single turns separately from reviewed fields", async () => {
    if (!["development", "holdout"].includes(run))
      throw Error("Invalid run name");
    const cases = run === "holdout" ? held : original;
    const info = (await api("tags")).models.find(
      (m: { name: string }) => m.name === model,
    );
    expect(info?.details?.quantization_level).toBe("Q4_K_M");
    const version = await api("version");
    const before = await api("ps");
    const g = new Graph(JSON.parse(readFileSync("public/roads.json", "utf8")));
    const rows: RecordRow[] = [];
    for (const [index, r] of cases.entries()) {
      const turns: Turn[] = [],
        baseline: Turn[] = [],
        events: RecordRow["events"] = [];
      let rejected = "";
      for (const raw of r.turns) {
        const ctrl = new AbortController();
        const options = {
          model,
          enabled: false,
          timeout: 60000,
          fallback: true,
        };
        try {
          baseline.push(await analyze(raw, g, options, ctrl.signal));
        } catch (e) {
          rejected = (e as Error).message;
          break;
        }
        let packet: Packet | null = null;
        const t = await analyze(
          raw,
          g,
          { ...options, enabled: true },
          ctrl.signal,
          null,
          (res) => {
            packet = res;
          },
        );
        turns.push(t);
        events.push({ packet, meta: t.meta });
      }
      const resolved = conversation(turns, "auto");
      rows.push({
        id: index + 1,
        group: r.group,
        expected: r.expected,
        offline: rejected ? null : conversation(baseline, "auto").facts,
        result: rejected ? null : resolved.facts,
        missing: resolved.missing,
        reply: resolved.reply,
        rejected,
        events,
      });
      if (index % 10 === 0)
        console.log(run, index + 1, events.at(-1)?.meta.mode);
    }
    const groups = Object.fromEntries(
      [...new Set(cases.map((r) => r.group))].map((k) => [
        k,
        score(rows.filter((r) => r.group === k)),
      ]),
    );
    const totals = score(rows),
      after = await api("ps");
    const record = { run, version, info, before, after, totals, groups, rows };
    console.log(JSON.stringify(totals));
    writeFileSync(
      "tests/qwen-" + run + ".json",
      JSON.stringify(record, null, 2) + "\n",
    );
    expect(totals.validPackets).toBeGreaterThan(0);
    for (const event of rows.flatMap((r) => r.events)) {
      if (event.packet) {
        expect(event.packet.generatedTokens).toBeGreaterThan(0);
        expect(event.packet.serverMs).toBeGreaterThan(0);
      }
    }
    expect(totals.blocked).toBe(cases.filter((c) => !c.expected).length);
    expect(totals.turns).toBe(
      cases.filter((c) => c.expected).reduce((s, c) => s + c.turns.length, 0),
    );
    expect(
      after.models.find((m: { name: string }) => m.name === model)?.size_vram,
    ).toBeGreaterThan(0);
  }, 3600000);
