import { useState, useRef } from "react";
import { Download, ChevronDown } from "lucide-react";
import { clock, incident, download, exportResults } from "./common";
import { stages, type Log } from "./engine";
import { mission, reduction } from "./metrics";
import type { View, Command } from "./worker";
import type { Graph } from "./graph";
import { Compare } from "./Mission";
import { cityFor } from "./scenarios";

// Keep the original SF file schema and property order for existing clients.
function legacyResponse(r: NonNullable<View["benchmarks"]>[number]) {
  return {
    name: r.name,
    index: r.index,
    seed: r.seed,
    id: r.id,
    unit: r.unit,
    standard: r.standard,
    optimized: r.optimized,
    standardWait: r.standardWait,
    optimizedWait: r.optimizedWait,
    priorities: r.priorities,
    standardMeters: r.standardMeters,
    optimizedMeters: r.optimizedMeters,
  };
}
const sources = [
  "Caller report",
  "Emergency intake",
  "Incident assessment",
  "Fleet availability",
  "Route intelligence",
  "Approved assignment",
  "Incident arrival",
  "Response & transfer",
];
const tools = [
  "Local parser / optional Ollama",
  "Capability rules",
  "Fleet registry",
  "Dijkstra road graph",
  "Road ETA ranking",
  "Signal controller model",
  "Capacity & route search",
  "Simulation clock",
];
function result(l?: Log) {
  return l?.outcome ?? "Waiting";
}
export function Agents({ v, search }: { v: View; search: string }) {
  const [stage, setStage] = useState(-1),
    [outcome, setOutcome] = useState("All");
  const openedAt = useRef(v.logs.length);
  const events = v.logs.filter(
    (l) =>
      (stage < 0 || l.stage === stage) &&
      (outcome === "All" || l.outcome === outcome) &&
      [stages[l.stage], l.input, l.output, incident(l.call)]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const last = v.logs.findLast((l) => l.stage === 0);
  return (
    <>
      <section className="orchestration">
        <div className="row between">
          <h4>Pipeline</h4>
          <small>
            {last?.input.split(" · ").slice(0, 2).join(" · ") ??
              "Awaiting input"}
          </small>
        </div>
        <div className="stages">
          {stages.map((s, i) => {
            const l = v.logs.findLast((a) => a.stage === i);
            return (
              <button
                key={i}
                aria-pressed={stage === i}
                onClick={() => setStage(stage === i ? -1 : i)}
              >
                <span
                  className={
                    "lamp " +
                    result(l) +
                    (l && v.logs.lastIndexOf(l) >= openedAt.current
                      ? " fresh"
                      : "")
                  }
                  key={l ? v.logs.lastIndexOf(l) : "idle"}
                />
                <span>
                  {s}
                  <small>{result(l)}</small>
                </span>
                <code>
                  {l ? (l.ms < 0.01 ? "<0.01" : l.ms.toFixed(2)) + " ms" : "—"}
                </code>
              </button>
            );
          })}
        </div>
        {stage >= 0 && (
          <p>
            <b>{tools[stage]}</b>
            <br />
            Depends on {sources[stage]}
          </p>
        )}
      </section>
      <section className="history">
        <div className="row between">
          <h4>Execution history · {events.length}</h4>
          <select
            aria-label="Execution result"
            value={outcome}
            onChange={(e) => setOutcome(e.target.value)}
          >
            {["All", "Success", "Failure", "Fallback"].map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </div>
        {stage >= 0 && (
          <button className="link" onClick={() => setStage(-1)}>
            Show all agents
          </button>
        )}
        {!events.length && <p>No matching executions</p>}
        {events
          .slice()
          .reverse()
          .map((l, i) => (
            <details
              key={
                events.length - i + "-" + stage + "-" + l.time + "-" + l.output
              }
            >
              <summary>
                <span className={"lamp " + result(l)} />
                <strong>
                  {stages[l.stage]}
                  <small>{l.output}</small>
                </strong>
                <code>{clock(l.time)}</code>
                <ChevronDown />
              </summary>
              <dl>
                <div>
                  <dt>Source</dt>
                  <dd>
                    {cityFor(l.city).name} ·{" "}
                    {l.call ? incident(l.call) : "Simulation"}
                  </dd>
                </div>
                <div>
                  <dt>Input</dt>
                  <dd>{l.input}</dd>
                </div>
                <div>
                  <dt>Result</dt>
                  <dd>
                    {result(l)} · {l.ms.toFixed(3)} ms
                  </dd>
                </div>
              </dl>
              <p>
                {tools[l.stage]} · Requires {sources[l.stage]}
              </p>
            </details>
          ))}
      </section>
    </>
  );
}
type Bar = [string, number, string?];
function Bars({
  title,
  rows,
  unit = "s",
}: {
  title: string;
  rows: Bar[];
  unit?: string;
}) {
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return (
    <div className="bars">
      <h4>{title}</h4>
      {rows.length ? (
        rows.map(([name, n, color], i) => (
          <div
            key={i}
            role="group"
            className="bar"
            tabIndex={0}
            aria-label={name + " " + n + unit}
          >
            <span>{name}</span>
            <meter
              aria-label={name}
              min={0}
              value={n}
              max={max}
              style={
                { "--color": color ?? "var(--mint)" } as React.CSSProperties
              }
            />
            <code>
              {n}
              {unit}
            </code>
            <small role="tooltip">
              {title} · {name} · {n}
              {unit}
            </small>
          </div>
        ))
      ) : (
        <p>Awaiting a measured result</p>
      )}
    </div>
  );
}
export function Analytics({
  g,
  v,
  send,
}: {
  g: Graph;
  v: View;
  send: (a: Command) => void;
}) {
  const completed = v.calls.filter(
    (a) => a.car?.done && a.base?.done && a.status !== "Cancelled",
  );
  const compare = (wait: boolean) =>
    completed.flatMap((a): Bar[] => [
      ["Standard #" + a.id, wait ? a.base!.wait : a.base!.elapsed, "#849fca"],
      ["Optimized #" + a.id, wait ? a.car!.wait : a.car!.elapsed],
    ]);
  const stages = v.calls.flatMap((a): Bar[] => {
    if (!a.car) return [];
    const m = mission(a, v.time);
    return [
      ["Response #" + a.id, a.car.elapsed],
      ["Scene #" + a.id, m.scene_s ?? 0, "#e2b664"],
      ["Transfer #" + a.id, m.transfer_s ?? 0, "#78b7fa"],
    ];
  });
  return (
    <>
      <section className="exports">
        <div className="row">
          <button onClick={() => exportResults(v)}>
            <Download />
            Results JSON
          </button>
          <button onClick={() => exportResults(v, true)}>CSV</button>
        </div>
        <p>
          {cityFor(v.config.city).name} ·{" "}
          {cityFor(v.config.city).names[v.config.index]} · Seed {v.config.seed}{" "}
          · {v.config.cycle}s cycle · {Math.round(v.config.load * 100)}% load
        </p>
      </section>
      <section className="analysis">
        {v.calls
          .filter(
            (a) =>
              a.rank.length && !["Rejected", "Cancelled"].includes(a.status),
          )
          .map((a) => (
            <div className="analysisCall" key={a.id}>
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
            </div>
          ))}
        <Bars title="Response time" rows={compare(false)} />
        <Bars title="Signal delay" rows={compare(true)} />
        <Bars title="Mission stages · elapsed" rows={stages} />
        <Bars
          title="Fleet utilization · current"
          unit=""
          rows={[
            ["Assigned", v.units.filter((u) => u.assignment).length],
            [
              "Available",
              v.units.filter((u) => !u.offline && !u.assignment).length,
              "#78b7fa",
            ],
            ["Offline", v.units.filter((u) => u.offline).length, "#96a2b4"],
          ]}
        />
        <Bars
          title="Incident outcomes"
          unit=""
          rows={Array.from(new Set(v.calls.map((a) => a.status)), (s) => [
            s,
            v.calls.filter((a) => a.status === s).length,
          ])}
        />
      </section>
      <section>
        <h4>Scenario comparison</h4>
        <p>
          Seven isolated runs. Approve the first eligible unit by ETA for each
          incident at second zero. Times exclude transfer.
        </p>
        <div className="row wrap">
          <button
            disabled={v.running}
            onClick={() => {
              if (confirm("Approve all seven simulated benchmark runs?"))
                send({ type: "benchmark" });
            }}
          >
            Run benchmarks
          </button>
          {v.benchmarks && (
            <>
              <button
                onClick={() =>
                  download(
                    "benchmarks.json",
                    v.config.city === "sf"
                      ? v.benchmarks?.map(legacyResponse)
                      : v.benchmarks,
                  )
                }
              >
                Export benchmarks
              </button>
              {v.config.city === "sf" && (
                <button
                  onClick={() => download("sf-detailed.json", v.benchmarks)}
                >
                  Detailed JSON
                </button>
              )}
            </>
          )}
        </div>
        {v.running && <p>Pause to run benchmarks.</p>}
        {v.benchmarks && (
          <div className="bench">
            <p>
              {cityFor(v.config.city).name} · {v.config.dataset} · Synthetic
              traffic and resources
            </p>
            {v.benchmarks.map((r) => (
              <div key={r.index + "-" + r.id}>
                <strong>
                  {r.name} · {r.unit}
                </strong>
                <Bars
                  title={"Seed " + r.seed}
                  rows={[
                    ["Standard", r.standard, "#849fca"],
                    ["Optimized", r.optimized],
                  ]}
                />
                <small>
                  {r.standard - r.optimized}s saved ·{" "}
                  {reduction(r.standard, r.optimized)}% reduction · Wait{" "}
                  {r.standardWait}s / {r.optimizedWait}s
                </small>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
