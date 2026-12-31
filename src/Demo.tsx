import { useRef, useEffect, type ReactNode } from "react";
import { ArrowRight, X, Route } from "lucide-react";
import { cities, type City } from "./scenarios";
import type { View } from "./worker";
import { mission } from "./metrics";
import { finished } from "./engine";
import { localPage } from "./ollama";

export function Decision({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      className="decision"
      ref={ref}
      onCancel={close}
      aria-labelledby="decision-title"
    >
      <div className="row between">
        <span className="mint">RESQ NEURAL / SIMULATION</span>
        <button aria-label="Close dialog" onClick={close}>
          <X />
        </button>
      </div>
      <h2 id="decision-title">{title}</h2>
      {children}
    </dialog>
  );
}

export function DemoPicker({
  close,
  start,
}: {
  close: () => void;
  start: (c: City) => void;
}) {
  return (
    <Decision title="Quick Demo" close={close}>
      <p>
        Take the operator’s seat. Review a synthetic collision report, approve a
        unit and follow its route to hospital at 10× speed.
      </p>
      <ol>
        <li>Compare road estimates before dispatch.</li>
        <li>Watch simulated signal priority and transfer.</li>
        <li>Check measured response times in Analytics.</li>
      </ol>
      <p>
        Choose a city to start a fresh run. This clears current incidents,
        replay and results.
      </p>
      {cities.map((city) => (
        <button className="preset" key={city.id} onClick={() => start(city)}>
          <Route />
          <span>
            {city.name}
            <small>{city.names[0]}</small>
          </span>
          <ArrowRight />
        </button>
      ))}
      <small>
        Educational simulation only · Presets use rules, even with local AI
        enabled. No real dispatch.
      </small>
    </Decision>
  );
}

export function firstVisit() {
  try {
    return localStorage.getItem("resq-tour") !== "1";
  } catch {
    return true;
  }
}
export function remember() {
  try {
    localStorage.setItem("resq-tour", "1");
  } catch {
    /* Private sessions can still dismiss this visit. */
  }
}

export function Welcome({
  open,
  dismiss,
}: {
  open: () => void;
  dismiss: () => void;
}) {
  return (
    <section className="guide">
      <div className="row between">
        <strong>First mission?</strong>
        <button onClick={dismiss} aria-label="Dismiss introduction">
          <X />
        </button>
      </div>
      <p>
        Try a guided simulation or review the incident below. Use fictional
        reports only.
      </p>
      <button onClick={open}>
        Start guided tour <ArrowRight />
      </button>
      <small>
        {localPage()
          ? "Local simulation · Optional AI in Settings"
          : "Public simulation · Deterministic rules"}
      </small>
    </section>
  );
}

export function Guide({
  v,
  stop,
  restart,
  analytics,
}: {
  v: View;
  stop: () => void;
  restart: () => void;
  analytics: () => void;
}) {
  const c = v.calls[0],
    done = finished(c),
    m = mission(c, v.time);
  const ref = useRef<HTMLElement>(null);
  const unit = v.units[c.rank[0]?.unit]?.id;
  useEffect(() => {
    if (c.status === "Review") ref.current?.focus({ preventScroll: true });
    if (done || c.status === "Responding") {
      const panel = ref.current?.closest("aside");
      panel?.scrollTo(0, 0);
      panel?.closest("main")?.scrollTo(0, 0);
    }
  }, [c.status, done]);
  const stages = {
    Review: [
      "01 / Intake & dispatch",
      "Review the location and people below. " +
        (unit ? unit + " ranks first. " : "") +
        "Compare ETAs, then select Approve dispatch or Run scenario.",
    ],
    Responding: [
      "02 / Response",
      "Follow the mint route. Priority requests can shorten signal waits. Pause or change speed below.",
    ],
    "On scene": [
      "03 / On scene",
      "The engine checks simulated hospital capability, capacity and travel time.",
    ],
    "Capacity hold": [
      "03 / Waiting for capacity",
      "Check Hospitals for available destinations.",
    ],
    Transfer: [
      "04 / Hospital transfer",
      "The unit stays assigned until handoff. Watch its second route on the map.",
    ],
    Complete: ["05 / Mission complete", "Handoff recorded and unit released."],
    Rejected: ["Review closed", "No unit was dispatched."],
    Cancelled: ["Assignment cancelled", "The run ended before handoff."],
  };
  return (
    <section
      ref={ref}
      tabIndex={-1}
      className="guide"
      aria-label="Guided mission"
    >
      <div className="row between">
        <strong aria-live="polite">{stages[c.status][0]}</strong>
        <button onClick={stop} aria-label="End tour">
          <X />
        </button>
      </div>
      <p>{stages[c.status][1]}</p>
      {c.status === "Complete" && (
        <p role="status">
          Mission {m.duration_s} s · {m.unique_priorities} priority
          intersections
          <br />
          {c.base?.done && c.car?.done
            ? "Standard " +
              c.base.elapsed +
              " s · Optimized " +
              c.car.elapsed +
              " s · " +
              Math.abs(c.base.elapsed - c.car.elapsed) +
              " s " +
              (c.base.elapsed >= c.car.elapsed ? "saved" : "extra")
            : "Waiting for the standard response to finish."}
        </p>
      )}
      {done && (
        <div className="row">
          <button onClick={analytics}>View analytics</button>
          <button onClick={restart}>Restart demo</button>
        </div>
      )}
    </section>
  );
}
