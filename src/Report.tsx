import { stopSpeech } from "./voice";
import { useEffect, useRef, useState } from "react";
import {
  Check,
  Headset,
  Mic,
  Send,
  Square,
  Volume2,
  X,
  RotateCcw,
  ClipboardList,
} from "lucide-react";
import { categories, type Category } from "./scenarios";
import { analyze, conversation, type Submission, type Turn } from "./intake";
import { summary } from "./language";
import { InputProvider, Language, type Preferences } from "./ProviderSettings";
import { localPage } from "./ollama";
import { browserVoice, localVoice, speak, type Capture } from "./voice";
import type { Graph } from "./graph";
import "./report.css";
type Props = Preferences & {
  g: Graph;
  initial: string;
  close: () => void;
  submit: (s: Submission) => void;
  busy: boolean;
  error: string;
};
export function Report({
  g,
  prefs: p,
  update,
  initial,
  close,
  submit,
  busy,
  error,
}: Props) {
  const recognized = useRef<string | undefined>(undefined);
  const modal = useRef<HTMLDialogElement>(null),
    log = useRef<HTMLDivElement>(null),
    request = useRef<AbortController | null>(null),
    capture = useRef<Capture | null>(null),
    lock = useRef(false);
  const [text, set] = useState(initial),
    [turns, store] = useState<Turn[]>([]),
    [warning, warn] = useState(""),
    [running, wait] = useState(false),
    [mic, stage] = useState(""),
    [speech, time] = useState<number | null>(null),
    [id, newId] = useState(() => crypto.randomUUID());
  const [type, event] = useState(""),
    [place, select] = useState(""),
    [count, number] = useState(""),
    [unknown, skip] = useState(false),
    [service, choose] = useState(""),
    [note, edit] = useState<string | null>(null);
  const [offline, manual] = useState(false);
  const current = conversation(turns, p.language, g.city),
    ta = current.tamil,
    last = turns.at(-1);
  const enabled = localPage() && p.enabled && !offline;
  const pending = running || busy || !!mic;
  const confirmed =
    !!last &&
    !!type &&
    !!place &&
    !!service &&
    (!count ? unknown : /^[1-9]\d{0,2}$/.test(count)) &&
    !text.trim() &&
    !pending;
  const normalized =
    note ?? summary(type, place, count ? Number(count) : null, ta);
  function stop() {
    request.current?.abort();
    request.current = null;
    capture.current?.cancel();
    capture.current = null;
    stopSpeech();
  }
  useEffect(() => {
    modal.current?.showModal();
    return stop;
  }, []);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [turns]);
  useEffect(() => {
    if (!busy) lock.current = false;
  }, [busy, error]);
  function populate(list: Turn[]) {
    const { facts: f } = conversation(list, p.language);
    event(f.type ?? "");
    select(f.location ?? "");
    number(f.people?.toString() ?? "");
    skip(false);
    choose(f.service === "Other" ? "" : (f.service ?? "Unspecified"));
    edit(null);
  }
  function reset() {
    stop();
    wait(false);
    stage("");
    time(null);
    recognized.current = undefined;
    store([]);
    set("");
    populate([]);
    warn("");
    newId(crypto.randomUUID());
    manual(false);
  }
  async function run(retry = false) {
    if (request.current || busy || mic) return;
    const prior = retry ? turns.slice(0, -1) : turns;
    const value = retry ? last!.raw : text;
    if (prior.length >= 10) {
      warn("Ten turns reached. Clear this session to start again.");
      return;
    }
    const ctrl = (request.current = new AbortController());
    wait(true);
    warn("");
    try {
      const result = await analyze(
        value,
        g,
        { ...p, enabled },
        ctrl.signal,
        retry ? last!.meta.speech : speech,
      );
      if (ctrl.signal.aborted) return;
      result.originalSpeech = retry ? last!.originalSpeech : recognized.current;
      recognized.current = undefined;
      const list = [...prior, result];
      store(list);
      populate(list);
      set("");
      time(null);
    } catch (e) {
      if (!ctrl.signal.aborted)
        warn((ta ? "விவரங்களைச் சரிபார்க்கவும். " : "") + (e as Error).message);
    } finally {
      if (request.current === ctrl) {
        request.current = null;
        wait(false);
      }
    }
  }
  function record() {
    if (capture.current || pending) return;
    stopSpeech();
    warn("");
    time(null);
    const fail = (s: string) => {
      warn(s);
      stage("");
      capture.current = null;
    };
    const receive = (
      value: string,
      done: boolean,
      ms: number,
      notice?: string,
    ) => {
      const combined = [text, value].filter(Boolean).join(" ");
      set(combined);
      if (done) {
        stage("");
        capture.current = null;
        recognized.current = combined.slice(0, 2000);
        time(ms);
        if (notice) warn(notice);
        if (combined.length > 500)
          warn("Shorten this transcript to 500 characters.");
      }
    };
    try {
      stage("Requesting permission");
      if (p.recognizer === "browser") {
        capture.current = browserVoice(
          p.language === "auto" ? (ta ? "ta" : "en") : p.language,
          receive,
          fail,
        );
        stage("Recording");
      } else
        capture.current = localVoice(
          p.language,
          receive,
          fail,
          () => stage("Recording"),
          () => stage("Transcribing"),
        );
    } catch (e) {
      fail((e as Error).message);
    }
  }
  function play(value: string) {
    speak(value, ta ? "ta" : "en", ta ? p.taVoice : p.enVoice, p.rate, warn);
  }
  const options = [
    ...Object.keys(g.city.sites),
    ...new Set(
      turns
        .map((t) => t.facts.location)
        .filter((s): s is string => !!s && s.startsWith("junction ")),
    ),
  ];
  const props = { prefs: p, update };
  return (
    <dialog
      className="call"
      ref={modal}
      aria-labelledby="call-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="callHead">
        <span className="headset">
          <Headset />
        </span>
        <div>
          <small>{g.city.name.toUpperCase()} · SIMULATION ONLY</small>
          <h2 id="call-title">Emergency Call Console</h2>
        </div>
        <button aria-label="Close console" disabled={busy} onClick={close}>
          <X />
        </button>
      </div>
      <div className="callGrid">
        <div className="conversation">
          <div className="sourceLine">
            <span className={enabled ? "mint" : ""}>
              {enabled ? "Local Ollama · " + p.model : "Offline rules"}
            </span>
            {localPage() && p.enabled && (
              <button disabled={pending} onClick={() => manual(!offline)}>
                {offline ? "Use Ollama" : "Use offline"}
              </button>
            )}
          </div>
          <fieldset disabled={pending} className="pair">
            <Language {...props} />
            <InputProvider {...props} />
          </fieldset>
          <div
            className="turns"
            tabIndex={0}
            ref={log}
            role="log"
            aria-label="Conversation"
          >
            {!turns.length && (
              <div>
                <b>INTAKE</b>
                <p>
                  {ta
                    ? "என்ன நடந்தது? இடத்தையும் பாதிக்கப்பட்டவர்களின் எண்ணிக்கையையும் குறிப்பிடவும்."
                    : "What happened? Include the nearest intersection and affected count if known."}
                </p>
              </div>
            )}
            {turns.map((t, i) => (
              <div key={i}>
                <b>CALLER · {t.language}</b>
                <p dir="auto">{t.raw}</p>
                {t.originalSpeech && t.originalSpeech !== t.raw && (
                  <details>
                    <summary>Original transcription</summary>
                    {t.originalSpeech}
                  </details>
                )}
                <b>INTAKE · {t.meta.mode}</b>
                <p lang={ta ? "ta" : "en"}>
                  {
                    conversation(turns.slice(0, i + 1), p.language, g.city)
                      .reply
                  }
                </p>
              </div>
            ))}
          </div>
          <label>
            {turns.length ? "Clarification or correction" : "Caller report"}
            <textarea
              rows={3}
              value={text}
              maxLength={500}
              readOnly={pending}
              placeholder={
                ta ? "இங்கு தகவலை உள்ளிடவும்…" : "Describe a synthetic incident…"
              }
              onChange={(e) => {
                set(e.target.value);
                warn("");
              }}
            />
          </label>
          <div className="callTools">
            {p.recognizer !== "off" &&
              (!mic ? (
                <button disabled={pending} onClick={record}>
                  <Mic />
                  Record
                </button>
              ) : (
                <button
                  disabled={mic !== "Recording"}
                  onClick={() => {
                    stage("Transcribing");
                    capture.current?.stop();
                  }}
                >
                  <Square />
                  Stop
                </button>
              ))}
            <small>{mic || text.length + " / 500"}</small>
            {running || mic ? (
              <button
                onClick={() => {
                  stop();
                  stage("");
                  wait(false);
                  warn("Cancelled. Edit or retry.");
                }}
              >
                Cancel request
              </button>
            ) : (
              <>
                {last && !text && (
                  <button onClick={() => run(true)} disabled={busy}>
                    Retry
                  </button>
                )}
                <button
                  className="primary"
                  disabled={!text.trim() || pending || text.length > 500}
                  onClick={() => run()}
                >
                  <Send />
                  Analyze report
                </button>
              </>
            )}
          </div>
          {p.recognizer === "local" && (
            <small>
              Local Whisper · 45 s limit. Tamil voice accuracy was poor in
              testing. Check every word or type in Tamil.
            </small>
          )}
          {p.recognizer === "browser" && (
            <small>
              Browser audio may go online. Auto starts in{" "}
              {ta ? "Tamil" : "English"}. Choose Tamil for your first Tamil
              recording.
            </small>
          )}
          <p role="status" className="mint">
            {running
              ? "Analyzing…"
              : speech !== null
                ? "Speech · " + speech.toFixed(0) + " ms"
                : ""}
          </p>
          {(warning || error) && (
            <p role="alert" className="amber">
              {warning || error}
            </p>
          )}
        </div>
        <div className="review">
          <h3>
            <ClipboardList />
            Incident review
          </h3>
          <p
            className={
              last?.meta.mode === "Offline fallback" ? "amber" : "validation"
            }
            role="status"
          >
            {last
              ? [
                  last.meta.mode,
                  last.meta.model,
                  last.meta.status,
                  last.meta.ms.toFixed(1) + " ms",
                  last.meta.inference !== null
                    ? "Inference " + last.meta.inference.toFixed(1) + " ms"
                    : "",
                  last.meta.speech !== null
                    ? "Speech " + last.meta.speech.toFixed(0) + " ms"
                    : "",
                ]
                  .filter(Boolean)
                  .join(" · ")
              : "Awaiting caller details"}
          </p>
          {last && (
            <p className="amber">
              {current.facts.location &&
                "Suggested match · " + current.facts.location + ". "}
              {current.hint && "Location needs review · " + current.hint + ". "}
              {current.conflicts.length > 0 &&
                "Check conflicting " + current.conflicts.join(", ") + ". "}
              {current.missing.length
                ? current.missing.includes("location")
                  ? "Choose a listed " +
                    g.city.name +
                    " location or clarify the report."
                  : "Review missing fields or send a clarification."
                : ""}
            </p>
          )}
          <fieldset disabled={!last || pending}>
            <label>
              Incident type
              <select
                value={type}
                onChange={(e) => {
                  event(e.target.value);
                  edit(null);
                }}
              >
                <option value="">Select incident</option>
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Confirmed location
              <select
                value={place}
                onChange={(e) => {
                  select(e.target.value);
                  edit(null);
                }}
              >
                <option value="">Choose a map location</option>
                {options.map((n) => (
                  <option key={n} value={n}>
                    {n.startsWith("junction ")
                      ? g.label(+n.slice(9)) + " · " + n
                      : n}
                  </option>
                ))}
              </select>
            </label>
            <div className="pair">
              <label>
                Affected people
                <input
                  inputMode="numeric"
                  maxLength={3}
                  placeholder="1–999"
                  value={count}
                  disabled={unknown}
                  onChange={(e) => {
                    number(e.target.value);
                    edit(null);
                  }}
                />
              </label>
              <label>
                Service
                <select
                  value={service}
                  onChange={(e) => choose(e.target.value)}
                >
                  <option value="">Confirm service</option>
                  <option>Unspecified</option>
                  <option>Ambulance</option>
                </select>
              </label>
            </div>
            <label className="unknown">
              <input
                type="checkbox"
                checked={unknown}
                onChange={(e) => {
                  skip(e.target.checked);
                  number("");
                  edit(null);
                }}
              />
              Count unknown
            </label>
            <label>
              Normalized summary
              <textarea
                rows={2}
                maxLength={300}
                value={last ? normalized : ""}
                placeholder="Review before creating an incident"
                onChange={(e) => edit(e.target.value)}
              />
            </label>
          </fieldset>
          <label className="unknown">
            <input
              type="checkbox"
              checked={p.speak}
              onChange={(e) => {
                stopSpeech();
                update({ speak: e.target.checked });
                warn("");
              }}
            />
            Local speech output
          </label>
          {p.speak && (
            <div className="callTools">
              <button
                disabled={!last || pending}
                onClick={() => play(current.reply)}
              >
                <Volume2 />
                Question
              </button>
              <button
                disabled={!last || pending}
                onClick={() => play(normalized)}
              >
                Summary
              </button>
              <button onClick={() => stopSpeech()}>Stop speech</button>
            </div>
          )}
        </div>
      </div>
      <div className="callFoot">
        <p>
          Synthetic reports only. No real services are contacted. Dispatch
          requires separate approval.
        </p>
        <div className="callTools">
          <button disabled={busy} onClick={reset}>
            <RotateCcw />
            Clear session
          </button>
          <button disabled={busy} onClick={close}>
            Cancel
          </button>
          <button
            className="primary"
            disabled={!confirmed}
            onClick={() => {
              if (lock.current || !confirmed) return;
              lock.current = true;
              submit({
                confirmed: true,
                id,
                type: type as Category,
                location: place,
                people: count ? Number(count) : null,
                service: service as Submission["service"],
                summary: normalized,
                transcript: turns.map((t) => t.raw),
                events: turns.map((t) => t.meta),
                originals: turns.map((t) => t.originalSpeech ?? null),
              });
            }}
          >
            <Check />
            Confirm incident
          </button>
        </div>
      </div>
    </dialog>
  );
}
