import { mission, reduction } from "./metrics";
import { Engine } from "./engine";
import { intake } from "./agents";
import { scenario } from "./scenarios";
import type { Graph } from "./graph";
export function benchmark(graph: Graph, detailed = false) {
  return graph.city.names.slice(0, 7).flatMap((name, index) => {
    const config = scenario(index, graph.city);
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
      const response = {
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
      return {
        ...(detailed
          ? {
              city: graph.city.id,
              dataset: graph.city.dataset,
              scenario: graph.city.id + "-" + index,
              report: c.text,
              load: config.load,
              cycle: config.cycle,
              saved: c.base.elapsed - c.car.elapsed,
              reductionPct: reduction(c.base.elapsed, c.car.elapsed),
              status: c.status,
              transfer: mission(c, engine.time).transfer_s,
              duration: mission(c, engine.time).duration_s,
              conflicts: engine.logs.filter(
                (e) => e.output === "Conflicting request queued",
              ).length,
              closures: engine.config.closed.length,
              assumptions:
                "Synthetic fleet, capacity, traffic and priority. See SIMULATION.md.",
            }
          : {}),
        ...response,
      };
    });
  });
}
export type Benchmarks = ReturnType<typeof benchmark>;
