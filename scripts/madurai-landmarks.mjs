// Run with Node 24 after generating public/madurai/roads.json.
import { readFileSync, writeFileSync } from "node:fs";
import { createServer } from "vite";
const vite = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
});
const { Graph, dist } = await vite.ssrLoadModule("/src/graph.ts");
await vite.close();
const rows = JSON.parse(readFileSync(".research/mdu.json", "utf8"));
const graph = new Graph(
  JSON.parse(readFileSync("public/madurai/roads.json", "utf8")),
);
const refs = {
  "Meenakshi Amman Temple": "w782520828",
  "Periyar Bus Stand": "n12882891478",
  "Madurai Junction": "n7078542805",
  Mattuthavani: "n13784338433",
  Goripalayam: "n13784338436",
  "Anna Nagar": "n4621834759",
  "KK Nagar": "n13784338434",
  Tallakulam: "w807794474",
  "Albert Victor Bridge": "w116391303",
  "Kamarajar Bridge": "w850533305",
  Vandiyur: "n12015455474",
  Kalavasal: "n7934871410",
  Sellur: "n13784338438",
  Palanganatham: "n7934871414",
  Arappalayam: "n7934871411",
  Villapuram: "n12015455472",
  "Ellis Nagar": "n7934871413",
  Anuppanadi: "n12015455470",
};
const result = {};
for (const [label, ref] of Object.entries(refs)) {
  const [, tags, path] = rows.find(([id]) => id === ref);
  // Select a mapped vertex close to a road junction for area and bridge features.
  const options = path.map(([, lon, lat]) => {
    const xy = [(lon - 78.126) * 109980, (9.91 - lat) * 110610];
    const node = graph.nearest(xy);
    return {
      lon,
      lat,
      node,
      offsetM: Math.round(dist(xy, graph.points[node])),
      road: graph.label(node),
    };
  });
  result[label] = {
    ref,
    source: tags.name,
    ...options.sort((a, b) => a.offsetM - b.offsetM)[0],
  };
}
console.table(result);
console.log(graph.edges.length, graph.junctions.length, graph.signals.size);
writeFileSync(
  "src/madurai-landmarks.json",
  JSON.stringify(result, null, 2) + "\n",
);
