import type { Call } from "./engine";
import { mission } from "./metrics";
import { clock, duration } from "./common";
export function Lifecycle({ c }: { c: Call }) {
  const steps: [string, number | undefined][] = [
    ["Review", c.created],
    ["Respond", c.car ? c.start : undefined],
    ["Arrive", c.arrival < 0 ? undefined : c.arrival],
    ["Transfer", c.transferStart],
    ["Complete", c.status === "Complete" ? c.closed : undefined],
  ];
  if (c.status === "Rejected" || c.status === "Cancelled") {
    const first = steps.findIndex(([, t]) => t === undefined);
    steps.splice(first, steps.length, [c.status, c.closed]);
  }
  return (
    <ol className="lifecycle" aria-label="Mission timeline">
      {steps.map(([name, t]) => (
        <li key={name} className={t === undefined ? "" : "reached"}>
          {name}
          <code>{t === undefined ? "—" : clock(t)}</code>
        </li>
      ))}
    </ol>
  );
}
export function Measurements({ c, time }: { c: Call; time: number }) {
  const m = mission(c, time);
  const rows = [
    ["Response distance", m.response_m === null ? "—" : m.response_m + " m"],
    ["Transfer distance", m.transfer_m === null ? "—" : m.transfer_m + " m"],
    ["Total distance", m.mission_m + " m"],
    ["Incident arrival", m.scene_at_s === null ? "—" : clock(m.scene_at_s)],
    [
      "Hospital arrival",
      m.hospital_at_s == null ? "—" : clock(m.hospital_at_s),
    ],
    ["Mission duration", duration(m.duration_s ?? 0)],
    ["Signal wait", m.total_wait_s + " s"],
    ["Priority intersections", m.unique_priorities],
  ];
  return (
    <details className="measurements" open={c.closed !== undefined}>
      <summary>
        Mission measurements · {c.closed === undefined ? "to date" : "final"}
      </summary>
      <dl>
        {rows.map(([k, val]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{val}</dd>
          </div>
        ))}
      </dl>
      <p>
        Distances round to the nearest meter after each leg and the total are
        calculated. Duration starts at dispatch and includes time on scene.
      </p>
    </details>
  );
}
