import { createRoot } from "react-dom/client";
import { useEffect, useState, useRef } from "react";
import "./style.css";
import "./console.css";
import "./refine.css";
import { Shell } from "./shell";
import { Graph } from "./graph";
import type { Land } from "./cartography";
import { CityMap, type Target } from "./Map";
import { Mission } from "./Mission";
import { Pages } from "./Pages";
import { scenario, sites, type Config } from "./scenarios";
import { readPrefs, clock, duration, type Prefs } from "./common";
import { finished } from "./engine";
import type { Command, View } from "./worker";
import {
  Play,
  Pause,
  RotateCcw,
  History,
  X,
  Mic,
  AudioLines,
} from "lucide-react";

const worker = new Worker(new URL("./worker.ts", import.meta.url), {
  type: "module",
});
const send = (a: Command) => worker.postMessage(a);
type Speech = {
  start: () => void;
  stop: () => void;
  onresult: (e: { results: { transcript: string }[][] }) => void;
  onerror: () => void;
  onend: () => void;
};
function Report({
  initial,
  close,
  submit,
  error,
  busy,
  provider,
}: {
  initial: string;
  close: () => void;
  submit: (t: string) => void;
  error: string;
  busy: boolean;
  provider: boolean;
}) {
  const [text, set] = useState(initial),
    [mic, listening] = useState(false),
    [warning, warn] = useState("");
  const audio = useRef<Speech | null>(null);
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    modal.current?.showModal();
    return () => audio.current?.stop();
  }, []);
  const SpeechInput = (
    window as unknown as { webkitSpeechRecognition?: new () => Speech }
  ).webkitSpeechRecognition;
  function record() {
    if (!SpeechInput) return;
    if (mic) {
      audio.current?.stop();
      return;
    }
    if (
      !confirm(
        "Your browser may process speech online. Use synthetic details only. Start microphone?",
      )
    )
      return;
    const r = (audio.current = new SpeechInput());
    r.onresult = (e) => set(e.results[0][0].transcript);
    r.onerror = () => warn("Speech unavailable. Type the report instead.");
    r.onend = () => listening(false);
    listening(true);
    r.start();
  }
  return (
    <dialog
      ref={modal}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <h2>
        New incident
        <button title="Close" disabled={busy} onClick={close}>
          <X />
        </button>
      </h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(text);
        }}
      >
        <p>
          Simulation only. Use synthetic details. No real emergency services
          will be contacted.
        </p>
        <label>
          Caller report
          <textarea
            required
            maxLength={500}
            rows={4}
            value={text}
            placeholder="Collision at Union Square. Two people affected. Ambulance requested."
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <label>
          Insert a known location
          <select
            value=""
            onChange={(e) => set(text + " at " + e.target.value)}
          >
            <option value="" disabled>
              Choose location
            </option>
            {Object.keys(sites).map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <p>
          Include one event and location. You can also click the map to start a
          report at a junction.
        </p>
        {(warning || error) && (
          <p role="alert" className="amber">
            {error || warning}
          </p>
        )}
        <div className="row between">
          <small>{provider ? "Local Ollama + rules" : "Offline rules"}</small>
          {SpeechInput && (
            <button title="Microphone" type="button" onClick={record}>
              {mic ? <AudioLines /> : <Mic />}
            </button>
          )}
          <button disabled={busy} className="primary">
            {busy ? "Analyzing…" : "Analyze report"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
function App() {
  const [v, setView] = useState<View>(),
    [data, setData] = useState<{ g: Graph; land: Land }>();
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
      if (m.created) {
        select(m.created);
        loading(false);
        open(null);
      }
    };
    worker.onerror = () => show("Simulation worker failed. Reload to retry.");
    const load = async (name: string) => {
      const r = await fetch("/" + name + ".json");
      if (!r.ok) throw Error();
      return r.json();
    };
    Promise.all([load("roads"), load("land")])
      .then(([roads, land]) => {
        const g = new Graph(roads);
        setData({ g, land });
        send({ type: "init", roads, config: scenario(0) });
        send({ type: "speed", value: prefs.speed });
      })
      .catch(() => show("Map unavailable. Check local files and retry."));
  }, []);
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
        {error || "Loading San Francisco road network…"}
        {error && <button onClick={() => location.reload()}>Retry</button>}
      </div>
    );
  const { g, land } = data,
    c = v.calls[selected - 1] ?? v.calls[0],
    index = Math.max(
      0,
      c.rank.findIndex((r) => r.unit === (c.car ? c.unit : unit)),
    );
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
    select(1);
    locate(null);
    send({ type: "reset", config });
  };
  const resize = (value: number) =>
    update({ panel: Math.round(Math.min(760, Math.max(340, value))) });
  const active = v.calls.filter((a) => !finished(a)).length;
  const canPlay =
    v.replay ||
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
          {...{ g, land, v, c, index, prefs, update, focus, select }}
          selectedEdge={edge}
          traffic={page === 3}
          choose={(i) => (i === 7 ? create() : reset(scenario(i)))}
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
            key={c.id}
            {...{ v, g, c, index, send, create, go, select }}
            setIndex={(i) => chooseUnit(c.rank[i].unit)}
          />
        ) : (
          <Pages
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
      {modal !== null && (
        <Report
          initial={modal}
          provider={prefs.enabled}
          error={error}
          busy={busy}
          close={() => {
            open(null);
            show("");
          }}
          submit={(text) => {
            show("");
            loading(true);
            send({
              type: "report",
              text,
              provider: { enabled: prefs.enabled, model: prefs.model },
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
createRoot(document.getElementById("root")!).render(<App />);
