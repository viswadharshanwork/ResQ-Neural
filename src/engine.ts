import type { Telemetry } from "./intake";
import { coordinate, type Lights } from "./corridor";
import { recommend, assess } from "./agents";
import { Graph, type Plan } from "./graph";
import { verifyCity, type Config, type Category } from "./scenarios";
import { advance, detour, normal, vehicle, type Vehicle } from "./motion";
export type Report = {
  transcript?: string[];
  telemetry?: Telemetry[];
  text: string;
  type: Category;
  location: string;
  node: number;
  people: number | null;
  service: string;
  advanced: boolean;
  source: string;
  summary: string;
  explanation: string;
};
export type Candidate = { unit: number; route: Plan; standard: Plan };
export type Call = Report & {
  id: number;
  status:
    | "Review"
    | "Responding"
    | "On scene"
    | "Transfer"
    | "Complete"
    | "Cancelled"
    | "Rejected"
    | "Capacity hold";
  rank: Candidate[];
  excluded: string[];
  unit: number;
  hospital: number;
  start: number;
  arrival: number;
  created: number;
  transferStart?: number;
  closed?: number;
  car?: Vehicle;
  base?: Vehicle;
  transfer?: Vehicle;
  revision: number;
};
export const stages = [
  "Emergency intake",
  "Incident assessment",
  "Fleet availability",
  "Route intelligence",
  "Dispatch ranking",
  "Green corridor",
  "Hospital coordination",
  "Analytics",
];
export const finished = (c: Call) =>
  ["Cancelled", "Complete", "Rejected"].includes(c.status);
export type Action =
  | { type: "add"; report: Report; reportStart?: number }
  | { type: "approve"; id: number; unit: number; revision: number }
  | { type: "cancel" | "reject" | "reroute"; id: number }
  | { type: "close"; edge: number }
  | { type: "availability"; unit: number }
  | { type: "capacity"; hospital: number; value: number };
