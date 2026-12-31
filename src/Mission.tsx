import { Lifecycle, Measurements } from "./Lifecycle";
import { useState } from "react";
import {
  CarFront,
  HeartPulse,
  Flame,
  PersonStanding,
  Plus,
  Check,
  X,
  Route,
  Activity,
  Ambulance,
  MapPin,
  ChevronDown,
  ArrowRight,
  Timer,
  TrafficCone,
  RadioTower,
  Hospital,
} from "lucide-react";
import { comparison, duration, km, incident, clock, remaining } from "./common";
import { finished, type Call } from "./engine";
import { categories } from "./scenarios";
import type { Graph } from "./graph";
import type { Command, View } from "./worker";

export function Compare({
  g,
  v,
  c,
  index = 0,
}: {
  g: Graph;
  v: View;
  c: Call;
  index?: number;
}) {
  const data = comparison(g, v, c, index);
  if (!data) return null;
  const { a, b, saved, pct, measured } = data;
  if (a.blocked || b.blocked)
    return <p>Comparison paused until a route becomes available.</p>;
  return (
    <details className="compare">
      <summary>
        <span className="row">
          <Timer />
          Response time <small>{measured ? "Measured" : "Estimate"}</small>
          <ChevronDown />
        </span>
        <div className="times">
          <div>
            <small>Standard</small>
            <strong>{duration(a.elapsed)}</strong>
          </div>
          <ArrowRight />
          <div>
            <small>Optimized</small>
            <strong className="mint">{duration(b.elapsed)}</strong>
          </div>
          <div className={saved >= 0 ? "saving" : "saving amber"}>
            {saved === 0
              ? "Equal time"
              : Math.abs(pct) +
                "% " +
                (saved > 0 ? "shorter" : "longer") +
                " response time"}
            <small>
              {Math.abs(saved)} s {saved >= 0 ? "saved" : "extra"}
            </small>
          </div>
        </div>
      </summary>
      <p>
        Standard / optimized • {km(a.distance)} / {km(b.distance)}
        <br />
        Signal wait • {a.wait}s / {b.wait}s<br />
        Priority intersections • {b.priority.length}
      </p>
      <p>
        Seed {v.config.seed} · {v.config.cycle}s cycle ·{" "}
        {Math.round(v.config.load * 100)}% load. Same unit and start. Estimates
        assume isolated traffic priority and fixed roads. Transfer excluded.
      </p>
    </details>
  );
}
type Props = {
  guide: React.ReactNode;
  g: Graph;
  v: View;
  c: Call;
  index: number;
  setIndex: (i: number) => void;
  send: (a: Command) => void;
  create: () => void;
  select: (i: number) => void;
  go: (i: number) => void;
};
export function Mission({
  guide,
  g,
  v,
  c,
  index,
  setIndex,
  send,
  create,
  select,
  go,
}: Props) {
  const [folded, fold] = useState(false);
  const review = c.status === "Review",
    done = finished(c);
  const choice = c.rank[index] ?? c.rank[0];
  const unit = v.units[c.unit] ?? v.units[choice?.unit];
  const Icon = [CarFront, HeartPulse, Flame, PersonStanding][
    categories.indexOf(c.type)
  ];
  const act = (type: "reject" | "cancel" | "reroute") => {
    if (
      type === "reroute" ||
      confirm(
        type === "reject"
          ? "Reject this recommendation and close the incident?"
          : "Cancel this simulated assignment?",
      )
    )
      send({ type: "act", action: { type, id: c.id } });
  };
  const current = c.transfer ?? c.car;
  const destination =
    c.hospital >= 0 ? g.city.facilities[c.hospital][0] : c.location;
  const signal = Object.values(v.lights).find((l) => l.owner === c.id);
  const queued = Object.values(v.lights).some((l) => l.queued?.includes(c.id));
  return (
    <aside className={"mission" + (folded ? " folded" : "")} key={c.id}>
      <h2>
        <span>Mission control</span>
        <button
          className="fold"
          aria-label={folded ? "Open panel" : "Collapse panel"}
          aria-expanded={!folded}
          onClick={() => fold(!folded)}
        >
          <ChevronDown />
        </button>
        <button onClick={create} disabled={v.replay}>
          <Plus />
          New incident
        </button>
      </h2>
      {guide}
      <section className="incident">
        <div className="row between">
          <span className="row red">
            <i className="dot" />
            {incident(c.id)}
          </span>
          {v.calls.length > 1 && (
            <select
              aria-label="Current incident"
              value={c.id}
              onChange={(e) => select(+e.target.value)}
            >
              {v.calls.map((a) => (
                <option key={a.id} value={a.id}>
                  {incident(a.id)}
                </option>
              ))}
            </select>
          )}
          <span className={"badge " + (review ? "amber" : "mint")}>
            {review ? "Awaiting approval" : c.status}
          </span>
        </div>
        <div className="row subject">
          <span className="symbol">
            <Icon />
          </span>
          <div>
            <h3>{c.type}</h3>
            <span className="row">
              <MapPin />
              {c.location}
            </span>
          </div>
        </div>
        {c.source !== "Offline rules" && (
          <p className={c.source.includes("fallback") ? "amber" : "mint"}>
            {c.source}
          </p>
        )}
        <details>
          <summary>
            {c.people === null ? "Count unknown" : c.people + " affected"} ·{" "}
            {c.advanced ? "Advanced unit" : "Any unit"} · {c.service}
            <ChevronDown />
          </summary>
          <p>{c.text}</p>
          <p>
            {c.source} {c.summary}
            {c.transcript && (
              <span className="original">
                Original transcript · {c.transcript.join(" / ")}
              </span>
            )}
          </p>
        </details>
      </section>
      {review ? (
        <section className="ranking">
          <details open className="recommendation">
            <summary>
              <div className="row between">
                <h4>Unit recommendation</h4>
                <span className="minor">Road ETA</span>
              </div>
              <ChevronDown />
            </summary>
            {c.rank.slice(0, 3).map(({ unit: i, route }, j) => (
              <button
                key={i}
                onClick={() => setIndex(j)}
                aria-pressed={j === index}
              >
                <Ambulance />
                <code>{v.units[i].id}</code>
                {!j && <small className="best">Fastest</small>}
                <small>{km(route.distance)}</small>
                <code>{duration(route.eta)}</code>
              </button>
            ))}
            <details>
              <summary>
                {choice
                  ? index === 0
                    ? "Fastest eligible unit by road time"
                    : "Operator selection • " + unit.id
                  : "No eligible routes"}
                <ChevronDown />
              </summary>
              <p>
                Ranks open, directed routes by traffic-adjusted travel and
                intersection time. {c.explanation}
              </p>
              {c.rank.slice(3).map(({ unit: i, route }, j) => (
                <button key={i} onClick={() => setIndex(j + 3)}>
                  {v.units[i].id} · {km(route.distance)} · {duration(route.eta)}
                </button>
              ))}
              {c.excluded.map((e) => (
                <p key={e}>{e}</p>
              ))}
            </details>
          </details>
        </section>
      ) : (
        <section>
          <Lifecycle c={c} />
          {unit && current ? (
            <>
              <div className="row between subject assigned">
                <Ambulance />
                <b>{unit.id}</b>
                <code className="mint">
                  {done
                    ? "Closed"
                    : current.blocked
                      ? "Blocked"
                      : c.status === "On scene"
                        ? "Arrived"
                        : c.status === "Capacity hold"
                          ? "Capacity hold"
                          : "ETA " + duration(remaining(g, v, c))}
                </code>
              </div>
              <p className="row">
                <Route />
                {destination}
              </p>
              <progress
                aria-label="Route progress"
                max={Math.max(1, current.plan.ids.length)}
                value={
                  current.done
                    ? Math.max(1, current.plan.ids.length)
                    : current.index
                }
              />
              <Measurements c={c} time={v.time} />
            </>
          ) : (
            <p>Closed without dispatch</p>
          )}
        </section>
      )}
      {!done && (
        <section className="conditions">
          <span className="row">
            <TrafficCone className="amber" />
            {v.config.load > 0.7
              ? "Heavy"
              : v.config.load > 0.35
                ? "Moderate"
                : "Light"}{" "}
            traffic
          </span>
          <span className="row mint">
            <RadioTower />
            {review
              ? choice
                ? "Corridor ready"
                : "No route"
              : queued
                ? "Priority queued"
                : !signal
                  ? "Normal cycle"
                  : signal.phase === -1
                    ? "Priority requested"
                    : "Granted · " + (signal.axis ? "NS" : "EW")}
          </span>
        </section>
      )}
      {choice && c.status !== "Rejected" && c.status !== "Cancelled" && (
        <section>
          <Compare g={g} c={c} v={v} index={index} />
        </section>
      )}
      {!done && (
        <section className="actions">
          {review ? (
            <>
              <button
                disabled={!choice || v.replay}
                className="primary"
                onClick={() =>
                  send({
                    type: "act",
                    action: {
                      type: "approve",
                      id: c.id,
                      revision: c.revision,
                      unit: choice.unit,
                    },
                  })
                }
              >
                <Check />
                Approve dispatch
              </button>
              <button disabled={v.replay} onClick={() => act("reject")}>
                <X />
                Reject
              </button>
            </>
          ) : (
            <>
              <button
                disabled={v.replay || current?.done}
                onClick={() => act("reroute")}
              >
                <Route />
                Reroute
              </button>
              <button disabled={v.replay} onClick={() => act("cancel")}>
                Cancel
              </button>
            </>
          )}
        </section>
      )}
      {c.car && (
        <section>
          <button onClick={() => go(4)}>
            <Hospital />
            {c.hospital >= 0 ? destination : "Destination options"}
          </button>
        </section>
      )}
      <section className="feed">
        <details open>
          <summary>
            <ChevronDown />
            <h4 className="row">
              <Activity className="mint" />
              Agent activity
            </h4>
          </summary>
          <button className="link more" onClick={() => go(5)}>
            View log <ArrowRight />
          </button>
          {v.logs
            .filter((l) => l.call === c.id)
            .slice(-6)
            .reverse()
            .map((l, i) => (
              <div key={i}>
                <code>{clock(l.time)}</code>
                <i className={"dot " + (l.stage === 4 ? "mint" : "blue")} />
                {l.output}
              </div>
            ))}
        </details>
      </section>
    </aside>
  );
}
