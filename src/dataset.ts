import type { City } from "./scenarios";
import { Graph, type Roads } from "./graph";
import type { Land } from "./cartography";

// Expected layer counts for the checked-in extracts, in display order.
const layers: Record<string, number[]> = {
  sf: [32619, 7106, 46903, 17, 1635, 0, 0],
  mdu: [35381, 9280, 19051, 0, 65, 48, 6],
};
export async function loadCity(city: City, signal: AbortSignal) {
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(30000)]);
  const json = async (file: string) => {
    const r = await fetch(city.root + "/" + file + ".json", {
      signal: deadline,
      cache: "no-cache",
    });
    if (!r.ok) throw Error("Map unavailable");
    return r.json();
  };
  const [roads, land]: [Roads, Land] = await Promise.all([
    json("roads"),
    json("land"),
  ]);
  if (
    [
      roads.points,
      roads.streets,
      land.buildings,
      land.coast,
      land.parks,
      land.water ?? [],
      land.rivers ?? [],
    ].some((a, i) => !Array.isArray(a) || a.length !== layers[city.id][i]) ||
    roads.points.some((p) => p.length !== 2 || !p.every(Number.isFinite)) ||
    roads.streets.some(
      ([level, one, name, ...ids]) =>
        !city.speeds[level] ||
        ![0, 1].includes(one) ||
        typeof name !== "string" ||
        ids.length < 2 ||
        ids.some((i) => !Number.isInteger(i) || !roads.points[i]),
    ) ||
    ![
      land.buildings,
      land.coast,
      land.parks,
      land.water ?? [],
      land.rivers ?? [],
    ].every(
      (layer) =>
        Array.isArray(layer) &&
        layer.every(
          (shape) =>
            shape.length >= 4 &&
            shape.length % 2 === 0 &&
            shape.every(Number.isFinite),
        ),
    )
  )
    throw Error("Invalid map");
  const g = new Graph(roads, city);
  const nodes = [
    ...Object.values(city.sites),
    ...city.conflict,
    ...city.fleet.map((u) => u.node),
    ...city.facilities.map((f) => f[1]),
  ];
  if (
    nodes.some((n) => !g.out.has(n)) ||
    !g.junctions.includes(city.conflict[0])
  )
    throw Error("Map version mismatch");
  return { g, land };
}
