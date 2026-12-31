import { ProviderSettings } from "./ProviderSettings";
import { useMemo, useState } from "react";
import {
  X,
  LocateFixed,
  Plus,
  Download,
  ChevronRight,
  Expand,
  Shrink,
} from "lucide-react";
import { Engine, finished, type Call } from "./engine";
import { pages } from "./shell";
import { cities, cityFor, scenario, type City, type Config } from "./scenarios";
import {
  clock,
  remaining,
  incident,
  duration,
  download,
  importConfig,
  type Prefs,
  defaults,
} from "./common";
import { Analytics, Agents } from "./Analysis";
import { Lifecycle } from "./Lifecycle";
import { signalState } from "./signals";
import type { Command, View } from "./worker";
import type { Graph } from "./graph";

type Props = {
  switchCity: (city: City) => void;
  wide: boolean;
  expand: (value: boolean) => void;
  v: View;
  g: Graph;
  c: Call;
  page: number;
  go: (i: number) => void;
  select: (i: number) => void;
  locate: (node: number) => void;
  send: (a: Command) => void;
  create: () => void;
  prefs: Prefs;
  update: (p: Partial<Prefs>) => void;
  reset: (cfg: Config) => void;
  edge: number;
  setEdge: (i: number) => void;
  highlight: number;
};
export function Pages(p: Props) {
  const { page, v, c, g, go, select, locate, send, prefs, update, reset } = p;
  const [search, query] = useState(""),
    [filter, setFilter] = useState("All"),
    [error, setError] = useState("");
  const [capability, choose] = useState("All");
  const [config, setConfig] = useState(v.initial);
  const match = (s: string) => s.toLowerCase().includes(search.toLowerCase());
  const edit = (a: Extract<Command, { type: "act" }>["action"]) =>
    send({ type: "act", action: a });
  const network = JSON.stringify(v.config);
  const destinations = useMemo(
    () => (page === 4 ? new Engine(g, v.config).hospitals(c) : []),
    [page, network, c.node, c.advanced, g],
  );
  const edge = g.edges[p.edge];
  const signals = useMemo(
    () =>
      page === 3
        ? Array.from(g.signals)
            .filter((n) => match(g.label(n)))
            .slice(0, 24)
        : [],
    [page, g, search],
  );
  const roadList = useMemo(
    () =>
      page === 3
        ? g.edges
            .filter((e) => e.id !== p.edge && match(e.name + " " + e.id))
            .slice(0, 80)
        : [],
    [page, g, p.edge, search],
  );
  const option = (
    key: {
      [K in keyof Prefs]: Prefs[K] extends boolean ? K : never;
    }[keyof Prefs],
    label: string,
  ) => (
    <label key={key}>
      <input
        type="checkbox"
        checked={prefs[key]}
        onChange={(e) => update({ [key]: e.target.checked })}
      />
      {label}
    </label>
  );
  const exportConfig = () =>
    download("scenario.json", {
      ...v.config,
      reports: v.calls.map((a) => a.text),
      capacity: v.config.capacity,
      offline: v.units.map((u) => u.offline),
    });
  return (
    <aside className="page">
      <h2>
        <span>{pages[page]}</span>
        {[5, 6].includes(page) && (
          <button
            className="expand"
            aria-label={p.wide ? "Compact workspace" : "Expand workspace"}
            title={p.wide ? "Compact workspace" : "Expand workspace"}
            onClick={() => p.expand(!p.wide)}
          >
            {p.wide ? <Shrink /> : <Expand />}
          </button>
        )}
        <button aria-label="Back to command center" onClick={() => go(0)}>
          <X />
        </button>
      </h2>
      {[1, 2, 3, 5].includes(page) && (
        <section className="row">
          <input
            type="search"
            aria-label="Search"
            placeholder={"Search " + pages[page].toLowerCase()}
            value={search}
            onChange={(e) => query(e.target.value)}
          />
          {page <= 2 && (
            <select
              aria-label="Status filter"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              {(page === 1
                ? [
                    "All",
                    "Open",
                    "Closed",
                    ...new Set(v.calls.map((a) => a.status)),
                  ]
                : ["All", "Available", "Assigned", "Offline"]
              ).map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          )}
        </section>
      )}
      {page === 1 && (
        <>
          <section>
            <button disabled={v.replay} onClick={p.create}>
              <Plus />
              New incident
            </button>
          </section>
          <div className="results">
            {v.calls
              .filter(
                (a) =>
                  match(a.text + a.type + incident(a.id)) &&
                  (filter === "All" ||
                    filter === a.status ||
                    (filter === "Open" && !finished(a)) ||
                    (filter === "Closed" && finished(a))),
              )
              .map((a) => (
                <section key={a.id}>
                  <div className="row between wrap">
                    <button className="link" onClick={() => select(a.id)}>
                      {incident(a.id)} · {a.type}
                      <ChevronRight />
                    </button>
                    <span
                      className={
                        "badge " +
                        (finished(a)
                          ? "closed"
                          : a.status === "Review"
                            ? "amber"
                            : "mint")
                      }
                    >
                      {a.status}
                    </span>
                  </div>
                  <p>{a.text}</p>
                  <p>
                    {a.location} · {v.units[a.unit]?.id ?? "Unassigned"}
                  </p>
                  <button onClick={() => locate(a.node)}>
                    <LocateFixed />
                    Locate incident
                  </button>
                  <details className="eventDetails">
                    <summary>
                      Assignment & history
                      <ChevronRight />
                    </summary>
                    <Lifecycle c={a} />
                    <p>
                      {a.source} · {a.service} · {a.people ?? "Unknown"}{" "}
                      affected
                    </p>
                    {v.logs
                      .filter((l) => l.call === a.id)
                      .map((l, i) => (
                        <p key={i}>
                          {clock(l.time)} {l.output}
                        </p>
                      ))}
                  </details>
                </section>
              ))}
          </div>
        </>
      )}
      {page === 2 && (
        <section>
          <div className="counts">
            {["Available", "Assigned", "Offline"].map((label, i) => (
              <div key={label}>
                <b>
                  {
                    v.units.filter((u) =>
                      i === 0
                        ? !u.assignment && !u.offline
                        : i === 1
                          ? !!u.assignment
                          : u.offline,
                    ).length
                  }
                </b>
                {label}
              </div>
            ))}
          </div>
          <label>
            Capability
            <select value={capability} onChange={(e) => choose(e.target.value)}>
              {["All", "Advanced", "Standard"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </section>
      )}
      {page === 2 && (
        <div className="results">
          {v.units.map((u, i) => {
            const job = v.calls[u.assignment - 1];
            const status = u.assignment
              ? "Assigned"
              : u.offline
                ? "Offline"
                : "Available";
            if (
              (filter !== "All" && filter !== status) ||
              (capability !== "All" &&
                u.advanced !== (capability === "Advanced")) ||
              !match(u.id + g.label(u.node) + (job?.location ?? ""))
            )
              return null;
            return (
              <section
                className={i === p.highlight ? "selected" : ""}
                key={u.id}
              >
                <div className="row between">
                  <code>{u.id}</code>
                  <span
                    className={
                      "badge " +
                      (u.offline ? "closed" : u.assignment ? "amber" : "mint")
                    }
                  >
                    {status}
                  </span>
                </div>
                <p>
                  {u.advanced ? "Advanced" : "Standard"} ·{" "}
                  {u.assignment ? incident(u.assignment) : "No assignment"}
                </p>
                <p>{g.label(u.node)}</p>
                {job && (
                  <p className="blue">
                    {job.type} · {job.status} ·{" "}
                    {(job.transfer ?? job.car)?.blocked
                      ? "Blocked"
                      : (job.transfer ?? job.car)?.done
                        ? "At scene"
                        : "ETA " + duration(remaining(g, v, job))}
                  </p>
                )}
                <div className="row">
                  <button onClick={() => locate(u.node)}>
                    <LocateFixed />
                    Locate
                  </button>
                  <button
                    disabled={!!u.assignment || v.replay}
                    onClick={() => edit({ type: "availability", unit: i })}
                  >
                    {u.offline ? "Make available" : "Take offline"}
                  </button>
                </div>
              </section>
            );
          })}
        </div>
      )}
      {page === 3 && (
        <>
          <section>
            <h4>Road conditions</h4>
            {option("otherSignals", "Show unrelated signals")}
            <p>Select a junction on the map or search streets.</p>
            <select
              aria-label="Road segment"
              value={p.edge}
              onChange={(e) => p.setEdge(+e.target.value)}
            >
              {[edge, ...roadList].map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name} · #{e.id}
                </option>
              ))}
            </select>
            <p>
              {Math.round(edge.length)} m · {g.label(edge.b)}
            </p>
            <div className="row">
              <button onClick={() => locate(edge.a)}>Locate</button>
              <button
                disabled={v.replay}
                onClick={() => edit({ type: "close", edge: p.edge })}
              >
                {v.config.closed.includes(p.edge) ? "Reopen" : "Close segment"}
              </button>
            </div>
            {v.config.closed.map((i) => (
              <button className="link red" key={i} onClick={() => p.setEdge(i)}>
                Closed · {g.edges[i].name} #{i}
              </button>
            ))}
          </section>
          <section>
            <h4>Restart with new conditions</h4>
            <label>
              Load {Math.round(config.load * 100)}%
              <input
                type="range"
                min=".1"
                max="1"
                step=".01"
                value={config.load}
                onChange={(e) =>
                  setConfig({ ...config, load: +e.target.value })
                }
              />
            </label>
            <label>
              Advanced unit at {config.threshold}+ affected
              <input
                type="range"
                min={1}
                max={20}
                value={config.threshold}
                onChange={(e) =>
                  setConfig({ ...config, threshold: +e.target.value })
                }
              />
            </label>
            <label>
              Signal cycle {config.cycle}s
              <input
                type="range"
                min={12}
                max={100}
                step={2}
                value={config.cycle}
                onChange={(e) =>
                  setConfig({ ...config, cycle: +e.target.value })
                }
              />
            </label>
            <button onClick={() => reset(config)}>Apply & restart</button>
          </section>
          <section>
            <h4>Signals • {g.signals.size}</h4>
            <p>
              NS / EW show the open axis. Amber holds both directions. Outlined
              markers follow the active route. Zoom in for directional labels.
            </p>
            {[
              ...new Set([
                ...Object.keys(v.lights).map(Number),
                ...Object.keys(v.restored).map(Number),
                ...signals,
              ]),
            ].map((n) => (
              <button className="link" key={n} onClick={() => locate(n)}>
                {g.label(n)} ·{" "}
                {[
                  ...new Set([
                    signalState(v, n).state,
                    signalState(v, n).direction,
                  ]),
                ].join(" · ")}
              </button>
            ))}
          </section>
        </>
      )}
      {page === 4 && (
        <>
          <section>
            <h4>Synthetic hospitals & capacity</h4>
            <p>Spaces shown against the 20-space simulation limit.</p>
            <p>
              {c.hospital >= 0 && c.status !== "Cancelled"
                ? "Assigned • " + g.city.facilities[c.hospital][0]
                : destinations.length
                  ? "Fastest eligible • " + destinations[0].name
                  : "No eligible destination"}{" "}
              · {incident(c.id)}
            </p>
          </section>
          {g.city.facilities.map(([name, node], i) => {
            const d = destinations.find((r) => r.i === i);
            return (
              <section
                key={name}
                className={i === p.highlight ? "selected" : ""}
              >
                <div className="row between">
                  <strong>{name}</strong>
                  <button title="Locate hospital" onClick={() => locate(node)}>
                    <LocateFixed />
                  </button>
                </div>
                <p>
                  {g.city.standardOnly.includes(i)
                    ? "Standard only"
                    : "Advanced & standard"}{" "}
                  ·{" "}
                  {c.hospital === i && c.status !== "Cancelled" ? (
                    <b className="mint">
                      Assigned destination ·{" "}
                      {c.status === "Complete"
                        ? "Arrived"
                        : c.transfer?.blocked
                          ? "Blocked"
                          : "ETA " + duration(remaining(g, v, c))}
                    </b>
                  ) : d ? (
                    "Route ETA " + duration(d.plan.eta)
                  ) : !v.config.capacity[i] ? (
                    "No free spaces"
                  ) : g.city.standardOnly.includes(i) && c.advanced ? (
                    "Advanced capability required"
                  ) : (
                    "No open route"
                  )}
                </p>
                <label>
                  <meter
                    aria-label={name + " free spaces"}
                    value={v.config.capacity[i]}
                    max={20}
                  />
                  Free spaces
                  <select
                    aria-label={name + " capacity"}
                    disabled={v.replay}
                    value={v.config.capacity[i]}
                    onChange={(e) =>
                      edit({
                        type: "capacity",
                        hospital: i,
                        value: +e.target.value,
                      })
                    }
                  >
                    {Array.from({ length: 21 }, (_, i) => (
                      <option key={i}>{i}</option>
                    ))}
                  </select>
                </label>
              </section>
            );
          })}
        </>
      )}
      {page === 5 && <Agents v={v} search={search} />}
      {page === 6 && <Analytics g={g} v={v} send={send} />}
      {page === 7 && (
        <>
          <section>
            <h4>Appearance</h4>
            {option("bright", "Brighter map")}
          </section>
          <section>
            <h4>Map layers</h4>
            {option("signals", "Traffic signals")}
            {option("otherSignals", "Unrelated signals")}
            {option("traffic", "Congestion")}
            {option("vehicles", "Civilian traffic")}
            {option("alternative", "Alternative routes")}
            {option("hospitals", "Hospitals")}
            {option("labels", "Map labels")}
          </section>
          <section>
            <h4>Animation & accessibility</h4>
            {option("motion", "Smooth movement & lights")}
            {option("autoCamera", "Automatic route framing")}
          </section>
          <ProviderSettings prefs={prefs} update={update} />
          <section>
            <h4>Simulation playback</h4>
            <label>
              Playback
              <select
                value={prefs.speed}
                onChange={(e) => update({ speed: +e.target.value })}
              >
                {[0.5, 1, 2, 5, 10].map((n) => (
                  <option key={n} value={n}>
                    {n}×
                  </option>
                ))}
              </select>
            </label>
          </section>
          <section>
            <h4>Scenario data</h4>
            <label>
              Preferred city
              <select
                value={g.city.id}
                onChange={(e) => p.switchCity(cityFor(e.target.value))}
              >
                {cities.map((city) => (
                  <option key={city.id} value={city.id}>
                    {city.name}, {city.country}
                  </option>
                ))}
              </select>
            </label>
            <p>
              {g.city.name}, {g.city.country} · {g.city.dataset} ·{" "}
              {g.city.attribution} / OpenStreetMap
            </p>
            <p>
              {g.edges.length.toLocaleString()} directed roads ·{" "}
              {g.signals.size.toLocaleString()} simulated signals. Changes start
              a fresh simulation.
            </p>
            <p>
              Export includes free capacity, synthetic reports and current road
              restrictions. Import restarts from the initial fleet positions.
            </p>
            <button onClick={exportConfig}>
              <Download />
              Export scenario
            </button>
            <label>
              Import scenario
              <input
                type="file"
                accept=".json"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  try {
                    if (file.size > 50000) throw Error();
                    setError("");
                    reset(importConfig(await file.text(), g));
                  } catch {
                    setError(
                      "Invalid scenario file. Select a ResQ Neural JSON export.",
                    );
                  }
                }}
              />
            </label>
            {error && <p className="red">{error}</p>}
            <button
              onClick={() => {
                if (confirm("Reset all preferences and demonstration data?")) {
                  update(defaults);
                  send({ type: "reset", config: scenario(0, g.city) });
                  p.select(1);
                }
              }}
            >
              Reset demonstration data
            </button>
          </section>
          <section>
            <h4>About & limitations</h4>
            <p>ResQ Neural · Educational simulation only</p>
            <p>
              Cannot contact emergency services, dispatch real vehicles,
              diagnose patients or control real signals. Facilities, incidents
              and operational conditions are synthetic.
            </p>
          </section>
        </>
      )}
    </aside>
  );
}
