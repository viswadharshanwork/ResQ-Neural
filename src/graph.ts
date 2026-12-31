import { sf, type City } from "./scenarios";
export type XY = [number, number];
export type Roads = {
  points: XY[];
  streets: [number, number, string, ...number[]][];
};
export type Edge = {
  id: number;
  a: number;
  b: number;
  path: number[];
  name: string;
  length: number;
  speed: number;
  axis: number;
};
export type Plan = { ids: number[]; distance: number; eta: number };
export type Conditions = {
  seed: number;
  load: number;
  cycle: number;
  closed: number[];
};
export const dist = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const random = (key: number) => {
  const n = Math.sin(key * 47.31) * 15342.31;
  return n - Math.floor(n);
};
export function at(points: XY[], e: Edge, meters: number) {
  for (let i = 1; i < e.path.length; i++) {
    const [x, y] = points[e.path[i - 1]],
      [u, v] = points[e.path[i]];
    const d = Math.hypot(u - x, v - y);
    if (meters <= d || i === e.path.length - 1) {
      const f = Math.min(1, meters / d);
      return {
        x: x + (u - x) * f,
        y: y + (v - y) * f,
        heading: Math.atan2(v - y, u - x),
      };
    }
    meters -= d;
  }
  throw Error("Missing geometry");
}
export function congestion(e: Edge, c: Conditions) {
  return Math.min(0.83, c.load * (0.18 + 0.73 * random(e.a + e.b + c.seed)));
}
export const seconds = (e: Edge, c: Conditions) =>
  Math.ceil(e.length / (e.speed * (1 - congestion(e, c))));
class Heap {
  items: [number, number][] = [];
  push(node: number, cost: number) {
    let i = this.items.length;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.items[p][1] <= cost) break;
      this.items[i] = this.items[p];
      i = p;
    }
    this.items[i] = [node, cost];
  }
  pop() {
    const q = this.items,
      first = q[0],
      last = q.pop()!;
    if (q.length) {
      let i = 0;
      while (i * 2 + 1 < q.length) {
        let j = i * 2 + 1;
        if (j + 1 < q.length && q[j + 1][1] < q[j][1]) j++;
        if (q[j][1] >= last[1]) break;
        q[i] = q[j];
        i = j;
      }
      q[i] = last;
    }
    return first;
  }
}
export class Graph {
  edges: Edge[] = [];
  out = new Map<number, Edge[]>();
  signals = new Set<number>();
  points: XY[];
  junctions: number[] = [];
  data: Roads;
  city: City;
  constructor(data: Roads, city = sf) {
    this.city = city;
    this.data = data;
    this.points = data.points;
    const count = new Uint16Array(this.points.length);
    for (const [, , , ...path] of data.streets)
      for (const id of path) count[id]++;
    for (const [level, one, name, ...path] of data.streets) {
      let start = 0;
      for (let i = 1; i < path.length; i++) {
        if (count[path[i]] < 2 && i < path.length - 1) continue;
        const part = path.slice(start, i + 1);
        start = i;
        const length = part
          .slice(1)
          .reduce(
            (d, id, j) => d + dist(this.points[part[j]], this.points[id]),
            0,
          );
        if (!length) continue;
        for (const line of one ? [part] : [part, part.slice().reverse()]) {
          const a = line[0],
            b = line.at(-1)!,
            [x, y] = this.points[b],
            [u, v] = this.points[line.at(-2)!];
          const edge = {
            id: this.edges.length,
            a,
            b,
            path: line,
            name: name || "Local road",
            length,
            speed: city.speeds[level],
            axis: Number(Math.abs(y - v) > Math.abs(x - u)),
          };
          this.edges.push(edge);
          if (!this.out.has(a)) this.out.set(a, []);
          this.out.get(a)!.push(edge);
        }
      }
    }
    for (const [id, edges] of this.out) {
      if (edges.length >= 2 && new Set(edges.map((e) => e.name)).size > 1) {
        this.junctions.push(id);
        if (random(id) < 0.32) this.signals.add(id);
      }
    }
  }
  nearest(p: XY, ids = this.junctions) {
    let best = -1,
      min = Infinity;
    for (const id of ids) {
      const d = dist(this.points[id], p);
      if (d < min) {
        min = d;
        best = id;
      }
    }
    return best;
  }
  label(n: number) {
    return (
      [...new Set(this.out.get(n)?.map((e) => e.name))]
        .slice(0, 2)
        .join(" & ") || "Junction " + n
    );
  }
  route(a: number, b: number, c: Conditions, priority = true): Plan | null {
    const costs = new Float64Array(this.points.length).fill(Infinity),
      prev = new Int32Array(costs.length);
    const q = new Heap();
    q.push(a, 0);
    costs[a] = 0;
    while (q.items.length) {
      const [n, d] = q.pop();
      if (n === b) break;
      if (d > costs[n]) continue;
      for (const e of this.out.get(n) ?? []) {
        if (c.closed.includes(e.id)) continue;
        const cost =
          d +
          seconds(e, c) +
          (this.signals.has(e.b) ? (priority ? 1 : c.cycle / 8) : 0);
        if (cost < costs[e.b]) {
          costs[e.b] = cost;
          prev[e.b] = e.id;
          q.push(e.b, cost);
        }
      }
    }
    if (!Number.isFinite(costs[b])) return null;
    const ids: number[] = [];
    let distance = 0;
    for (let n = b; n !== a;) {
      const e = this.edges[prev[n]];
      ids.push(e.id);
      distance += e.length;
      n = e.a;
    }
    return {
      ids: ids.reverse(),
      distance: Math.round(distance),
      eta: Math.ceil(costs[b]),
    };
  }
}
