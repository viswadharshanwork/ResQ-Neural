import { stopSpeech } from "./voice";
import { useEffect, useState, useRef } from "react";
import { Radio, Volume2 } from "lucide-react";
import { discover, failure, localPage } from "./ollama";
import { localVoices, speak } from "./voice";
import type { Prefs } from "./common";
export type Preferences = {
  prefs: Prefs;
  update: (change: Partial<Prefs>) => void;
};
export function Language({ prefs: p, update }: Preferences) {
  return (
    <label>
      Language
      <select
        value={p.language}
        onChange={(e) =>
          update({ language: e.target.value as Prefs["language"] })
        }
      >
        <option value="auto">Auto</option>
        <option value="en">English</option>
        <option value="ta">தமிழ் · Tamil</option>
      </select>
    </label>
  );
}
export function InputProvider({ prefs: p, update }: Preferences) {
  return (
    <label>
      Speech input
      <select
        value={p.recognizer}
        onChange={(e) =>
          update({ recognizer: e.target.value as Prefs["recognizer"] })
        }
      >
        <option value="off">Typing only</option>
        <option value="local" disabled={!localPage()}>
          Local Whisper
        </option>
        <option disabled={!localPage()} value="browser">
          Browser · may be online
        </option>
      </select>
    </label>
  );
}
export function ProviderSettings(props: Preferences) {
  const { prefs: p, update } = props;
  const [voice, voiceStatus] = useState("");
  const [models, list] = useState<string[]>([]),
    [status, set] = useState(""),
    [feedback, notice] = useState(""),
    [, refresh] = useState(0);
  const active = useRef<AbortController | null>(null);
  useEffect(() => {
    const changed = () => refresh((n) => n + 1);
    window.speechSynthesis?.addEventListener("voiceschanged", changed);
    return () => {
      active.current?.abort();
      window.speechSynthesis?.removeEventListener("voiceschanged", changed);
      stopSpeech();
    };
  }, []);
  async function test() {
    active.current?.abort();
    const c = (active.current = new AbortController());
    set("Checking local service…");
    list([]);
    try {
      const names = await discover(
        AbortSignal.any([c.signal, AbortSignal.timeout(5000)]),
      );
      if (c.signal.aborted) return;
      list(names);
      set(
        names.length
          ? "Connected · " + names.length + " local model(s)"
          : "Connected · No installed local models",
      );
      if (names.length && !names.includes(p.model)) update({ model: names[0] });
    } catch (e) {
      if (!c.signal.aborted) set(failure(e));
    }
  }
  return (
    <>
      <section className="provider">
        <h4>
          {localPage()
            ? "Local AI · optional"
            : "Public simulation · offline rules"}
        </h4>
        <label>
          <input
            type="checkbox"
            checked={p.enabled && localPage()}
            disabled={!localPage()}
            onChange={(e) => {
              active.current?.abort();
              set("");
              update({ enabled: e.target.checked });
            }}
          />
          Local Ollama for new reports
        </label>
        {p.enabled && localPage() ? (
          <>
            <p>
              127.0.0.1:11434 · Synthetic calls only. Test to discover installed
              models.
            </p>
            <button onClick={test}>
              <Radio />
              Test connection
            </button>
            <p role="status">{status || "Connection untested"}</p>
            <label>
              Model
              <select
                value={p.model}
                onChange={(e) => update({ model: e.target.value })}
              >
                {[...new Set([p.model, ...models])].map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
            <label>
              Request timeout
              <select
                value={p.timeout}
                onChange={(e) => update({ timeout: +e.target.value })}
              >
                {[5000, 15000, 30000, 60000, 120000].map((t) => (
                  <option key={t} value={t}>
                    {t / 1000} s
                  </option>
                ))}
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                checked={p.fallback}
                onChange={(e) => update({ fallback: e.target.checked })}
              />
              Allow offline fallback
            </label>
          </>
        ) : (
          <p>
            Offline demo · Deterministic rules. Local AI requires a loopback
            page.
          </p>
        )}
      </section>
      <section className="provider">
        <h4>Language & voice</h4>
        {localPage() && (
          <>
            <button
              onClick={async () => {
                voiceStatus("Checking local voice…");
                try {
                  const r = await fetch("http://127.0.0.1:8765/transcribe", {
                    method: "OPTIONS",
                    signal: AbortSignal.timeout(5000),
                    redirect: "error",
                  });
                  if (
                    !r.ok ||
                    !r.headers.get("content-type")?.includes("application/json")
                  )
                    throw Error();
                  voiceStatus("Whisper endpoint reachable");
                } catch {
                  voiceStatus("Voice service unavailable · type instead");
                }
              }}
            >
              Check Whisper
            </button>
            <p role="status">{voice || "Voice service untested"}</p>
          </>
        )}
        <Language {...props} />
        <InputProvider {...props} />
        <p>
          {localPage()
            ? "Browser recognition may send audio online. Recording requires your action. Whisper Base is unreliable for Tamil. Type Tamil for review."
            : "Use typed reports here. Whisper and microphone input are available on localhost only."}
        </p>
        <label>
          <input
            type="checkbox"
            checked={p.speak}
            onChange={(e) => {
              stopSpeech();
              update({ speak: e.target.checked });
            }}
          />
          Enable local speech output
        </label>
        {p.speak && (
          <>
            {(["en", "ta"] as const).map((lang) => {
              const key = lang === "en" ? "enVoice" : "taVoice",
                voices = localVoices(lang);
              return (
                <label key={lang}>
                  {lang === "en" ? "English" : "Tamil"} voice
                  <select
                    value={p[key]}
                    disabled={!voices.length && !localPage()}
                    onChange={(e) => update({ [key]: e.target.value })}
                  >
                    <option value="">
                      {voices.length
                        ? "Local default"
                        : "Unavailable · text only"}
                    </option>
                    {localPage() && (
                      <option value="eSpeak NG">
                        eSpeak NG · local helper
                      </option>
                    )}
                    {voices.map((v) => (
                      <option key={v.voiceURI}>{v.name}</option>
                    ))}
                  </select>
                </label>
              );
            })}
            <label>
              Speech rate · {p.rate}×
              <input
                type="range"
                min=".6"
                max="1.5"
                step=".1"
                value={p.rate}
                onChange={(e) => update({ rate: +e.target.value })}
              />
            </label>
            <div className="row">
              <button
                onClick={() => {
                  notice("");
                  const ta = p.language === "ta";
                  speak(
                    ta ? "என்ன நடந்தது?" : "What happened?",
                    ta ? "ta" : "en",
                    ta ? p.taVoice : p.enVoice,
                    p.rate,
                    notice,
                  );
                }}
              >
                <Volume2 />
                Test voice
              </button>
              <button onClick={() => stopSpeech()}>Stop</button>
            </div>
            <p role="status">{feedback}</p>
          </>
        )}
      </section>
    </>
  );
}
