import { Engine } from "./engine";
import { intake } from "./agents";
import { scenario, names } from "./scenarios";
import type { Graph } from "./graph";
export function benchmark(graph: Graph) {
  return names.slice(0, 7).flatMap((name, index) => {
    const config = scenario(index);
    const engine = new Engine(graph, config);
    for (const text of config.reports)
      engine.apply({ type: "add", report: intake(text, graph) });
    for (const call of engine.calls)
      engine.apply({
        type: "approve",
        id: call.id,
        unit: call.rank[0].unit,
        revision: call.revision,
      });
    while (
      engine.time < 3600 &&
      (engine.calls.some((c) => c.status !== "Complete" || !c.base?.done) ||
        Object.keys(engine.lights).length)
    )
      engine.tick();
    return engine.calls.map((c) => {
      if (!c.base?.done || !c.car?.done || c.status !== "Complete")
        throw Error("Incomplete benchmark for " + name);
      return {
        name,
        index,
        seed: config.seed,
        id: c.id,
        unit: engine.units[c.unit].id,
        standard: c.base.elapsed,
        optimized: c.car.elapsed,
        standardWait: c.base.wait,
        optimizedWait: c.car.wait,
        priorities: c.car.priority.length,
        standardMeters: Math.round(c.base.distance),
        optimizedMeters: Math.round(c.car.distance),
      };
    });
  });
}
export type Benchmarks = ReturnType<typeof benchmark>;
