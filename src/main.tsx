import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import "./style.css";
import "./console.css";
import "./refine.css";
import { Shell } from "./shell";
import { loadCity } from "./dataset";
import { cities, sf, type City } from "./scenarios";
import { CityMap, type Target } from "./Map";
import { Mission } from "./Mission";
import { Pages } from "./Pages";
import { scenario, type Config } from "./scenarios";
import { readPrefs, clock, duration, type Prefs } from "./common";
import { finished } from "./engine";
import type { Command, View } from "./worker";
import { Play, Pause, RotateCcw, History, X } from "lucide-react";

import {
  Decision,
  Guide,
  Welcome,
  DemoPicker,
  firstVisit,
  remember,
} from "./Demo";
import "./demo.css";
import { Report } from "./Report";

function Platform() {
  const [city, change] = useState(() => {
    try {
      return (
        cities.find((c) => c.id === localStorage.getItem("resq-city")) ?? sf
      );
    } catch {
      return sf;
    }
  });
  const [attempt, retry] = useState(0);
  const [pending, ask] = useState<City>();
  const [guided, setGuided] = useState(false);
  const start = (next: City, tour: boolean) => {
    ask(undefined);
    setGuided(tour);
    change(next);
    retry((n) => n + 1);
  };
  return (
    <>
      <App
        key={city.id + attempt}
        city={city}
        retry={() => retry((n) => n + 1)}
        guided={guided}
        setGuided={setGuided}
        demo={(next) => start(next, true)}
        switchCity={(next) => {
          if (next !== city) ask(next);
        }}
      />
      {pending && (
        <Decision
          title={"Switch to " + pending.name + "?"}
          close={() => ask(undefined)}
        >
          <p>
            This clears the current city’s incidents, fleet changes, routes,
            replay and results. Export any results you need first.
          </p>
          <div className="row">
            <button onClick={() => ask(undefined)}>Keep current city</button>
            <button className="primary" onClick={() => start(pending, false)}>
              Switch city
            </button>
          </div>
        </Decision>
      )}
    </>
  );
}
function App({
  guided,
  setGuided,
  demo,
  city,
  switchCity,
  retry,
}: {
  guided: boolean;
  setGuided: (value: boolean) => void;
  demo: (city: City) => void;
  city: City;
  switchCity: (c: City) => void;
  retry: () => void;
}) {
  const [welcome, introduce] = useState(firstVisit),
    [picker, pickDemo] = useState(false);
  const dismiss = () => {
    remember();
    introduce(false);
  };
  const quick = () => {
    dismiss();
    pickDemo(true);
  };
  const stopTour = () => setGuided(false);
  const [run, newRun] = useState(0);
  const [worker] = useState(
    () =>
      new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }),
  );
  const send = (a: Command) => worker.postMessage(a);
  const [v, setView] = useState<View>(),
    [data, setData] = useState<Awaited<ReturnType<typeof loadCity>>>();
  const [page, setPage] = useState(0),
    [selected, setSelected] = useState(1),
    [unit, chooseUnit] = useState(-1),
    [edge, setEdge] = useState(0);
  const [prefs, setPrefs] = useState(readPrefs),
    [focus, locate] = useState<Target | null>(null),
    [highlight, mark] = useState(-1);
  const [wide, expand] = useState(false);
  const [modal, open] = useState<string | null>(null),
    [busy, loading] = useState(false),
    [error, show] = useState("");
  function go(i: number) {
    setPage(i);
    expand(false);
    mark(-1);
    document.querySelector("main")?.scrollTo(0, 0);
  }
  function select(i: number) {
    setSelected(i);
    chooseUnit(-1);
    go(0);
  }
  function create() {
    show("");
    open("");
  }
  useEffect(() => {
    worker.onmessage = ({ data: m }) => {
      if (m.view) setView(m.view);
      if (m.error) {
        show(m.error);
        loading(false);
      }
      if (m.reset) newRun((n) => n + 1);
      if (m.created) {
        select(m.created);
        loading(false);
        open(null);
      }
    };
    worker.onerror = () => show("Simulation worker failed. Reload to retry.");
    const abort = new AbortController();
    loadCity(city, abort.signal)
      .then((data) => {
        if (abort.signal.aborted) return;
        setData(data);
        send({
          type: "init",
          roads: data.g.data,
          config: scenario(0, city),
          speed: guided ? 10 : prefs.speed,
        });
      })
      .catch(() => {
        if (!abort.signal.aborted)
          show(city.name + " map unavailable. Check the local files.");
      });
    return () => {
      abort.abort();
      worker.terminate();
    };
  }, []);
  const ready = !!v;
  useEffect(() => {
    if (ready)
      try {
        localStorage.setItem("resq-city", city.id);
      } catch {
        show("City preference available for this session only.");
      }
  }, [ready, city]);
  const update = (patch: Partial<Prefs>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    if (patch.speed) send({ type: "speed", value: patch.speed });
    try {
      localStorage.setItem("resq1", JSON.stringify(next));
    } catch {
      show("Preferences available for this session only.");
    }
  };
  if (!v || !data)
    return (
      <div className="loading">
        {error || "Loading " + city.name + " road network…"}
        {error && (
          <>
            <button onClick={retry}>Retry</button>
            {cities
              .filter((c) => c !== city)
              .map((c) => (
                <button key={run + "-" + c.id} onClick={() => switchCity(c)}>
                  {c.name}
                </button>
              ))}
          </>
        )}
      </div>
    );
  const { g, land } = data,
    c = v.calls[selected - 1] ?? v.calls[0],
    index = Math.max(
      0,
      c.rank.findIndex((r) => r.unit === (c.car ? c.unit : unit)),
    );
  const startDemo = (next: City) => {
    if (next !== city) {
      demo(next);
      return;
    }
    pickDemo(false);
    show("");
    select(1);
    locate(null);
    setEdge(0);
    setGuided(true);
    send({ type: "reset", config: scenario(0, city), demo: true });
  };
  const reset = (config: Config) => {
    if (
      (v.replay ||
        v.time ||
        v.calls.some((a) => finished(a)) ||
        JSON.stringify(v.config) !== JSON.stringify(v.initial) ||
        v.units.some((u, i) => u.offline !== v.initial.offline[i]) ||
        v.calls.some((a) => a.car) ||
        v.calls.length > v.initial.reports.length) &&
      !confirm("Restart the scenario and discard this run?")
    )
      return;
    show("");
    stopTour();
    select(1);
    setEdge(0);
    locate(null);
    send({ type: "reset", config });
  };
  const resize = (value: number) =>
    update({ panel: Math.round(Math.min(760, Math.max(340, value))) });
  const active = v.calls.filter((a) => !finished(a)).length;
  const canPlay =
    v.replay ||
    Object.keys(v.lights).length > 0 ||
    v.calls.some(
      (a) =>
        a.car && (!finished(a) || (a.status === "Complete" && !a.base?.done)),
    );
  const play = () => {
    if (!canPlay) {
      const next =
        c.status === "Review" ? c : v.calls.find((a) => a.status === "Review");
      if (!next) {
        reset(v.initial);
        return;
      }
      const proposal = next.rank[c === next ? index : 0];
      if (c !== next) select(next.id);
      else go(0);
      if (!proposal) {
        show("No eligible route. Review fleet status and closures.");
        return;
      }
      if (
        confirm(
          "Approve simulated dispatch of " +
            v.units[proposal.unit].id +
            " to " +
            next.location +
            "?",
        )
      )
        send({
          type: "act",
          action: {
            type: "approve",
            id: next.id,
            unit: proposal.unit,
            revision: next.revision,
          },
        });
      return;
    }
    send({ type: v.running ? "pause" : "play" });
  };
  return (
    <Shell
      quick={quick}
      city={city}
      switchCity={switchCity}
      page={page}
      go={go}
      active={active}
      free={v.units.filter((u) => !u.offline && !u.assignment).length}
      status={
        v.replay
          ? "Replay"
          : v.running
            ? "Engine running"
            : v.time
              ? "Engine paused"
              : "Engine ready"
      }
      time={clock(v.time)}
    >
      <main
        className={wide ? "wide" : ""}
        style={
          page === 0 && prefs.panel
            ? ({ "--panel-width": prefs.panel + "px" } as React.CSSProperties)
            : undefined
        }
      >
        <CityMap
          key={run}
          {...{ g, land, v, c, index, prefs, update, focus, select }}
          selectedEdge={edge}
          traffic={page === 3}
          choose={(i) => (i === 7 ? create() : reset(scenario(i, city)))}
          pick={(n) => {
            if (page === 3) setEdge(g.out.get(n)![0].id);
            else if (!v.replay) {
              show("");
              open(" at junction " + n);
            }
          }}
          showUnit={(i) => {
            go(2);
            mark(i);
          }}
          hospital={(i) => {
            go(4);
            mark(i);
          }}
        />
        {page === 0 && (
          <button
            className="splitter"
            title="Resize mission panel"
            aria-label="Resize mission panel"
            onDoubleClick={() => update({ panel: 0 })}
            onPointerDown={(e) =>
              e.currentTarget.setPointerCapture(e.pointerId)
            }
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId))
                resize(innerWidth - e.clientX);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft" || e.key === "ArrowRight")
                resize(
                  e.currentTarget.nextElementSibling!.clientWidth +
                    (e.key === "ArrowLeft" ? 24 : -24),
                );
              if (e.key === "Home") update({ panel: 0 });
            }}
            onClick={(e) => {
              if (e.detail === 0) update({ panel: 0 });
            }}
          />
        )}
        {page === 0 ? (
          <Mission
            guide={
              v.replay ? null : guided && c.id === 1 ? (
                <Guide
                  v={v}
                  stop={stopTour}
                  restart={quick}
                  analytics={() => go(6)}
                />
              ) : welcome && !v.time && c.status === "Review" ? (
                <Welcome open={quick} dismiss={dismiss} />
              ) : null
            }
            key={c.id}
            {...{ v, g, c, index, send, create, go, select }}
            setIndex={(i) => chooseUnit(c.rank[i].unit)}
          />
        ) : (
          <Pages
            switchCity={switchCity}
            wide={wide}
            expand={expand}
            key={page}
            {...{
              page,
              v,
              g,
              c,
              send,
              create,
              go,
              select,
              prefs,
              update,
              reset,
              edge,
              setEdge,
              highlight,
            }}
            locate={(node) => {
              locate({ node });
              document.querySelector("main")?.scrollTo(0, 0);
            }}
          />
        )}
      </main>
      <footer>
        <button className="primary" onClick={play}>
          {v.running ? <Pause /> : <Play />}
          {v.running
            ? "Pause"
            : v.replay
              ? "Play"
              : canPlay && v.time
                ? "Resume"
                : active
                  ? "Run scenario"
                  : "Restart"}
        </button>
        <button title="Reset scenario" onClick={() => reset(v.initial)}>
          <RotateCcw />
        </button>
        <button
          aria-label={v.replay ? "Return live" : "Replay"}
          disabled={!v.end}
          title={v.replay ? "Return to live state" : "Replay"}
          onClick={() => {
            if (v.replay) send({ type: "live" });
            else {
              send({ type: "seek", value: 0 });
              send({ type: "play" });
            }
          }}
        >
          <History />
          <span>{v.replay ? "Return live" : "Replay"}</span>
        </button>
        <div className="timeline">
          <code>{duration(v.time)}</code>
          <input
            aria-label="Timeline"
            type="range"
            disabled={!v.end}
            max={Math.max(1, v.end)}
            value={v.time}
            onChange={(e) => send({ type: "seek", value: +e.target.value })}
          />
          <code>{duration(v.end)}</code>
        </div>
        <div className="speeds">
          {[0.5, 1, 2, 5, 10].map((n) => (
            <button
              key={n}
              aria-pressed={v.speed === n}
              onClick={() => update({ speed: n })}
            >
              {n}×
            </button>
          ))}
        </div>
      </footer>
      {picker && <DemoPicker close={() => pickDemo(false)} start={startDemo} />}
      {modal !== null && (
        <Report
          initial={modal}
          g={g}
          prefs={prefs}
          update={update}
          error={error}
          busy={busy}
          close={() => {
            open(null);
            show("");
          }}
          submit={(submission) => {
            show("");
            loading(true);
            send({
              type: "report",
              submission,
            });
          }}
        />
      )}
      {error && modal === null && (
        <button role="alert" className="toast" onClick={() => show("")}>
          {error}
          <X />
        </button>
      )}
    </Shell>
  );
}
createRoot(document.getElementById("root")!).render(<Platform />);
