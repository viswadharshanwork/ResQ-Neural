import { localPage } from "./ollama";
import { mission, reduction } from "./metrics";
import { intake } from "./agents";
import type { View } from "./worker";
import { forecast } from "./corridor";
import { Graph, seconds, type Plan } from "./graph";
import type { Call } from "./engine";
import { configSchema, verifyCity } from "./scenarios";
export const pad = (n: number) => String(n).padStart(2, "0");
export const duration = (n: number) =>
  pad(Math.floor(n / 60)) + ":" + pad(n % 60);
export const clock = (n: number) =>
  new Date((n + 30600) * 1000).toISOString().slice(11, 19);
export const incident = (id: number) => "INC-" + String(id).padStart(3, "0");
export const km = (d: number) => (d / 1000).toFixed(2) + " km";
export function remaining(g: Graph, v: View, c: Call, p?: Plan) {
  const car = c.transfer ?? c.car;
  if (!car) return p?.eta ?? 0;
  return Math.max(
    0,
    car.plan.ids
      .slice(car.index)
      .reduce((a, id) => a + seconds(g.edges[id], v.config), 0) - car.spent,
  );
}
export function comparison(g: Graph, v: View, c: Call, i = 0) {
  const candidate = c.rank[i];
  if (!candidate || c.status === "Cancelled" || c.status === "Rejected") return;
  const measured = c.base?.done && c.car?.done;
  const predicted = (car: typeof c.car, plan: Plan, priority: boolean) => {
    if (!car) return forecast(g, plan, v.time, v.config, priority);
    if (car.done) return car;
    return forecast(g, car.plan, v.time, v.config, priority, car);
  };
  const a = predicted(c.base, candidate.standard, false),
    b = predicted(c.car, candidate.route, true);
  const saved = a.elapsed - b.elapsed;
  return {
    a,
    b,
    saved,
    pct: reduction(a.elapsed, b.elapsed),
    measured,
  };
}
export const download = (file: string, value: unknown) => {
  const url = URL.createObjectURL(
    new Blob(
      [typeof value === "string" ? value : JSON.stringify(value, null, 2)],
      { type: file.endsWith(".csv") ? "text/csv" : "application/json" },
    ),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
export function exportResults(view: View, csv = false) {
  const results = view.calls.map((c) => ({
    incident: incident(c.id),
    city: view.config.city,
    dataset: view.config.dataset,
    scenario: view.config.city + "-" + view.config.index,
    type: c.type,
    ...mission(c, view.time),
    reduction_pct:
      c.base?.done && c.car?.done
        ? reduction(c.base.elapsed, c.car.elapsed)
        : null,
    status: c.status,
    unit: view.units[c.unit]?.id ?? "",
    dispatch_s: c.car ? c.start : null,
    standard_s: c.base?.done ? c.base.elapsed : null,
    response_s: c.car?.done ? c.car.elapsed : null,
    saved_s:
      c.base?.done && c.car?.done ? c.base.elapsed - c.car.elapsed : null,
    meters: Math.round(c.car?.distance ?? 0),
    baseline_m: Math.round(c.base?.distance ?? 0),
    wait_s: c.car?.wait ?? 0,
    baseline_wait_s: c.base?.wait ?? 0,
    prioritized: c.car?.priority.length ?? 0,
  }));
  if (csv)
    download(
      "responses.csv",
      [
        Object.keys(results[0]).join(","),
        ...results.map((r) => Object.values(r).join(",")),
      ].join("\r\n"),
    );
  else
    download("results.json", {
      seed: view.config.seed,
      elapsed: view.time,
      conditions: view.config,
      results,
      events: view.logs,
    });
}
export function importConfig(raw: string, g: Graph) {
  const config = configSchema.parse(JSON.parse(raw));
  verifyCity(config, g.city);
  if (config.closed.some((e) => !g.edges[e])) throw Error("Unknown road");
  config.reports.forEach((text) => intake(text, g));
  return config;
}
export type Prefs = {
  language: "auto" | "en" | "ta";
  recognizer: "off" | "browser" | "local";
  speak: boolean;
  enVoice: string;
  taVoice: string;
  rate: number;
  timeout: number;
  fallback: boolean;
  autoCamera: boolean;
  otherSignals: boolean;
  panel: number;
  bright: boolean;
  motion: boolean;
  enabled: boolean;
  model: string;
  speed: number;
  signals: boolean;
  traffic: boolean;
  hospitals: boolean;
  vehicles: boolean;
  alternative: boolean;
  labels: boolean;
};
export const defaults: Prefs = {
  language: "auto",
  recognizer: "off",
  speak: false,
  enVoice: "",
  taVoice: "",
  rate: 1,
  timeout: 30000,
  fallback: true,
  autoCamera: true,
  otherSignals: true,
  panel: 0,
  bright: false,
  motion:
    typeof matchMedia === "undefined" ||
    !matchMedia("(prefers-reduced-motion: reduce)").matches,
  enabled: false,
  model: "qwen3:4b",
  speed: 1,
  signals: true,
  traffic: false,
  hospitals: true,
  vehicles: true,
  alternative: true,
  labels: true,
};
export function readPrefs() {
  try {
    const value = JSON.parse(localStorage.getItem("resq1") || "{}");
    const next = Object.fromEntries(
      Object.entries(defaults).map(([k, d]) => [
        k,
        typeof value[k] === typeof d ? value[k] : d,
      ]),
    ) as Prefs;
    if (![0.5, 1, 2, 5, 10].includes(next.speed)) next.speed = 1;
    if (!Number.isFinite(next.panel) || next.panel < 340 || next.panel > 760)
      next.panel = 0;
    if (!defaults.motion) next.motion = false;
    if (!["auto", "en", "ta"].includes(next.language)) next.language = "auto";
    if (!["off", "local", "browser"].includes(next.recognizer))
      next.recognizer = "off";
    if (
      !Number.isInteger(next.timeout) ||
      next.timeout < 1000 ||
      next.timeout > 120000
    )
      next.timeout = 30000;
    if (next.rate < 0.6 || next.rate > 1.5) next.rate = 1;
    if (!localPage()) {
      next.enabled = false;
      next.recognizer = "off";
      next.speak = false;
      next.taVoice = "";
      next.enVoice = "";
    }
    return next;
  } catch {
    return defaults;
  }
}
