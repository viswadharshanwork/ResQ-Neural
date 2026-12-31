import { afterEach, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { readPrefs } from "../src/common";
import { localPage, discover } from "../src/ollama";
import { loadCity } from "../src/dataset";
import { Graph } from "../src/graph";
import { Engine } from "../src/engine";
import { intake } from "../src/agents";
import { extract } from "../src/intake";
import { madurai, sf, scenario } from "../src/scenarios";
import { mission } from "../src/metrics";
const map = (path: string) =>
  JSON.parse(readFileSync("public" + path + ".json", "utf8"));
afterEach(() => vi.unstubAllGlobals());
it.each(["portfolio.example", "localhost.example", "127.0.0.1.example"])(
  "blocks stale localhost preferences on %s",
  async (hostname) => {
    vi.stubGlobal("location", { hostname });
    vi.stubGlobal("localStorage", {
      getItem: () =>
        JSON.stringify({
          enabled: true,
          recognizer: "local",
          speak: true,
          taVoice: "eSpeak NG",
        }),
    });
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    expect(localPage()).toBe(false);
    expect(readPrefs()).toMatchObject({
      enabled: false,
      recognizer: "off",
      speak: false,
      taVoice: "",
    });
    await expect(discover(new AbortController().signal)).rejects.toThrow(
      /loopback/,
    );
    expect(fetch).not.toHaveBeenCalled();
  },
);
it.each([sf, madurai])(
  "rejects valid land from the other city for $id",
  async (city) => {
    vi.stubGlobal("fetch", async (url: string) =>
      Response.json(
        map(
          url.endsWith("roads.json")
            ? city.root + "/roads"
            : (city === sf ? madurai : sf).root + "/land",
        ),
      ),
    );
    await expect(loadCity(city, new AbortController().signal)).rejects.toThrow(
      "Invalid map",
    );
  },
);
it("keeps Anna Nagar handoff frozen while the slower paired response continues", () => {
  const g = new Graph(map("/madurai/roads"), madurai),
    cfg = scenario(0, madurai),
    e = new Engine(g, cfg);
  const facts = extract("அண்ணா நகர் அருகே கார் விபத்து. இரண்டு பேர் காயம்.", g).facts;
  expect(facts).toMatchObject({
    type: "Traffic collision",
    location: "Anna Nagar",
    people: 2,
  });
  e.apply({
    type: "add",
    report: intake(
      facts.type +
        " at " +
        facts.location +
        ". " +
        facts.people +
        " people affected. Ambulance requested.",
      g,
    ),
  });
  const c = e.calls[0],
    unit = c.rank[0].unit;
  const approval = {
    type: "approve" as const,
    id: 1,
    unit,
    revision: c.revision,
  };
  e.apply(approval);
  expect(() => e.apply(approval)).toThrow();
  expect(e.units[unit].id).toBe("MDU-04");
  for (let t = 0; t < 1000 && c.status !== "Complete"; t++) e.tick();
  expect(c.base?.done).toBe(false);
  expect(e.units[unit].assignment).toBe(0);
  expect(c.transfer?.done).toBe(true);
  const final = mission(c, e.time);
  for (let i = 0; i < 1000; i++) e.tick();
  expect(mission(c, e.time)).toEqual(final);
  expect([c.base?.elapsed, c.car?.elapsed, final.duration_s]).toEqual([
    375, 243, 321,
  ]);
  expect(e.logs.filter((l) => l.output.includes("unit released"))).toHaveLength(
    1,
  );
  expect(e.lights).toEqual({});
  expect(() => e.apply({ type: "cancel", id: 1 })).toThrow();
});
