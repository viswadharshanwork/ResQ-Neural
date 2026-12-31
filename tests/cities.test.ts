import { it, expect, vi, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { Graph, dist } from "../src/graph";
import { Engine, type Action } from "../src/engine";
import { intake } from "../src/agents";
import { analyze, extract, conversation } from "../src/intake";
import { scenario, sf, madurai, cityFor } from "../src/scenarios";
import { Recording } from "../src/clock";
import { loadCity } from "../src/dataset";
import { importConfig } from "../src/common";
import { benchmark } from "../src/benchmark";
import anchors from "../src/madurai-landmarks.json";
const read = (f: string) => JSON.parse(readFileSync(f, "utf8"));
const g = new Graph(read("public/madurai/roads.json"), madurai);
const original = new Graph(read("public/roads.json"));
afterEach(() => vi.unstubAllGlobals());
it("checks every projected road segment and directed edge against the rendered geometry", () => {
  const forward = new Set<string>(),
    paths = new Set<string>();
  for (const [level, one, , ...ids] of g.data.streets) {
    if (!madurai.speeds[level]) throw Error("Unexpected class");
    for (let i = 1; i < ids.length; i++) {
      const a = ids[i - 1],
        b = ids[i];
      if (!dist(g.points[a], g.points[b])) throw Error("Zero length");
      forward.add(a + ":" + b);
      if (!one) forward.add(b + ":" + a);
    }
  }
  for (const e of g.edges) {
    paths.add(e.path.join(","));
    if (
      e.path[0] !== e.a ||
      e.path.at(-1) !== e.b ||
      !Number.isFinite(e.length) ||
      e.length <= 0
    )
      throw Error("Bad edge");
    for (let i = 1; i < e.path.length; i++)
      if (!forward.delete(e.path[i - 1] + ":" + e.path[i]))
        throw Error("Repeated or reversed segment");
  }
  expect(forward.size).toBe(0);
  expect(paths.size).toBe(40856);
  expect(
    g.points.every(
      ([x, y]) => x >= -5609 && x <= 5609 && y >= -4867 && y <= 4978,
    ),
  ).toBe(true);
});
it("reaches all endpoints forward and backward and validates source offsets", () => {
  for (const reverse of [true, false]) {
    const adjacency = new Map<number, number[]>();
    for (const e of g.edges) {
      const [a, b] = reverse ? [e.b, e.a] : [e.a, e.b];
      if (!adjacency.has(a)) adjacency.set(a, []);
      adjacency.get(a)!.push(b);
    }
    const visited = new Set([madurai.conflict[0]]);
    for (const a of visited) for (const b of adjacency.get(a)!) visited.add(b);
    expect(visited.size).toBe(16102);
    expect(visited.size).toBe(g.out.size);
  }
  for (const p of Object.values(anchors)) {
    const xy: [number, number] = [
      (p.lon - 78.126) * 109980,
      (9.91 - p.lat) * 110610,
    ];
    expect(g.nearest(xy)).toBe(p.node);
    expect(Math.round(dist(xy, g.points[p.node]))).toBe(p.offsetM);
    const plan = g.route(p.node, 5123, scenario(0, madurai))!;
    let node = p.node;
    for (const id of plan.ids) {
      expect(g.edges[id].a).toBe(node);
      node = g.edges[id].b;
    }
    expect(node).toBe(5123);
  }
});
it("loads only requested local assets and rejects missing or mismatched files", async () => {
  const request = vi.fn(async (url: string) =>
    Response.json(read("public" + url)),
  );
  vi.stubGlobal("fetch", request);
  const result = await loadCity(madurai, new AbortController().signal);
  expect(result.g.city.id).toBe("mdu");
  expect(request.mock.calls.map((c) => c[0])).toEqual([
    "/madurai/roads.json",
    "/madurai/land.json",
  ]);
  request.mockImplementation(async () => new Response(null, { status: 404 }));
  await expect(loadCity(sf, new AbortController().signal)).rejects.toThrow();
  request.mockImplementation(async () =>
    Response.json({ points: [], streets: [] }),
  );
  await expect(loadCity(sf, new AbortController().signal)).rejects.toThrow();
});
it("isolates city resources, scenario JSON and legacy imports", () => {
  expect(() => cityFor("invalid")).toThrow();
  const cfg = scenario(2, madurai);
  expect(importConfig(JSON.stringify(cfg), g)).toEqual(cfg);
  expect(() => importConfig(JSON.stringify(cfg), original)).toThrow();
  expect(() =>
    importConfig(JSON.stringify({ ...cfg, dataset: "stale" }), g),
  ).toThrow();
  const legacy: Partial<typeof cfg> = scenario(0);
  delete legacy.city;
  delete legacy.dataset;
  expect(importConfig(JSON.stringify(legacy), original)).toEqual(scenario(0));
  expect(() => importConfig(JSON.stringify(legacy), g)).toThrow();
  const engine = new Engine(g, cfg);
  engine.units[1].offline = true;
  engine.config.capacity[2] = 0;
  expect(new Engine(g, cfg).units[1].offline).toBe(false);
  expect(new Engine(original, scenario(0)).units[0].id).toBe("AMB-12");
  expect(() => new Engine(original, cfg)).toThrow();
});
it.each([sf, madurai])(
  "reproduces both legs and all recorded benchmarks for $id",
  (city) => {
    const results = benchmark(city === sf ? original : g, true);
    expect(results).toEqual(read("tests/" + city.id + "-benchmarks.json"));
    expect(
      results.every((r) => r.status === "Complete" && r.transfer! > 0),
    ).toBe(true);
    expect(results[0].unit).not.toBe(results[4].unit);
    expect(results[1].unit).not.toBe(results[2].unit);
    expect(results[5].closures).toBeGreaterThan(0);
    expect(results[7].conflicts).toBeGreaterThan(0);
  },
  30000,
);
it("replays the Madurai diversion and restores all signals", () => {
  const cfg = scenario(4, madurai),
    engine = new Engine(g, cfg),
    journal = new Recording<Action>();
  const act = (a: Action) => {
    engine.apply(a);
    journal.record(engine.time, a);
  };
  act({ type: "add", report: intake(cfg.reports[0], g) });
  const call = engine.calls[0];
  act({
    type: "approve",
    id: 1,
    unit: call.rank[0].unit,
    revision: call.revision,
  });
  const before = call.car!.plan.ids.slice();
  for (let i = 0; i < 1100; i++) engine.tick();
  expect(call.car!.plan.ids).not.toEqual(before);
  expect(engine.logs.some((l) => l.output === "Normal cycle restored")).toBe(
    true,
  );
  expect(engine.lights).toEqual({});
  const replay = new Engine(g, cfg);
  journal.restore(
    1100,
    (a) => replay.apply(a),
    () => replay.tick(),
  );
  expect(replay.calls).toEqual(engine.calls);
  expect(replay.config).toEqual(engine.config);
});
it("limits landmark resolution to one active-city match", () => {
  for (const raw of [
    "மாட்டுத்தாவணி அருகே கார் விபத்து நடந்துள்ளது. இரண்டு பேர் காயமடைந்துள்ளனர். ஆம்புலன்ஸ் தேவை.",
    "Mattuthavani pakkathula car accident aayiduchu. Rendu peru injured.",
  ]) {
    expect(extract(raw, g).facts).toMatchObject({
      location: "Mattuthavani",
      type: "Traffic collision",
      people: 2,
    });
    expect(extract(raw, original).facts.location).toBeNull();
  }
  for (const text of [
    "Anna Nagar or Sellur",
    "Union Square",
    "San Francisco",
    "Vaigai bridge",
    "Sellur or Union Square",
    "Anna Nagari",
  ])
    expect(extract(text, g).facts.location).toBeNull();
  expect(extract("கோரிப்பாளையம்".normalize("NFD"), g).facts.location).toBe(
    "Goripalayam",
  );
});
it("clarifies missing places and recovers locally when AI is unreachable", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
  const turn = (s: string) =>
    analyze(
      s,
      g,
      { enabled: true, model: "qwen3:4b", fallback: true, timeout: 500 },
      new AbortController().signal,
    );
  const a = await turn("Fire near a bridge, three people.");
  expect(conversation([a], "en").missing).toEqual(["location"]);
  const b = await turn("Kamarajar Bridge");
  expect(b.meta.mode).toBe("Offline fallback");
  expect(conversation([a, b], "en").facts).toMatchObject({
    location: "Kamarajar Bridge",
    people: 3,
  });
});
