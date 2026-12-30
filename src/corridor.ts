import { Graph, seconds, type Conditions, type Plan } from "./graph";
import { normal, vehicle, advance, type Vehicle } from "./motion";
type Light = {
  phase: number;
  owner: number;
  until: number;
  axis: number;
  conflict: boolean;
  queued?: number[];
};
export type Lights = Record<number, Light>;
export function coordinate(
  g: Graph,
  vehicles: [number, Vehicle][],
  time: number,
  c: Conditions,
  lights: Lights,
) {
  const requests = new Map<
    number,
    { id: number; axis: number; car: Vehicle }[]
  >();
  for (const [id, car] of vehicles) {
    const e = g.edges[car.plan.ids[car.index]];
    if (
      !e ||
      car.blocked ||
      !g.signals.has(e.b) ||
      seconds(e, c) - car.spent > 10
    )
      continue;
    if (!requests.has(e.b)) requests.set(e.b, []);
    requests.get(e.b)!.push({ id, axis: e.axis, car });
  }
  for (const key of new Set([
    ...Object.keys(lights).map(Number),
    ...requests.keys(),
  ])) {
    const prev = lights[key];
    const queue = requests.get(key) ?? [];
    const request = queue.find((r) => r.id === prev?.owner) ?? queue[0];
    if (!request) {
      if (prev.owner)
        lights[key] = {
          phase: -1,
          until: time + 2,
          axis: -1,
          owner: 0,
          conflict: false,
        };
      else if (time >= prev.until) delete lights[key];
      continue;
    }
    const change = prev?.axis !== request.axis;
    const until = change ? time + 2 : prev.until;
    const phase = time >= until ? request.axis : -1;
    lights[key] = {
      phase,
      owner: request.id,
      axis: request.axis,
      until,
      conflict: queue.some((r) => r.axis !== request.axis),
      queued: queue.filter((r) => r.axis !== request.axis).map((r) => r.id),
    };
    if (phase >= 0 && !request.car.priority.includes(key))
      request.car.priority.push(key);
  }
}
export function forecast(
  g: Graph,
  plan: Plan,
  time: number,
  c: Conditions,
  priority: boolean,
  current?: Vehicle,
) {
  const car = current
      ? structuredClone(current)
      : vehicle(plan, g.edges[plan.ids[0]]?.a ?? 0),
    lights: Lights = {};
  while (!car.done && !car.blocked) {
    time++;
    if (priority) coordinate(g, [[1, car]], time, c, lights);
    advance(
      g,
      car,
      c,
      (n, axis) => (lights[n]?.phase ?? normal(n, time, c)) === axis,
    );
  }
  return car;
}