export type Log = {
  city: string;
  time: number;
  stage: number;
  input: string;
  output: string;
  ms: number;
  outcome: "Success" | "Fallback" | "Failure";
  call: number;
};
export class Engine {
  lights: Lights = {};
  restored: Record<number, number> = {};
  time = 0;
  calls: Call[] = [];
  logs: Log[] = [];
  units: (Graph["city"]["fleet"][number] & { assignment: number })[];
  config: Config;
  graph: Graph;
  constructor(graph: Graph, config: Config) {
    verifyCity(config, graph.city);
    this.units = graph.city.fleet.map((u) => ({ ...u, assignment: 0 }));
    this.graph = graph;
    this.config = structuredClone(config);
    if (config.index === 6) {
      this.units[0].node = graph.city.conflict[1];
      this.units[1].node = graph.city.conflict[2];
    }
    this.units.forEach((u, i) => (u.offline = config.offline[i]));
  }
  log(
    call: number,
    stage: number,
    input: string,
    output: string,
    since = performance.now(),
    outcome: Log["outcome"] = "Success",
  ) {
    this.logs.push({
      city: this.graph.city.id,
      time: this.time,
      call,
      stage,
      input,
      output,
      ms: performance.now() - since,
      outcome,
    });
  }
  rank(c: Call) {
    const r = recommend(this.graph, this.units, c, this.config, this.time);
    c.rank = r.rank;
    c.excluded = r.excluded;
    c.revision++;
    const first = r.rank[0];
    const outputs = [
      r.eligible + " eligible units",
      r.rank.length + " reachable routes",
      first
        ? this.units[first.unit].id + " fastest • " + first.route.eta + " s"
        : "No eligible route",
    ];
    outputs.forEach((output, i) =>
      this.logs.push({
        city: this.graph.city.id,
        stage: i + 2,
        input: [
          c.advanced ? "Advanced required" : "Any ambulance",
          c.location,
          "Road ETA",
        ][i],
        output,
        time: this.time,
        call: c.id,
        ms: r.timing[i],
        outcome: !first && i === 2 ? "Failure" : "Success",
      }),
    );
  }
  refresh() {
    for (const c of this.calls) if (c.status === "Review") this.rank(c);
  }
  apply(a: Action) {
    const cfg = this.config;
    if (a.type === "add") {
      const assessed = performance.now();
      const advanced = assess(a.report.type, a.report.people, cfg.threshold);
      const c: Call = {
        ...a.report,
        advanced,
        id: this.calls.length + 1,
        status: "Review",
        start: 0,
        arrival: -1,
        created: this.time,
        hospital: -1,
        unit: -1,
        rank: [],
        excluded: [],
        revision: 0,
      };
      if (c.telemetry?.length) {
        for (const [i, t] of c.telemetry.entries()) {
          this.logs.push({
            city: this.graph.city.id,
            time: this.time,
            call: c.id,
            stage: 0,
            ms: t.ms,
            outcome: t.mode === "Offline fallback" ? "Fallback" : "Success",
            input: [
              t.mode,
              t.model,
              t.language,
              t.status,
              t.inference !== null
                ? "Inference " + t.inference.toFixed(1) + " ms"
                : "",
              t.speech !== null ? "Speech " + t.speech.toFixed(1) + " ms" : "",
            ]
              .filter(Boolean)
              .join(" · "),
            output:
              "Turn " +
              (i + 1) +
              " · " +
              (i === c.telemetry.length - 1
                ? c.type + " · " + c.location
                : "Clarification history"),
          });
        }
      } else
        this.log(
          c.id,
          0,
          c.source,
          c.type + " • " + c.location,
          a.reportStart === undefined
            ? undefined
            : performance.now() - a.reportStart,
          c.source.includes("fallback") ? "Fallback" : "Success",
        );
      this.log(
        c.id,
        1,
        c.type,
        c.advanced ? "Advanced capability required" : "Standard eligible",
        assessed,
      );
      this.calls.push(c);
      this.rank(c);
      return;
    }
    if (a.type === "availability") {
      const u = this.units[a.unit];
      if (!u || u.assignment)
        throw Error("Only unassigned units can change availability.");
      u.offline = !u.offline;
      this.refresh();
      return;
    }
    if (a.type === "capacity") {
      if (
        !Number.isInteger(a.hospital) ||
        !this.graph.city.facilities[a.hospital] ||
        !Number.isInteger(a.value) ||
        a.value < 0 ||
        a.value > 20
      )
        throw Error("Choose a facility and 0–20 free spaces.");
      cfg.capacity[a.hospital] = a.value;
      return;
    }
    if (a.type === "close") {
      const e = this.graph.edges[a.edge];
      const ids = this.graph.edges
        .filter(
          (x) => (x.a === e.a && x.b === e.b) || (x.a === e.b && x.b === e.a),
        )
        .map((x) => x.id);
      const next = cfg.closed.includes(e.id)
        ? cfg.closed.filter((id) => !ids.includes(id))
        : [...new Set([...cfg.closed, ...ids])];
      if (next.length > 100) throw Error("Scenario closure limit reached.");
      cfg.closed = next;
      for (const call of this.calls)
        if (
          call.car &&
          call.status !== "Cancelled" &&
          (!finished(call) || !call.base?.done)
        )
          this.reroute(call);
      this.refresh();
      return;
    }
    const c = this.calls[a.id - 1];
    if (!c || finished(c)) throw Error("Incident has closed.");
    if (a.type === "approve") {
      const selected = c.rank.find((x) => x.unit === a.unit);
      if (c.status !== "Review" || !selected || a.revision !== c.revision)
        throw Error("Recommendation changed. Review the latest ranking.");
      const u = this.units[a.unit];
      u.assignment = c.id;
      c.unit = a.unit;
      c.start = this.time;
      c.status = "Responding";
      c.car = vehicle(selected.route, u.node);
      c.base = vehicle(selected.standard, u.node);
      this.log(c.id, 4, u.id, "Dispatch approved • " + u.id);
      if (c.car.done) {
        c.arrival = this.time;
        c.status = "On scene";
        this.log(c.id, 7, u.id, "Already on scene");
      }
      this.refresh();
    } else if (a.type === "reroute") {
      this.reroute(c, true);
    } else {
      if ((a.type === "reject") !== (c.status === "Review"))
        throw Error("Assignment changed. Review the current incident.");
      c.closed = this.time;
      if (c.unit >= 0) {
        const u = this.units[c.unit];
        u.node = (c.transfer ?? c.car)!.node;
        u.assignment = 0;
        if (c.hospital >= 0)
          cfg.capacity[c.hospital] = Math.min(20, cfg.capacity[c.hospital] + 1);
      }
      for (const light of Object.values(this.lights)) {
        if (light.owner === c.id) {
          light.queued = [];
          light.owner = 0;
          light.phase = -1;
          light.until = this.time + 2;
          light.conflict = false;
        } else if (light.queued) {
          light.queued = light.queued.filter((id) => id !== c.id);
          light.conflict = light.queued.length > 0;
        }
      }
      c.status = a.type === "reject" ? "Rejected" : "Cancelled";
      this.log(c.id, 4, "Operator", c.status);
      this.refresh();
    }
  }
  reroute(c: Call, alternate = false) {
    const v = c.transfer ?? c.car;
    const start = performance.now();
    if (c.base && !c.base.done && !alternate)
      detour(this.graph, c.base, c.node, this.config, false);
    if (!v || v.done) return;
    const destination = c.transfer
      ? this.graph.city.facilities[c.hospital][1]
      : c.node;
    if (alternate && !v.blocked) {
      const trial = structuredClone(v);
      const skip = v.plan.ids[v.index + (v.spent ? 1 : 0)];
      if (skip === undefined) throw Error("Already on the final segment.");
      detour(
        this.graph,
        trial,
        destination,
        { ...this.config, closed: [...this.config.closed, skip] },
        true,
      );
      if (trial.blocked)
        throw Error(
          "No alternative at the next junction. Current route retained.",
        );
      Object.assign(v, trial);
    } else detour(this.graph, v, destination, this.config, true);
    this.log(
      c.id,
      3,
      "Network review",
      v.blocked ? "No route • waiting for reopening" : "Route recalculated",
      start,
    );
  }
  hospitals(c: Call) {
    return this.graph.city.facilities
      .flatMap(([name, n], i) => {
        if (
          !this.config.capacity[i] ||
          (c.advanced && this.graph.city.standardOnly.includes(i))
        )
          return [];
        const plan = this.graph.route(c.node, n, this.config);
        return plan ? [{ name, i, plan }] : [];
      })
      .sort((a, b) => a.plan.eta - b.plan.eta);
  }
  tick() {
    this.time++;
    if (this.config.index === 4)
      for (const c of this.calls) {
        if (c.car && c.status === "Responding" && this.time === c.start + 12) {
          const id = c.car.plan.ids[c.car.index + 3];
          if (
            id !== undefined &&
            this.config.closed.length < 95 &&
            !this.config.closed.includes(id)
          )
            this.apply({ type: "close", edge: id });
        }
      }
    const moving: [number, Vehicle][] = [];
    for (const c of this.calls)
      if (c.status === "Responding" || c.status === "Transfer")
        moving.push([c.id, (c.transfer ?? c.car)!]);
    const previous = { ...this.lights };
    const start = performance.now();
    coordinate(this.graph, moving, this.time, this.config, this.lights);
    for (const [key, l] of Object.entries(this.lights)) {
      const last = previous[Number(key)];
      if (
        l.owner !== last?.owner ||
        l.conflict !== last?.conflict ||
        l.phase !== last?.phase
      )
        this.log(
          l.owner || last?.owner || 0,
          5,
          this.graph.label(+key),
          l.conflict
            ? "Conflicting request queued"
            : !l.owner
              ? "Restoring normal cycle"
              : l.phase === -1
                ? "Priority requested • clearance"
                : "Priority granted • " + (l.axis ? "N/S" : "E/W"),
          start,
        );
    }
    for (const key of Object.keys(this.restored))
      if (this.time - this.restored[+key] > 5) delete this.restored[+key];
    for (const key of Object.keys(previous))
      if (!this.lights[+key]) {
        this.restored[+key] = this.time;
        this.log(0, 5, this.graph.label(+key), "Normal cycle restored", start);
      }
    const priority = (node: number, axis: number) =>
      (this.lights[node]?.phase ?? normal(node, this.time, this.config)) ===
      axis;
    for (const c of this.calls) {
      if (
        !c.car ||
        !c.base ||
        c.status === "Cancelled" ||
        c.status === "Rejected"
      )
        continue;
      const beforeResponse = performance.now();
      const green = (node: number, axis: number) =>
        normal(node, this.time, this.config) === axis;
      advance(this.graph, c.base, this.config, green);
      if (finished(c)) continue;
      const u = this.units[c.unit];
      if (c.status === "Responding") {
        advance(this.graph, c.car, this.config, priority);
        u.node = c.car.node;
        if (c.car.done) {
          c.arrival = this.time;
          c.status = "On scene";
          this.log(
            c.id,
            7,
            u.id,
            "Arrived in " + c.car.elapsed + " s",
            beforeResponse,
          );
        }
      } else if (c.transfer) {
        advance(this.graph, c.transfer, this.config, priority);
        u.node = c.transfer.node;
        if (c.transfer.done) {
          c.status = "Complete";
          c.closed = this.time;
          u.assignment = 0;
          this.log(
            c.id,
            7,
            u.id,
            "Transfer complete • unit released",
            beforeResponse,
          );
          this.refresh();
        }
      } else if (this.time - c.arrival >= 8) {
        const requested = performance.now();
        const hospital = this.hospitals(c)[0];
        if (hospital) {
          this.config.capacity[hospital.i]--;
          c.hospital = hospital.i;
          c.transfer = vehicle(hospital.plan, c.node);
          c.status = "Transfer";
          c.transferStart = this.time;
          this.log(
            c.id,
            6,
            "Open capacity",
            "Transfer to " + hospital.name,
            requested,
          );
        } else if (c.status !== "Capacity hold") {
          c.status = "Capacity hold";
          this.log(
            c.id,
            6,
            "Capacity",
            "No eligible destination",
            requested,
            "Failure",
          );
        }
      }
    }
  }
  snapshot() {
    return {
      lights: this.lights,
      restored: this.restored,
      time: this.time,
      calls: this.calls,
      logs: this.logs,
      units: this.units,
      config: this.config,
    };
  }
}
export type State = ReturnType<Engine["snapshot"]>;
