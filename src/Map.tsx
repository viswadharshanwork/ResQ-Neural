import { useLayoutEffect, useEffect, useRef, useState, useMemo } from "react";
import {
  Crosshair,
  ScanLine,
  LocateFixed,
  Maximize,
  Minimize,
  Plus,
  Minus,
  Layers3,
  ChevronDown,
  Route,
  Navigation,
} from "lucide-react";
import {
  drawBase,
  pathLine,
  project,
  districts,
  type Camera,
  type Land,
} from "./cartography";
import { Graph, random, at } from "./graph";
import { signalState, keyColors } from "./signals";
import { pose } from "./motion";

import { duration, incident, remaining, type Prefs } from "./common";
import { finished, type Call } from "./engine";
import type { View } from "./worker";

export type Target = { node: number };
type Props = {
  g: Graph;
  land: Land;
  v: View;
  c: Call;
  index: number;
  prefs: Prefs;
  update: (p: Partial<Prefs>) => void;
  focus: Target | null;
  select: (id: number) => void;
  showUnit: (id: number) => void;
  hospital: (i: number) => void;
  choose: (i: number) => void;
  pick: (n: number) => void;
  traffic: boolean;
  selectedEdge: number;
};
const mint = "#39efb3",
  coral = "#ff5169";
function box(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: string,
  stroke?: string,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = color;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}
function circle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  stroke?: string,
  width = 1,
) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  if (stroke) {
    ctx.lineWidth = width;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}
