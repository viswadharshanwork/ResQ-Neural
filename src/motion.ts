import { Graph, seconds, at, type Plan, type Conditions } from "./graph";
export function vehicle(plan: Plan, node: number) {
  return {
    plan,
    node,
    index: 0,
    spent: 0,
    wait: 0,
    distance: 0,
    elapsed: 0,
    priority: [] as number[],
    traveled: [] as number[],
    done: !plan.ids.length,
    blocked: false,
  };
}
export type Vehicle = ReturnType<typeof vehicle>;
export function pose(g: Graph, v: Vehicle, c: Conditions) {
  const edge = g.edges[v.plan.ids[v.index]];
  if (edge)
    return at(g.points, edge, (edge.length * v.spent) / seconds(edge, c));
  const [x, y] = g.points[v.node];
  return { x, y, heading: 0 };
}
export function advance(
  g: Graph,
  v: Vehicle,
  c: Conditions,
  green: (node: number, axis: number) => boolean,
) {
  if (v.done) return;
  v.elapsed++;
  const e = g.edges[v.plan.ids[v.index]];
  if (!e || v.blocked) return;
  const duration = seconds(e, c);
  if (v.spent < duration) {
    v.spent++;
    v.distance += e.length / duration;
  }
  if (v.spent < duration) return;
  if (g.signals.has(e.b) && !green(e.b, e.axis)) {
    v.wait++;
    return;
  }
  v.traveled.push(e.id);
  v.node = e.b;
  v.index++;
  v.spent = 0;
  v.done = v.index === v.plan.ids.length;
}
export function detour(
  g: Graph,
  v: Vehicle,
  target: number,
  c: Conditions,
  priority: boolean,
) {
  const current = g.edges[v.plan.ids[v.index]];
  const keep = current && v.spent > 0;
  const route = g.route(keep ? current.b : v.node, target, c, priority);
  v.blocked = !route;
  if (!route) return;
  const ids = keep ? [current.id, ...route.ids] : route.ids;
  v.plan = {
    ids,
    distance: route.distance + (keep ? current.length : 0),
    eta: route.eta + (keep ? seconds(current, c) - v.spent : 0),
  };
  v.index = 0;
  v.done = !ids.length;
}
export const normal = (node: number, time: number, c: Conditions) => {
  const phase = (time + node + c.seed) % c.cycle;
  return phase % (c.cycle / 2) < 2 ? -1 : Number(phase >= c.cycle / 2);
};
