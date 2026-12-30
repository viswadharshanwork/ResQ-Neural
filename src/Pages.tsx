import { useState } from "react";
import {
  X,
  LocateFixed,
  Plus,
  Download,
  ChevronRight,
  Activity,
} from "lucide-react";
import { Engine, stages, finished, type Call } from "./engine";
import { pages } from "./shell";
import { facilities, names, scenario, type Config } from "./scenarios";
import {
  clock,
  incident,
  duration,
  download,
  exportResults,
  importConfig,
  type Prefs,
  defaults,
} from "./common";
import { Compare } from "./Mission";
import type { Command, View } from "./worker";
import type { Graph } from "./graph";
import { normal } from "./motion";
type Props = {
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
function Bars({
  title,
  rows,
}: {
  title: string;
  rows: [string, number, string?][];
}) {
  const max = Math.max(...rows.map((r) => r[1]), 1);
  return (
    <div className="bars">
      <h4>{title}</h4>
      {rows.length ? (
        rows.map(([name, value, color], i) => (
          <div key={i}>
            <span>{name}</span>
            <meter
              aria-label={title + " " + name}
              value={value}
              max={max}
              style={
                { "--color": color ?? "var(--mint)" } as React.CSSProperties
              }
            />
            <code>{value}</code>
          </div>
        ))
      ) : (
        <p>Awaiting arrival</p>
      )}
    </div>
  );
}
export function Pages(p: Props) {
  const { page, v, c, g, go, select, locate, send, prefs, update, reset } = p;
  const [search, query] = useState(""),
    [filter, setFilter] = useState("All"),
    [error, setError] = useState("");
  const [config, setConfig] = useState(v.initial);
  const match = (s: string) => s.toLowerCase().includes(search.toLowerCase());
  const edit = (a: Extract<Command, { type: "act" }>["action"]) =>
    send({ type: "act", action: a });
  const engine = new Engine(g, v.config);
  const destinations = page === 4 ? engine.hospitals(c) : [];
  const edge = g.edges[p.edge];
  const logs = v.logs.filter((l) =>
    match(stages[l.stage] + l.output + l.input + incident(l.call)),
  );
  const occupied = v.units.filter((u) => u.assignment).length;
  const completed = v.calls.filter((a) => a.car?.done);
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
        {pages[page]}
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
                ? ["All", "Open", "Closed"]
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
                  (filter === "All" || finished(a) === (filter === "Closed")),
              )
              .map((a) => (
                <section key={a.id}>
                  <button onClick={() => select(a.id)}>
                    {incident(a.id)} · {a.type}
                    <ChevronRight />
                  </button>
                  <p>{a.text}</p>
                  <p>
                    {a.status} · {v.units[a.unit]?.id ?? "Unassigned"}
                  </p>
                  <details>
                    <summary>Status history</summary>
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
        <div className="results">
          {v.units.map((u, i) => {
            const status = u.assignment
              ? "Assigned"
              : u.offline
                ? "Offline"
                : "Available";
            if (
              (filter !== "All" && filter !== status) ||
              !match(u.id + g.label(u.node))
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
                    className={u.offline ? "" : u.assignment ? "amber" : "mint"}
                  >
                    {status}
                  </span>
                </div>
                <p>
                  {u.advanced ? "Advanced" : "Standard"} ·{" "}
                  {u.assignment ? incident(u.assignment) : "No assignment"}
                </p>
                <p>{g.label(u.node)}</p>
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
            <p>Select a junction on the map or search streets.</p>
            <select
              aria-label="Road segment"
              value={p.edge}
              onChange={(e) => p.setEdge(+e.target.value)}
            >
              {[
                edge,
                ...g.edges
                  .filter((e) => e.id !== p.edge && match(e.name + " " + e.id))
                  .slice(0, 80),
              ].map((e) => (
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
            <p>Green north/south · Red east/west · Amber clearance</p>
            {[
              ...new Set([
                ...Object.keys(v.lights).map(Number),
                ...Array.from(g.signals)
                  .filter((n) => match(g.label(n)))
                  .slice(0, 24),
              ]),
            ].map((n) => (
              <button className="link" key={n} onClick={() => locate(n)}>
                {g.label(n)} ·{" "}
                {["EW", "NS"][
                  v.lights[n]?.phase ?? normal(n, v.time, v.config)
                ] ?? "Clearance"}{" "}
                {v.lights[n]?.owner ? "Priority" : ""}
              </button>
            ))}
          </section>
        </>
      )}
      {page === 4 && (
        <>
          <section>
            <h4>Synthetic capacity</h4>
            <p>
              {c.hospital >= 0
                ? "Assigned • " + facilities[c.hospital][0]
                : destinations.length
                  ? "Fastest eligible • " + destinations[0].name
                  : "No eligible destination"}{" "}
              · {incident(c.id)}
            </p>
          </section>
          {facilities.map(([name, node], i) => {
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
                  {i === 1 ? "Standard only" : "Advanced & standard"} ·{" "}
                  {d
                    ? duration(d.plan.eta) + " travel"
                    : "Unavailable for new assignment"}
                </p>
                <label>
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
      {page === 5 && (
        <>
          <section>
            <h4>
              Orchestration ·{" "}
              {prefs.enabled ? "Ollama requested" : "Offline rules"}
            </h4>
            <div className="pipeline">
              {stages.map((s, i) => {
                const l = v.logs.findLast((a) => a.stage === i);
                return (
                  <div key={s}>
                    <Activity className={l ? "mint" : ""} size={15} />
                    {s}
                    <small>{l ? l.ms.toFixed(2) + " ms" : "Waiting"}</small>
                  </div>
                );
              })}
            </div>
            <p>
              Intake → assessment → road graph → ranking → operator → priority →
              transfer → analysis
            </p>
          </section>
          <div className="results">
            {logs
              .slice()
              .reverse()
              .map((l, i) => (
                <section key={i}>
                  <div className="row between">
                    <strong>{stages[l.stage]}</strong>
                    <code>{clock(l.time)}</code>
                  </div>
                  <p className={l.input.includes("fallback") ? "amber" : ""}>
                    {incident(l.call)} · {l.input} → {l.output}
                  </p>
                  <small>{l.ms.toFixed(3)} ms</small>
                </section>
              ))}
          </div>
        </>
      )}
      {page === 6 && (
        <>
          <section>
            <div className="row">
              <button onClick={() => exportResults(v)}>
                <Download />
                Results JSON
              </button>
              <button onClick={() => exportResults(v, true)}>CSV</button>
            </div>
            <p>
              {names[v.config.index]} · Seed {v.config.seed}
            </p>
          </section>
          <section>
            <Bars
              title="Response • seconds"
              rows={completed.flatMap(
                (a) =>
                  [
                    [incident(a.id), a.car!.elapsed],
                    ...(a.base?.done
                      ? [
                          ["Standard " + a.id, a.base.elapsed, "#779cc5"] as [
                            string,
                            number,
                            string,
                          ],
                        ]
                      : []),
                  ] as [string, number, string?][],
              )}
            />
            <Bars
              title="Signal delay • seconds"
              rows={completed.flatMap((a) => [
                [incident(a.id), a.car!.wait],
                ["Standard " + a.id, a.base!.wait, "#779cc5"],
              ])}
            />
            <Bars
              title="Fleet utilization • now"
              rows={[
                ["Assigned", occupied],
                [
                  "Available",
                  v.units.filter((u) => !u.assignment && !u.offline).length,
                ],
                ["Offline", v.units.filter((u) => u.offline).length, "#8491a7"],
              ]}
            />
            <Bars
              title="Simulation outcomes"
              rows={Array.from(new Set(v.calls.map((a) => a.status)), (s) => [
                s,
                v.calls.filter((a) => a.status === s).length,
              ])}
            />
          </section>
          <section>
            <h4>Scenario comparison</h4>
            <p>
              Run the seven built-in scenarios in isolation. Each assigns the
              fastest eligible unit at time zero.
            </p>
            <button
              disabled={v.running}
              onClick={() => {
                if (confirm("Approve all seven simulated benchmark runs?"))
                  send({ type: "benchmark" });
              }}
            >
              Run benchmarks
            </button>
            {v.running && <p>Pause the mission to run benchmarks.</p>}
            {v.benchmarks && (
              <>
                <p>Measured seconds · standard / optimized</p>
                {v.benchmarks.map((r) => (
                  <p key={r.index + "-" + r.id}>
                    {r.name} · {r.unit}{" "}
                    <code>
                      {r.standard} / {r.optimized}
                    </code>
                  </p>
                ))}
                <button
                  onClick={() => download("benchmarks.json", v.benchmarks)}
                >
                  Export benchmarks
                </button>
              </>
            )}
          </section>
          {v.calls.map((a) => (
            <section key={a.id}>
              <h4>
                {incident(a.id)} · {a.status}
              </h4>
              <Compare
                g={g}
                v={v}
                c={a}
                index={Math.max(
                  0,
                  a.rank.findIndex((r) => r.unit === a.unit),
                )}
              />
            </section>
          ))}
        </>
      )}
      {page === 7 && (
        <>
          <section>
            <h4>Preferences</h4>
            {(["bright", "motion", "enabled"] as const).map((key, i) => (
              <label key={key}>
                <input
                  type="checkbox"
                  checked={prefs[key]}
                  onChange={(e) => update({ [key]: e.target.checked })}
                />
                {
                  [
                    "Brighter map",
                    "Smooth movement & lights",
                    "Local Ollama for new reports",
                  ][i]
                }
              </label>
            ))}
            {prefs.enabled && (
              <>
                <label>
                  Model
                  <input
                    value={prefs.model}
                    onChange={(e) => update({ model: e.target.value })}
                  />
                </label>
                <p>
                  127.0.0.1:11434 · Synthetic reports only. Invalid responses
                  use offline rules.
                </p>
              </>
            )}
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
                  send({ type: "reset", config: scenario(0) });
                  p.select(1);
                }
              }}
            >
              Reset demonstration data
            </button>
          </section>
          <section>
            <h4>Educational simulation only</h4>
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