function cross(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
) {
  ctx.fillStyle = color;
  ctx.fillRect(x - 5, y - 1.7, 10, 3.4);
  ctx.fillRect(x - 1.7, y - 5, 3.4, 10);
}
function ambulance(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  selected: boolean,
  flash: boolean,
  offline: boolean,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (offline) ctx.globalAlpha = 0.6;
  ctx.shadowBlur = 8;
  ctx.shadowColor = selected ? mint : "#000";
  box(ctx, -16, -9, 32, 18, 4, "#051326", selected ? mint : "#7c94a9");
  ctx.shadowBlur = 0;
  box(ctx, -14, -7, 19, 14, 2, "#f1f7fd");
  box(ctx, 5, -6, 9, 12, 2, "#b9d3e6");
  box(ctx, 7, -5, 4, 10, 1, "#153451");
  cross(ctx, -5, 0, "#ed405a");
  box(ctx, 3, -7, 3, 7, 1, flash ? "#ff2947" : "#943348");
  box(ctx, 3, 0, 3, 7, 1, flash ? "#417be0" : "#4cbbff");
  ctx.fillStyle = "#ff6c76";
  ctx.fillRect(-15, -7, 2, 4);
  ctx.fillRect(-15, 3, 2, 4);
  ctx.restore();
}
type Hit = { x: number; y: number; run: () => void };
// Project only when the viewport moves. Reserve space against moving units on each frame.
function viewport(g: Graph, cam: Camera, w: number, h: number, seed: number) {
  const xy = project(cam, w, h),
    point = (n: number) => xy(g.points[n]);
  const labels = [];
  for (const street of g.data.streets) {
    const level = street[0],
      name = street[2];
    if (!name || level < (cam.z > 0.4 ? 1 : 3)) continue;
    const [a, b] = point(street[3]),
      [u, d] = point(street.at(-1) as number);
    const x = (a + u) / 2,
      y = (b + d) / 2;
    if (x < 0 || y < 0 || x > w || y > h || Math.hypot(a - u, b - d) < 43)
      continue;
    const text = name
      .replace(" Street", " St")
      .replace(" Avenue", " Ave")
      .replace(" Boulevard", " Blvd");
    const angle = Math.atan((d - b) / (u - a)),
      width = Array.from(text).length * 6.5;

    labels.push({ name, text, x, y, angle, width });
  }
  const vehicles = [];
  for (let i = 0; i < 1300; i++) {
    const e = g.edges[Math.floor(random(i + seed) * g.edges.length)];
    // An edge cannot reach the screen if even its full arc length falls short.
    const [x, y] = point(e.a),
      margin = e.length * cam.z;
    if (x < -margin || x > w + margin || y < -margin || y > h + margin)
      continue;
    vehicles.push({ i, e, start: random(i) * e.length });
  }
  return { labels, vehicles };
}
function overlay(
  visible: ReturnType<typeof viewport>,
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cam: Camera,
  p: Props,
  t: number,
  blend: number,
  prev: View,
) {
  const { v, g, c, index, prefs } = p;
  ctx.clearRect(0, 0, w, h);
  const xy = project(cam, w, h),
    point = (n: number) => xy(g.points[n]),
    hits: Hit[] = [];
  const places: number[][] = [
    [6, 6, Math.min(265, w - 80), 65],
    [w - 128, 10, w, 68],
    [w - 70, 76, w, 395],
    [
      0,
      h - (p.traffic ? 112 : w <= 500 ? 65 : 85),
      Math.min(p.traffic ? 750 : 560, w),
      h,
    ],
  ];
  function reserve(x: number, y: number, a: number, b: number) {
    const r = [x - a / 2 - 4, y - b / 2 - 3, x + a / 2 + 4, y + b / 2 + 3];
    if (
      r[0] < 1 ||
      r[1] < 1 ||
      r[2] > w ||
      r[3] > h ||
      places.some(
        (q) => r[0] < q[2] && r[1] < q[3] && r[2] > q[0] && r[3] > q[1],
      )
    )
      return false;
    places.push(r);
    return true;
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  function label(x: number, y: number, text: string, color: string) {
    const width = text.length * 7 + 17;
    for (const [dx, dy] of [
      [0, -32],
      [0, 33],
      [width / 2 + 23, 0],
      [-width / 2 - 23, 0],
    ]) {
      if (!reserve(x + dx, y + dy, width, 23)) continue;
      box(
        ctx,
        x + dx - width / 2,
        y + dy - 11,
        width,
        22,
        4,
        "#0a1523f5",
        color + "96",
      );
      ctx.font = '500 11px "IBM Plex Mono"';
      ctx.fillStyle = color;
      ctx.fillText(text, x + dx, y + dy + 1);
      break;
    }
  }
  if (prefs.vehicles)
    for (const { i, e, start } of visible.vehicles) {
      if (v.config.closed.includes(e.id)) continue;
      const loc = at(g.points, e, (start + t * e.speed * 0.58) % e.length);
      const [x, y] = xy([loc.x, loc.y]);
      if (x < 0 || x > w || y < 0 || y > h) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(loc.heading);
      ctx.fillStyle = i % 4 ? "#9cc4dcaf" : "#ffc677cf";
      ctx.fillRect(-2, g.city.left ? -2 : -1, 4, 2);
      ctx.restore();
    }
  const candidate = c.rank[index] ?? c.rank[0];
  const active = c.transfer ?? c.car;
  const path = finished(c)
    ? []
    : active
      ? active.plan.ids.slice(active.index)
      : (candidate?.route.ids ?? []);
  const route = (ids: number[], color: string, width: number, dash = false) =>
    pathLine(ctx, g, ids, cam, w, h, color, width, dash);
  if (prefs.alternative && candidate && !finished(c) && !c.transfer) {
    route(candidate.standard.ids, "#a5b9db", 2, true);
    if (!c.car && c.rank[1])
      route(c.rank[index === 0 ? 1 : 0].route.ids, "#7698c6", 2, true);
  }
  for (const other of v.calls)
    if (other !== c && !finished(other) && other.car) {
      const trip = other.transfer ?? other.car;
      route(trip.plan.ids.slice(trip.index), "#5abff8", 3);
    }
  if (c.car) route(c.car.traveled, "#59a8b8", 3);
  if (c.transfer) route(c.transfer.traveled, "#59a8b8", 3);
  if (!active?.blocked) route(path, mint, 4.5);
  if (active?.spent && !active.done) {
    const edge = g.edges[active.plan.ids[active.index]];
    const pos = pose(g, active, v.config);
    const [x, y] = xy([pos.x, pos.y]);
    ctx.beginPath();
    ctx.moveTo(...point(edge.a));
    let best = Infinity,
      end = 1;
    for (let j = 1; j < edge.path.length; j++) {
      const [a, b] = point(edge.path[j - 1]),
        [u, d] = point(edge.path[j]);
      const delta =
        Math.hypot(x - a, y - b) +
        Math.hypot(x - u, y - d) -
        Math.hypot(u - a, d - b);
      if (delta < best) {
        best = delta;
        end = j;
      }
    }
    for (let j = 1; j < end; j++) ctx.lineTo(...point(edge.path[j]));
    ctx.lineTo(x, y);
    ctx.strokeStyle = "#59a8b8";
    ctx.lineWidth = 4.5;
    ctx.stroke();
  }
  route(v.config.closed, coral, 5, true);
  if (p.traffic) route([p.selectedEdge], "#ffc15e", 5);
  const along = new Set(path.map((id) => g.edges[id].b));
  const directions: (() => void)[] = [];
  if (prefs.signals)
    for (const n of g.signals) {
      const [x, y] = point(n);
      if (x < 0 || x > w || y < 0 || y > h) continue;
      const corridor =
        along.has(n) || !!v.lights[n] || v.restored[n] !== undefined;
      if (
        !corridor &&
        (!prefs.otherSignals ||
          (!p.traffic && cam.z < 0.47 && random(n + 4) >= 0.22))
      )
        continue;
      const { direction, color, state } = signalState(v, n);
      if (corridor) {
        circle(ctx, x, y, 6, "#081421", mint, 1.6);
        circle(ctx, x, y, 3.5, color);
      } else circle(ctx, x, y, cam.z > 0.55 ? 3 : 2, color + "c0", "#081321");
      if (
        p.traffic &&
        (cam.z >= 0.62 || (corridor && cam.z >= 0.34) || v.lights[n])
      ) {
        const text =
          state === "Requested"
            ? "REQ"
            : direction === "Stop"
              ? "STOP"
              : direction === "EW"
                ? "↔ EW"
                : "↕ NS";
        const width = text.length * 6 + 10;
        const draw = () => {
          for (const [dx, dy] of [
            [0, -18],
            [0, 18],
            [-30, 0],
            [30, 0],
          ]) {
            if (!reserve(x + dx, y + dy, width, 16)) continue;
            box(
              ctx,
              x + dx - width / 2,
              y + dy - 8,
              width,
              16,
              3,
              "#091521f2",
              color + "99",
            );
            ctx.fillStyle = color;
            ctx.font = "600 10px Inter Variable";
            ctx.fillText(text, x + dx, y + dy);
            break;
          }
        };
        if (corridor) directions.unshift(draw);
        else directions.push(draw);
      }
    }
  const mark = (x: number, y: number, run: () => void) => {
    hits.push({ x, y, run });
    places.push([x - 18, y - 17, x + 18, y + 17]);
  };
  if (prefs.hospitals)
    g.city.facilities.forEach(([, n], i) => {
      const [x, y] = point(n);
      mark(x, y, () => p.hospital(i));
      box(
        ctx,
        x - 11,
        y - 11,
        22,
        22,
        5,
        v.config.capacity[i] ? "#1c5285" : "#455064",
        c.hospital === i ? mint : "#74b9ff",
      );
      ctx.font = "bold 15px Inter Variable";
      ctx.fillStyle = "#fff";
      ctx.fillText("H", x, y + 1);
    });
  const labels: (() => void)[] = [];
  v.units.forEach((unit, i) => {
    const selected = i === (c.car ? c.unit : candidate?.unit) && !finished(c);
    const loc = (view: View) => {
      const u = view.units[i],
        call = view.calls[u.assignment - 1],
        car = call?.transfer ?? call?.car;
      const edge = g.out.get(u.node)?.[0];
      return car
        ? pose(g, car, v.config)
        : edge
          ? at(g.points, edge, 0)
          : { x: g.points[u.node][0], y: g.points[u.node][1], heading: 0 };
    };
    const a = loc(prev),
      b = loc(v);
    const [x, y] = xy([a.x + (b.x - a.x) * blend, a.y + (b.y - a.y) * blend]);
    mark(x, y, () => p.showUnit(i));
    if (selected) circle(ctx, x, y, 23, "#31dba81f", "#36dba899", 1.5);
    ambulance(
      ctx,
      x,
      y,
      b.heading,
      selected,
      (!!unit.assignment || selected) && t % 1 < 0.5,
      unit.offline,
    );
    circle(
      ctx,
      x + 13,
      y + 10,
      4,
      unit.offline ? "#92a0b2" : unit.assignment ? "#f5b942" : mint,
      "#0b1624",
      1.5,
    );
    if (selected)
      labels.unshift(() =>
        label(
          x,
          y,
          unit.id +
            "  •  " +
            (active?.blocked
              ? "Blocked"
              : active?.done
                ? "On scene"
                : duration(remaining(g, v, c, candidate?.route))),
          mint,
        ),
      );
    else if (prefs.labels) labels.push(() => label(x, y, unit.id, "#c9d9ee"));
  });
  for (const call of v.calls) {
    if (finished(call)) continue;
    const [x, y] = point(call.node);
    mark(x, y, () => p.select(call.id));
    circle(ctx, x, y, 27 + Math.sin(t * 3) * 3, "#f4526420", "#f4526455");
    circle(ctx, x, y, 19, "#ff54653d", coral);
    circle(ctx, x, y, 13, coral, "#fff", 1.5);
    ctx.fillStyle = "#fff";
    ctx.font = "800 19px Inter Variable";
    ctx.fillText("!", x, y + 0.5);
    labels.unshift(() => label(x, y, incident(call.id), coral));
  }

  // Reserve the route between junctions too, so long segments stay readable.
  for (const id of path) {
    const line = g.edges[id].path;
    for (let i = 1; i < line.length; i++) {
      const [a, b] = point(line[i - 1]),
        [x, y] = point(line[i]);
      const count = Math.ceil(Math.hypot(x - a, y - b) / 12);
      for (let j = 1; j <= count; j++) {
        const u = a + ((x - a) * j) / count,
          d = b + ((y - b) * j) / count;
        if (u >= 0 && d >= 0 && u <= w && d <= h)
          places.push([u - 4, d - 4, u + 4, d + 4]);
      }
    }
  }
  labels.forEach((draw) => draw());
  directions.forEach((draw) => draw());
  if (prefs.labels) {
    ctx.textAlign = "center";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#0a1321";
    for (const [a, b, name] of g.city.districts ?? districts) {
      const [x, y] = xy([a, b]);
      const size = cam.z > 0.24 ? 12 : 11;
      if (!reserve(x, y, name.length * 10, 16)) continue;
      ctx.font = "650 " + size + "px Inter Variable";
      ctx.letterSpacing = "1.3px";
      ctx.fillStyle = "#8d9fba";
      ctx.strokeText(name.toUpperCase(), x, y);
      ctx.fillText(name.toUpperCase(), x, y);
      ctx.letterSpacing = "0px";
    }
    const used = new Set<string>();
    for (const { name, text, x, y, angle, width } of visible.labels) {
      if (used.has(name)) continue;
      if (
        !reserve(
          x,
          y,
          Math.abs(Math.cos(angle)) * width + 21,
          Math.abs(Math.sin(angle)) * width + 14,
        )
      )
        continue;
      used.add(name);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillStyle = "#899cb4";
      ctx.font = "500 10px Inter Variable";
      ctx.strokeText(text, 0, 0);
      ctx.fillText(text, 0, 0);
      ctx.restore();
    }
  }
  return hits;
}
export function CityMap(p: Props) {
  const root = useRef<HTMLElement>(null),
    base = useRef<HTMLCanvasElement>(null),
    moving = useRef<HTMLCanvasElement>(null);
  const [size, resize] = useState([0, 0]),
    [w, h] = size,
    [cam, move] = useState<Camera>({ x: 0, y: 0, z: 0.25 });
  const [menu, setMenu] = useState(""),
    [full, setFull] = useState(false);
  const hits = useRef<Hit[]>([]),
    drag = useRef<number[]>([]);
  const { g, c, v, prefs } = p;
  const [follow, setFollow] = useState(false);
  const initialized = useRef(false),
    manual = useRef(false),
    saved = useRef<Camera | null>(null),
    animation = useRef(0);
  const trip = c.transfer ?? c.car;
  const stop = () => {
    manual.current = true;
    cancelAnimationFrame(animation.current);
    setFollow(false);
    saved.current = null;
  };
  function transition(next: Camera, ms = 380) {
    cancelAnimationFrame(animation.current);
    if (!prefs.motion || !ms) {
      move(next);
      return;
    }
    const start = performance.now();
    const frame = (now: number) => {
      const progress = Math.min(1, (now - start) / ms);
      const t = progress * (2 - progress);
      move({
        x: cam.x + (next.x - cam.x) * t,
        y: cam.y + (next.y - cam.y) * t,
        z: cam.z + (next.z - cam.z) * t,
      });
      if (progress < 1) animation.current = requestAnimationFrame(frame);
    };
    animation.current = requestAnimationFrame(frame);
  }
  useEffect(() => () => cancelAnimationFrame(animation.current), []);
  function fitRoute() {
    const route = trip
      ? trip.plan.ids.slice(trip.index)
      : c.rank[p.index]?.route.ids;
    if (!route?.length) {
      fit();
      return;
    }
    const pts = route.flatMap((id) => g.edges[id].path.map((n) => g.points[n]));
    const xs = pts.map((p) => p[0]),
      ys = pts.map((p) => p[1]);
    const x0 = Math.min(...xs),
      x1 = Math.max(...xs),
      y0 = Math.min(...ys),
      y1 = Math.max(...ys);
    transition({
      x: (x1 + x0) / 2,
      y: (y1 + y0) / 2,
      z: Math.max(
        0.04,
        Math.min(1.3, (w - 160) / (x1 - x0 + 1), (h - 190) / (y1 - y0 + 1)),
      ),
    });
  }
  const fit = () => {
    const center = g.points[c.node],
      start = g.points[v.units[c.rank[p.index]?.unit ?? 0].node];
    const [x, y] = [(center[0] + start[0]) / 2, (center[1] + start[1]) / 2];
    move({
      x,
      y,
      z: Math.max(
        0.07,
        Math.min(
          w / g.city.camera[0],
          h / g.city.camera[1],
          (w - 90) / (Math.abs(center[0] - start[0]) + 50),
          (h - 145) / (Math.abs(center[1] - start[1]) + 50),
        ),
      ),
    });
  };
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      resize([entry.contentRect.width, entry.contentRect.height]),
    );
    observer.observe(root.current!);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    manual.current = false;
    setFollow(false);
    saved.current = null;
    cancelAnimationFrame(animation.current);
  }, [c.id, c.node, v.initial.index]);
  useEffect(() => {
    if (
      w &&
      h &&
      !manual.current &&
      !follow &&
      (prefs.autoCamera || !initialized.current)
    ) {
      initialized.current = true;
      if (trip && !trip.done) fitRoute();
      else if (!trip) fit();
    }
  }, [w, h, c.id, c.node, v.initial.index, !!c.transfer, !!c.car]);
  useEffect(() => {
    if (!prefs.autoCamera) {
      if (follow) stop();
      return;
    }
    if (follow) {
      if (!trip || finished(c)) {
        const destination = saved.current;
        stop();
        if (destination) transition(destination);
        return;
      }
      const { x, y } = pose(g, trip, v.config);
      transition(
        { x, y, z: Math.max(cam.z, 0.46) },
        Math.min(400, 900 / v.speed),
      );
    }
  }, [follow, v.time, c.status, prefs.autoCamera]);

  useEffect(() => {
    if (p.focus) {
      stop();
      const [x, y] = g.points[p.focus.node];
      move({ x, y, z: 0.58 });
    }
  }, [p.focus]);
  const zoom = (factor: number, x = w / 2, y = h / 2) => {
    stop();
    move((old) => {
      const z = Math.max(0.07, Math.min(2.6, old.z * factor));
      return {
        x: old.x + (x - w / 2) * (1 / old.z - 1 / z),
        y: old.y + (y - h / 2) * (1 / old.z - 1 / z),
        z,
      };
    });
  };
  useEffect(() => {
    const el = moving.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      zoom(Math.exp(-e.deltaY * 0.0014), e.offsetX, e.offsetY);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [w, h]);
  function surface(el: HTMLCanvasElement) {
    const ratio = Math.min(2, window.devicePixelRatio);
    if (
      el.width !== Math.round(w * ratio) ||
      el.height !== Math.round(h * ratio)
    ) {
      el.width = Math.round(w * ratio);
      el.height = Math.round(h * ratio);
    }
    const ctx = el.getContext("2d")!;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    return ctx;
  }
  // Render a gutter once so follow mode and short pans translate the road layer.
  const cached = useRef<{ origin: Camera; key: string } | null>(null);
  const key = [
    w,
    h,
    prefs.bright,
    prefs.traffic,
    p.traffic,
    v.config.seed,
    v.config.load,
  ].join();
  useLayoutEffect(() => {
    if (!w || !h) return;
    const el = base.current!,
      gutter = 116,
      ratio = Math.min(devicePixelRatio, 2);
    const previous = cached.current;
    const delta = previous
      ? Math.max(
          Math.abs(previous.origin.x - cam.x),
          Math.abs(previous.origin.y - cam.y),
        ) * cam.z
      : Infinity;
    if (
      !previous ||
      previous.key !== key ||
      delta >= gutter ||
      previous.origin.z !== cam.z
    ) {
      const width = w + 2 * gutter,
        height = h + 2 * gutter;
      el.width = Math.round(width * ratio);
      el.height = Math.round(height * ratio);
      el.style.width = width + "px";
      el.style.height = height + "px";
      const context = el.getContext("2d")!;
      context.scale(ratio, ratio);
      drawBase(
        context,
        width,
        height,
        cam,
        g,
        p.land,
        v.config,
        prefs.traffic || p.traffic,
        prefs.bright,
      );
      cached.current = { origin: cam, key };
    }
    const { origin } = cached.current!;
    el.style.transform =
      "translate(" +
      ((origin.x - cam.x) * cam.z - gutter) +
      "px," +
      ((origin.y - cam.y) * cam.z - gutter) +
      "px)";
  }, [cam, key]);
  const visible = useMemo(
    () => viewport(g, cam, w, h, v.config.seed),
    [g, cam, w, h, v.config.seed],
  );
  const last = useRef(v),
    prev = useRef(v),
    stamp = useRef(0);
  useEffect(() => {
    if (!w) return;
    const ctx = surface(moving.current!);
    if (last.current.time !== v.time) {
      prev.current = last.current;
      last.current = v;
      stamp.current = performance.now();
    }
    let id = 0,
      lastFrame = -100;
    const frame = (now: number) => {
      if (now - lastFrame > 31) {
        const blend =
          v.running && prefs.motion && v.time === prev.current.time + 1
            ? Math.min(1, ((now - stamp.current) * v.speed) / 1000)
            : 1;
        hits.current = overlay(
          visible,
          ctx,
          w,
          h,
          cam,
          p,
          v.time - (v.running ? 1 - blend : 0),
          blend,
          prev.current,
        );
        lastFrame = now;
      }
      if (prefs.motion && v.running && v.time !== prev.current.time)
        id = requestAnimationFrame(frame);
    };
    frame(performance.now());
    return () => cancelAnimationFrame(id);
  }, [cam, w, h, v, c, p.index, prefs, p.traffic, p.selectedEdge, visible]);
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setFull(false);
        setMenu("");
      }
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, []);
  const toggle = (s: string) => setMenu(menu === s ? "" : s);
  return (
    <section
      ref={root}
      className={"map " + (full ? "full" : "")}
      aria-label={g.city.name + " dispatch map"}
    >
      <canvas ref={base} />
      <canvas
        ref={moving}
        tabIndex={0}
        aria-label="Map. Pan with arrows, zoom with plus and minus."
        onKeyDown={(e) => {
          if (e.key === "+" || e.key === "-") zoom(e.key === "+" ? 1.3 : 0.77);
          if (e.key.startsWith("Arrow")) {
            stop();
            e.preventDefault();
            move({
              ...cam,
              x:
                cam.x +
                ((Number(e.key === "ArrowRight") -
                  Number(e.key === "ArrowLeft")) *
                  90) /
                  cam.z,
              y:
                cam.y +
                ((Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp")) *
                  90) /
                  cam.z,
            });
          }
        }}
        onPointerDown={(e) => {
          setMenu("");
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = [e.clientX, e.clientY, cam.x, cam.y];
        }}
        onPointerMove={(e) => {
          const [x, y, a, b] = drag.current;
          if (x !== undefined && Math.hypot(e.clientX - x, e.clientY - y) > 3) {
            stop();
            move({
              x: a - (e.clientX - x) / cam.z,
              y: b - (e.clientY - y) / cam.z,
              z: cam.z,
            });
          }
        }}
        onPointerCancel={() => (drag.current = [])}
        onPointerUp={(e) => {
          const [a, b] = drag.current;
          drag.current = [];
          if (Math.hypot(e.clientX - a, e.clientY - b) > 5) return;
          const { offsetX: x, offsetY: y } = e.nativeEvent;
          const hit = hits.current.findLast(
            (q) => Math.hypot(x - q.x, y - q.y) < 22,
          );
          setFull(false);
          if (hit) hit.run();
          else
            p.pick(
              g.nearest([
                cam.x + (x - w / 2) / cam.z,
                cam.y + (y - h / 2) / cam.z,
              ]),
            );
        }}
      />
      <div className="top">
        <button onClick={() => toggle("scenario")}>
          <Route className="mint" />
          {g.city.names[v.config.index]}
          <ChevronDown />
        </button>
        <button aria-label="Layers" onClick={() => toggle("layers")}>
          <Layers3 />
          <span>Layers</span>
        </button>
      </div>
      {menu && (
        <div className={"popup float " + menu}>
          {menu === "scenario"
            ? g.city.names.map((n, i) => (
                <button
                  key={n}
                  className={i === v.config.index ? "mint" : ""}
                  onClick={() => {
                    p.choose(i);
                    setMenu("");
                    setFull(false);
                  }}
                >
                  {n}
                </button>
              ))
            : (
                [
                  "signals",
                  "traffic",
                  "vehicles",
                  "alternative",
                  "hospitals",
                  "labels",
                ] as const
              ).map((k, i) => (
                <label key={k}>
                  <input
                    type="checkbox"
                    checked={prefs[k]}
                    onChange={() => p.update({ [k]: !prefs[k] })}
                  />
                  {
                    [
                      "Traffic signals",
                      "Congestion",
                      "Civilian traffic",
                      "Alternative routes",
                      "Hospitals",
                      "Map labels",
                    ][i]
                  }
                </label>
              ))}
        </div>
      )}
      <div className="tools float">
        <button
          title="Fit active route"
          onClick={() => {
            stop();
            manual.current = false;
            fitRoute();
          }}
        >
          <ScanLine />
        </button>
        {trip && !finished(c) && (
          <button
            disabled={!prefs.autoCamera}
            title="Follow ambulance"
            aria-pressed={follow}
            onClick={() => {
              if (follow) {
                const destination = saved.current;
                stop();
                if (destination) transition(destination);
              } else {
                saved.current = cam;
                setFollow(true);
              }
            }}
          >
            <LocateFixed />
          </button>
        )}
        {[Plus, Minus, Crosshair, Navigation, full ? Minimize : Maximize].map(
          (Icon, i) => (
            <button
              title={
                [
                  "Zoom in",
                  "Zoom out",
                  "Fit incident",
                  "Reset north-up view",
                  "Toggle fullscreen",
                ][i]
              }
              key={i}
              onClick={() =>
                [
                  () => zoom(1.35),
                  () => zoom(1 / 1.35),
                  () => {
                    stop();
                    manual.current = false;
                    fit();
                  },
                  () => {
                    stop();
                    move({ x: 0, y: 0, z: Math.min(w / 5100, h / 3600) });
                  },
                  () => setFull(!full),
                ][i]()
              }
            >
              <Icon />
            </button>
          ),
        )}
      </div>
      {p.traffic ? (
        <div className="signalLegend float">
          {prefs.signals
            ? Object.entries(keyColors).map(([k, color]) => (
                <span key={k}>
                  <i style={{ background: color }} />
                  {k}
                </span>
              ))
            : "Signals hidden"}
          <span>Load</span>
          <span className="swatch" /> <span>High</span>
        </div>
      ) : (
        <div className="legend float">
          <span>
            <i className="dot red" />
            Incident
          </span>
          <span>
            <i className="dot mint" />
            Available
          </span>
          <span>
            <b>H</b>Sim hospital
          </span>
          <span>
            <i className="line" />
            Optimized
          </span>
          {prefs.alternative && (
            <span>
              <i className="line alt" />
              Alternative
            </span>
          )}
          {trip && (
            <span>
              <i className="line traveled" />
              Traveled
            </span>
          )}
        </div>
      )}
      <div className="credit">
        <span
          style={{
            width: cam.z * (cam.z > 0.55 ? 100 : cam.z < 0.2 ? 500 : 200),
          }}
        >
          {cam.z > 0.55 ? 100 : cam.z < 0.2 ? 500 : 200} m
        </span>
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
        >
          © OpenStreetMap contributors · {g.city.attribution}
        </a>
      </div>
    </section>
  );
}
