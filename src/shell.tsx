import {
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
  page,
  go,
  time,
  active,
  free,
  status,
  children,
}: {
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
          San Francisco, CA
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
        <button
          className="mode"
          onClick={() =>
            alert(
              "Educational simulation only. Cannot contact emergency services, dispatch real vehicles, diagnose patients or control real signals. Use synthetic reports only.",
            )
          }
        >
          <FlaskConical />
          Simulation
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
