import { it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { Engine } from "../src/engine";
import { Graph } from "../src/graph";
import { mission, reduction } from "../src/metrics";
import { signalState } from "../src/signals";
import { intake } from "../src/agents";
import { scenario } from "../src/scenarios";
import { importConfig } from "../src/common";
import { benchmark } from "../src/benchmark";

const graph = new Graph(JSON.parse(readFileSync("public/roads.json", "utf8")));
function active() {
  const engine = new Engine(graph, scenario(0));
  engine.apply({
    type: "add",
    report: intake(engine.config.reports[0], graph),
  });
  const c = engine.calls[0];
  engine.apply({
    type: "approve",
    id: 1,
    unit: c.rank[0].unit,
    revision: c.revision,
  });
  return { engine, c };
}
it("preserves all nine v1.0.0 paired results across seven scenarios", () => {
  const original = JSON.parse(
    readFileSync("screenshots/v1.1.0/before/benchmarks.json", "utf8"),
  );
  expect(benchmark(graph)).toEqual(original);
  expect(reduction(265, 212)).toBe(20);
  expect(reduction(103, 103)).toBe(0);
  expect(reduction(0, 0)).toBe(0);
});
it("records both legs and freezes totals on release", () => {
  const { engine, c } = active();
  for (let i = 0; i < 212; i++) engine.tick();
  expect(mission(c, engine.time)).toMatchObject({
    response_m: 2058,
    transfer_m: null,
    mission_m: 2058,
    scene_at_s: 212,
    hospital_at_s: null,
  });
  for (let i = 212; i < 388; i++) engine.tick();
  const totals = mission(c, engine.time);
  expect(totals).toMatchObject({
    duration_s: 388,
    scene_s: 8,
    transfer_s: 168,
    hospital_at_s: 388,
  });
  expect(totals.mission_m).toBe(
    Math.round(c.car!.distance + c.transfer!.distance),
  );
  expect(totals.unique_priorities).toBe(
    new Set([...c.car!.priority, ...c.transfer!.priority]).size,
  );
  expect(totals.total_wait_s).toBe(c.car!.wait + c.transfer!.wait);
  expect(engine.units[c.unit].assignment).toBe(0);
  engine.tick();
  expect(mission(c, engine.time)).toEqual(totals);
});
it("exposes requested, granted, restoring and restored states from real transitions", () => {
  const { engine } = active();
  const states = new Set<string>();
  for (let i = 0; i < 212; i++) {
    engine.tick();
    for (const n of [
      ...Object.keys(engine.lights),
      ...Object.keys(engine.restored),
    ]) {
      const state = signalState(engine, +n);
      if (state.state === "Requested") expect(state.direction).toBe("Stop");
      if (state.state === "Granted") expect(state.direction).not.toBe("Stop");
      states.add(state.state);
    }
  }
  expect(states).toEqual(
    new Set(["Requested", "Granted", "Restoring", "Restored"]),
  );
});
it("distinguishes the owner from a queued call and clears a cancelled request", () => {
  const engine = new Engine(graph, scenario(6));
  for (const text of engine.config.reports)
    engine.apply({ type: "add", report: intake(text, graph) });
  for (const call of engine.calls)
    engine.apply({
      type: "approve",
      id: call.id,
      unit: call.rank[0].unit,
      revision: call.revision,
    });
  while (engine.time < 30 && !engine.lights[334]?.conflict) engine.tick();
  const light = engine.lights[334];
  expect(light.queued).toHaveLength(1);
  const id = light.queued![0];
  expect(light.owner).not.toBe(id);
  engine.apply({ type: "cancel", id });
  expect(engine.lights[334]).toMatchObject({
    owner: light.owner,
    queued: [],
    conflict: false,
  });
});
it("blocks invalid capacity and assigned-unit changes atomically", () => {
  const { engine, c } = active();
  const before = structuredClone(engine.snapshot());
  for (const value of [-1, 21, NaN, 2.5])
    expect(() =>
      engine.apply({ type: "capacity", hospital: 0, value }),
    ).toThrow();
  expect(() =>
    engine.apply({ type: "capacity", hospital: 40, value: 1 }),
  ).toThrow();
  expect(() => engine.apply({ type: "availability", unit: c.unit })).toThrow();
  expect(() => engine.apply({ type: "reject", id: 1 })).toThrow();
  expect(engine.snapshot()).toEqual(before);
});
it("preserves traveled edges on reroute and freezes a cancelled mission", () => {
  const { engine, c } = active();
  for (let i = 0; i < 40; i++) engine.tick();
  const edges = c.car!.traveled.slice();
  expect(edges.length).toBeGreaterThan(0);
  engine.apply({ type: "reroute", id: 1 });
  expect(c.car!.traveled).toEqual(edges);
  engine.apply({ type: "cancel", id: 1 });
  engine.tick();
  expect(mission(c, engine.time)).toMatchObject({
    duration_s: 40,
    hospital_at_s: null,
    transfer_m: null,
  });
});
it("validates the scenario, road references and intake before replacing a run", () => {
  const cfg = scenario(0);
  expect(importConfig(JSON.stringify(cfg), graph)).toEqual(cfg);
  for (const file of [
    "{",
    "null",
    JSON.stringify({ ...cfg, closed: [1000000] }),
    JSON.stringify({ ...cfg, reports: ["ambiguous"] }),
    JSON.stringify({ ...cfg, cycle: 9 }),
    JSON.stringify({ ...cfg, version: "2.0" }),
  ]) {
    expect(() => importConfig(file, graph)).toThrow();
  }
});
