import {
  CirclePlay,
  Activity,
  MapPinned,
  Siren,
  Ambulance,
  TrafficCone,
  Hospital,
  Workflow,
  ChartNoAxesCombined,
  Settings2,
  MapPin,
  FlaskConical,
  Clock3,
  Radio,
} from "lucide-react";
import { cities, cityFor, type City } from "./scenarios";
import type { ReactNode } from "react";
export const pages = [
  "Command Center",
  "Incidents",
  "Fleet",
  "Traffic Network",
  "Hospitals",
  "AI Agents",
  "Analytics",
  "Settings",
];
const icons = [
  MapPinned,
  Siren,
  Ambulance,
  TrafficCone,
  Hospital,
  Workflow,
  ChartNoAxesCombined,
  Settings2,
];
export function Shell({
  quick,
  city,
  switchCity,
  page,
  go,
  time,
  active,
  free,
  status,
  children,
}: {
  quick: () => void;
  city: City;
  switchCity: (city: City) => void;
  page: number;
  go: (i: number) => void;
  time: string;
  active: number;
  free: number;
  status: string;
  children: ReactNode;
}) {
  return (
    <div className="shell">
      <header>
        <strong className="brand">
          <span className="logo">
            <Activity size={24} strokeWidth={2.4} />
          </span>
          ResQ<span>Neural</span>
        </strong>
        <span className="city">
          <MapPin />
          <select
            aria-label="City"
            value={city.id}
            onChange={(e) => switchCity(cityFor(e.target.value))}
          >
            {cities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}, {c.country}
              </option>
            ))}
          </select>
        </span>
        <span className="stat">
          <i className="dot red" />
          {active} active <span>incident{active === 1 ? "" : "s"}</span>
        </span>
        <span className="stat">
          <Ambulance className="mint" />
          {free} available
        </span>
        <span className="engine">
          <Radio />
          {status}
        </span>
        <span className="time">
          <Clock3 />
          {time}
        </span>
        <button aria-label="Quick Demo" className="quick" onClick={quick}>
          <CirclePlay />
          <span>Quick </span>Demo
        </button>
        <button
          aria-label="Simulation"
          title="Educational simulation"
          className="mode"
          onClick={() =>
            alert(
              "Educational simulation only. Cannot contact emergency services, dispatch real vehicles, diagnose patients or control real signals. Use synthetic reports only.",
            )
          }
        >
          <FlaskConical />
          <span>Simulation</span>
        </button>
      </header>
      <nav aria-label="Operations">
        {icons.map((Icon, i) => (
          <button
            key={i}
            title={pages[i]}
            aria-label={pages[i]}
            aria-current={i === page ? "page" : undefined}
            onClick={() => go(i)}
          >
            <Icon size={21} />
          </button>
        ))}
      </nav>
      {children}
    </div>
  );
}
