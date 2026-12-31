import { benchmark, type Benchmarks } from "./benchmark";
import { Graph, type Roads } from "./graph";
import { Engine, finished, type Action, type State } from "./engine";
import { Clock, Recording } from "./clock";
import { intake } from "./agents";
import { reviewed, type Submission } from "./intake";
const seen = new Set<string>();
import { cityFor, verifyCity, configSchema, type Config } from "./scenarios";
export type Command =
  | { type: "init"; roads: Roads; config: Config; speed: number }
  | { type: "reset"; config: Config; demo?: boolean }
  | { type: "report"; submission: Submission }
  | { type: "play" | "pause" | "live" | "benchmark" }
  | { type: "seek" | "speed"; value: number }
  | { type: "act"; action: Exclude<Action, { type: "add" }> };
export type View = State & {
  benchmarks?: Benchmarks;
  running: boolean;
  replay: boolean;
  speed: number;
  end: number;
  initial: Config;
};
let benchmarks: Benchmarks | undefined;
let graph: Graph, engine: Engine, initial: Config, live: Engine | undefined;
let clock = new Clock(),
  history = new Recording<Action>();
function publish(created?: number, reset?: boolean) {
  const view: View = {
    benchmarks,
    ...engine.snapshot(),
    running: clock.running,
    replay: !!live,
    speed: clock.speed,
    end: history.end,
    initial,
  };
  self.postMessage({ view, created, reset });
}
function act(a: Action) {
  if (live) throw Error("Return to live state before editing.");
  engine.apply(a);
  history.record(engine.time, a);
}
function reset(config: Config) {
  const valid = configSchema.parse(config);
  verifyCity(valid, graph.city);
  if (valid.closed.some((i) => !graph.edges[i])) throw Error("Unknown road.");
  const reports = valid.reports.map((t) => {
    const t0 = performance.now();
    const report = intake(t, graph);
    return { report, reportStart: performance.now() - t0 };
  });
  seen.clear();
  live = undefined;
  initial = valid;
  engine = new Engine(graph, initial);
  const speed = clock.speed;
  clock = new Clock();
  clock.speed = speed;
  history = new Recording();
  for (const parsed of reports) act({ type: "add", ...parsed });
}
function seek(to: number) {
  clock.pause();
  live ??= engine;
  engine = new Engine(graph, initial);
  history.restore(
    to,
    (a) => engine.apply(a),
    () => engine.tick(),
  );
}
function tick() {
  engine.tick();
  if (live) {
    for (const e of history.events)
      if (e.time === engine.time) engine.apply(e.action);
    if (engine.time >= history.end) clock.pause();
  } else {
    history.end = engine.time;
    const active = engine.calls.some(
      (c) =>
        c.status === "Responding" ||
        c.status === "Transfer" ||
        c.status === "On scene" ||
        (c.status === "Complete" && !c.base?.done),
    );
    if ((!active && !Object.keys(engine.lights).length) || engine.time >= 14400)
      clock.pause();
  }
}
self.onmessage = ({ data: m }: MessageEvent<Command>) => {
  const started = performance.now();
  try {
    switch (m.type) {
      case "benchmark":
        benchmarks = benchmark(graph, true);
        break;
      case "init":
        graph = new Graph(m.roads, cityFor(m.config.city));
        reset(m.config);
        clock.speed = m.speed;
        break;
      case "reset":
        reset(m.config);
        if (m.demo) {
          clock.speed = 10;
          benchmarks = undefined;
        }
        break;
      case "act":
        act(m.action);
        if (m.action.type === "approve") clock.start(performance.now());
        break;
      case "report": {
        const report = reviewed(m.submission, graph, seen);
        if (engine.calls.length >= 12)
          throw Error("Scenario limit reached. Reset to start a new exercise.");
        act({
          type: "add",
          report,
          reportStart: report.telemetry.reduce((total, e) => total + e.ms, 0),
        });
        seen.add(m.submission.id);
        publish(engine.calls.length);
        return;
      }
      case "speed":
        clock.speed = m.value;
        break;
      case "pause":
        clock.pause();
        break;
      case "play":
        if (live && engine.time >= history.end) seek(0);
        if (
          live ||
          engine.calls.some(
            (c) =>
              c.car &&
              (!finished(c) || (c.status === "Complete" && !c.base?.done)),
          ) ||
          Object.keys(engine.lights).length
        )
          clock.start(performance.now());
        break;
      case "seek":
        seek(Math.min(history.end, Math.max(0, m.value)));
        break;
      case "live":
        if (live) {
          clock.pause();
          engine = live;
          live = undefined;
        }
        break;
    }
    publish(undefined, m.type === "reset");
  } catch (e) {
    const message = String(e instanceof Error ? e.message : e);
    if (m.type === "report" && !live) {
      engine.log(0, 0, "Report validation", message, started, "Failure");
      publish();
    }
    self.postMessage({ error: message });
  }
};
setInterval(() => {
  if (!clock.running) return;
  const before = engine.time;
  clock.update(performance.now(), tick);
  if (before !== engine.time) publish();
}, 30);
