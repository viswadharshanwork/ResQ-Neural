import { Graph, congestion, type Conditions, type XY } from "./graph";
export type Land = {
  buildings: number[][];
  parks: number[][];
  coast: number[][];
  water?: number[][];
  rivers?: number[][];
};
export type Camera = { x: number; y: number; z: number };
export const districts: [number, number, string][] = [
  [-1510, -1840, "Pacific Heights"],
  [-220, -1480, "Nob Hill"],
  [1290, -1750, "Chinatown"],
  [1830, -1200, "Financial District"],
  [1070, -940, "Union Square"],
  [455, -670, "Tenderloin"],
  [-920, -580, "Western Addition"],
  [-2250, -640, "Lower Pacific Heights"],
  [-2060, 460, "NoPa"],
  [-1010, 285, "Hayes Valley"],
  [-15, 12, "Civic Center"],
  [1130, 225, "South of Market"],
  [1950, 1090, "Mission Bay"],
  [-640, 1860, "Mission District"],
  [-1830, 1480, "Castro"],
  [855, -2490, "North Beach"],
  [-520, -2300, "Russian Hill"],
  [-2600, 1330, "Haight-Ashbury"],
  [-3130, -1430, "Presidio Heights"],
];
export function project(c: Camera, w: number, h: number) {
  return ([x, y]: XY): XY => [(x - c.x) * c.z + w / 2, (y - c.y) * c.z + h / 2];
}
export function trace(ctx: CanvasRenderingContext2D, g: Graph, path: number[]) {
  path.forEach((id, i) => {
    const [x, y] = g.points[id];
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
}
export function drawBase(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  c: Camera,
  g: Graph,
  land: Land,
  conditions: Conditions,
  traffic: boolean,
  bright: boolean,
) {
  const z = c.z;
  ctx.save();
  ctx.fillStyle = bright ? "#172538" : "#0c1523";
  ctx.fillRect(0, 0, w, h);
  ctx.translate(w / 2, h / 2);
  ctx.scale(z, z);
  ctx.translate(-c.x, -c.y);
  const visible = (x: number, y: number, pad = 300) =>
    Math.abs(x - c.x) < w / 2 / z + pad && Math.abs(y - c.y) < h / 2 / z + pad;
  function polygon(p: number[]) {
    ctx.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
    ctx.closePath();
  }
  ctx.beginPath();
  const coast = land.coast.flatMap(
    (_, i) =>
      land.coast[[4, 11, 10, 9, 5, 8, 7, 1, 0, 3, 15, 16, 2, 6, 12, 14, 13][i]],
  );
  if (coast.length) polygon([...coast, -6000, -5000, 6000, -5000, 6000, 5000]);
  ctx.fillStyle = "#0b2c45";
  ctx.fill();
  if (land.rivers) {
    ctx.strokeStyle = "#10334c";
    ctx.lineWidth = 28;
    for (const path of land.rivers) {
      ctx.beginPath();
      ctx.moveTo(path[0], path[1]);
      for (let i = 2; i < path.length; i += 2) ctx.lineTo(path[i], path[i + 1]);
      ctx.stroke();
    }
    const [x, y, right, bottom] = g.city.bounds;
    ctx.save();
    ctx.strokeStyle = "#56748e";
    ctx.lineWidth = 1 / z;
    ctx.setLineDash([6 / z, 5 / z]);
    ctx.strokeRect(x, y, right - x, bottom - y);
    ctx.restore();
  }
  for (const [shapes, color] of [
    [land.water ?? [], "#0b2c45"],
    [land.parks, "#123031"],
    [land.buildings, bright ? "#23354a" : "#142132"],
  ] as const) {
    ctx.fillStyle = color;
    ctx.beginPath();
    let batch = 0;
    for (const p of shapes)
      if (visible(p[0], p[1])) {
        polygon(p);
        if (++batch % 150 === 0) {
          ctx.fill();
          ctx.beginPath();
        }
      }
    ctx.fill("nonzero");
  }
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const roads = Array.from({ length: 8 }, () => [new Path2D()]);
  for (const [level, , , ...line] of g.data.streets) {
    if (!line.some((n) => visible(...g.points[n]))) continue;
    if (line[0] % 40 === 0) roads[level].push(new Path2D());
    const p = roads[level].at(-1)!;
    p.moveTo(...g.points[line[0]]);
    for (let i = 1; i < line.length; i++) p.lineTo(...g.points[line[i]]);
  }
  roads.forEach((paths, i) => {
    for (const path of paths) {
      const width = Math.max(0.85 / z, [3, 4, 4, 6, 7, 9, 11, 12][i]);
      ctx.strokeStyle = "#09121f";
      ctx.lineWidth = width + 1.4 / z;
      ctx.stroke(path);
      ctx.strokeStyle = [
        "#27374b",
        "#314760",
        "#314760",
        "#405775",
        "#4b6382",
        "#536f90",
        "#526985",
        "#516988",
      ][i];
      ctx.lineWidth = width;
      ctx.stroke(path);
      if (i >= 4) {
        ctx.strokeStyle = "#1c2b40";
        ctx.lineWidth = width * 0.36;
        ctx.stroke(path);
      }
    }
  });
  if (traffic)
    for (const e of g.edges) {
      const v = congestion(e, conditions);
      if (v < 0.35 || !visible(...g.points[e.a])) continue;
      ctx.beginPath();
      trace(ctx, g, e.path);
      ctx.strokeStyle =
        v > 0.65 ? "#ff664fd0" : v > 0.45 ? "#ffac45b0" : "#d5b55965";
      ctx.lineWidth = (v > 0.65 ? 3.4 : v > 0.45 ? 2.6 : 1.7) / z;
      ctx.stroke();
    }
  ctx.restore();
}
export function pathLine(
  ctx: CanvasRenderingContext2D,
  g: Graph,
  ids: number[],
  c: Camera,
  w: number,
  h: number,
  color: string,
  width: number,
  dash = false,
) {
  if (!ids.length) return;
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(c.z, c.z);
  ctx.translate(-c.x, -c.y);
  ctx.beginPath();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ids.forEach((id) => trace(ctx, g, g.edges[id].path));
  if (dash) ctx.setLineDash([7 / c.z, 6 / c.z]);
  ctx.lineWidth = (width + 3) / c.z;
  ctx.strokeStyle = "#07121edd";
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = width / c.z;
  ctx.shadowBlur = dash ? 0 : 9;
  ctx.shadowColor = color;
  ctx.stroke();
  ctx.restore();
}
