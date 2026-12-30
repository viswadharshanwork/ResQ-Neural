import { localPage } from "./ollama";
type Recognition = {
  lang: string;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onerror: (e: { error: string }) => void;
  onend: () => void;
  onresult: (e: { results: SpeechRecognitionResultList }) => void;
};
export type Capture = { stop: () => void; cancel: () => void };
type Listener = (
  value: string,
  done: boolean,
  ms: number,
  notice?: string,
) => void;
export function detectionWarning(selected: string, detected: unknown) {
  if (selected === "auto" && detected !== "en" && detected !== "ta")
    return "Whisper did not detect English or Tamil. Check the transcript, select a language and retry, or type your report.";
}
export const noSpeech = "No speech detected. Retry or type your report.";
export function browserVoice(
  lang: string,
  receive: Listener,
  error: (s: string) => void,
): Capture {
  const w = window as unknown as {
    SpeechRecognition?: new () => Recognition;
    webkitSpeechRecognition?: new () => Recognition;
  };
  const Constructor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  if (!Constructor)
    throw Error("Browser recognition unavailable. Type your report.");
  if (
    !confirm(
      "Browser speech may send audio to an external service. Use synthetic samples only. Start recording?",
    )
  )
    throw Error("Recording cancelled.");
  const r = new Constructor(),
    start = performance.now();
  let value = "",
    ended = false;
  r.lang = lang === "ta" ? "ta-IN" : "en-IN";
  r.interimResults = true;
  r.onresult = (e) => {
    if (ended) return;
    value = Array.from(e.results, (a) => a[0].transcript)
      .join(" ")
      .trim();
    receive(value, false, 0);
  };
  r.onerror = (e) => {
    if (ended) return;
    ended = true;
    error(
      e.error === "not-allowed"
        ? "Microphone permission denied. Type the report."
        : e.error === "no-speech"
          ? noSpeech
          : "Speech unavailable. Type the report.",
    );
  };
  r.onend = () => {
    if (ended) return;
    ended = true;
    if (value) receive(value, true, performance.now() - start);
    else error(noSpeech);
  };
  r.start();
  return {
    stop: () => r.stop(),
    cancel: () => {
      ended = true;
      r.abort();
    },
  };
}
export function localVoice(
  lang: string,
  receive: Listener,
  error: (s: string) => void,
  ready: () => void,
  processing: () => void,
): Capture {
  if (
    !localPage() ||
    !navigator.mediaDevices?.getUserMedia ||
    !window.MediaRecorder
  )
    throw Error(
      "Local capture unavailable. Use localhost and a supported browser.",
    );
  let recorder: MediaRecorder | undefined, stream: MediaStream | undefined;
  const controller = new AbortController(),
    parts: Blob[] = [];
  const release = () => stream?.getTracks().forEach((t) => t.stop());
  const stop = () => {
    if (recorder?.state === "recording") recorder.stop();
    release();
  };
  let timer: ReturnType<typeof setTimeout>;
  const cancel = () => {
    clearTimeout(timer);
    controller.abort();
    stop();
    parts.length = 0;
  };
  navigator.mediaDevices
    .getUserMedia({ audio: true })
    .then((s) => {
      stream = s;
      if (controller.signal.aborted) {
        release();
        return;
      }
      recorder = new MediaRecorder(s);
      recorder.ondataavailable = (e) => {
        if (!controller.signal.aborted) parts.push(e.data);
      };
      recorder.onerror = () => {
        cancel();
        error("Recording failed. Type or retry.");
      };
      recorder.onstop = async () => {
        release();
        clearTimeout(timer);
        if (controller.signal.aborted) return;
        const blob = new Blob(parts);
        parts.length = 0;
        if (!blob.size) {
          error(noSpeech);
          return;
        }
        processing();
        try {
          const response = await fetch("http://127.0.0.1:8765/transcribe", {
            method: "POST",
            redirect: "error",
            credentials: "omit",
            headers: {
              "Content-Type": "application/octet-stream",
              "X-ResQ-Language": lang,
            },
            body: blob,
            signal: AbortSignal.any([
              controller.signal,
              AbortSignal.timeout(30000),
            ]),
          });
          if (!response.ok) throw Error();
          const data = await response.json();
          if (controller.signal.aborted) return;
          if (typeof data.text !== "string" || !data.text.trim()) {
            error(noSpeech);
            return;
          }
          if (!Number.isFinite(data.ms) || data.ms < 0) throw Error();
          receive(
            data.text.trim(),
            true,
            data.ms,
            detectionWarning(lang, data.language),
          );
        } catch {
          if (!controller.signal.aborted)
            error(
              "Local Whisper unavailable or timed out. Check the voice service or type your report.",
            );
        }
      };
      clearTimeout(timer);
      recorder.start();
      timer = setTimeout(stop, 45000);
      ready();
    })
    .catch((e) => {
      if (controller.signal.aborted) return;
      cancel();
      error(
        e.name === "NotAllowedError"
          ? "Microphone permission denied. Type the report."
          : "Microphone unavailable. Type the report.",
      );
    });
  return { stop, cancel };
}
export function localVoices(lang: string) {
  return (
    window.speechSynthesis
      ?.getVoices()
      .filter((v) => v.localService && v.lang.toLowerCase().startsWith(lang)) ??
    []
  );
}
let audio: HTMLAudioElement | undefined;
let playback: AbortController | undefined;
export function stopSpeech() {
  window.speechSynthesis?.cancel?.();
  playback?.abort();
  playback = undefined;
  if (audio) {
    audio.pause();
    URL.revokeObjectURL(audio.src);
    audio = undefined;
  }
}
async function synthesize(
  text: string,
  lang: string,
  rate: number,
  error: (s: string) => void,
) {
  const ctrl = (playback = new AbortController());
  try {
    if (!localPage()) throw Error();
    const response = await fetch("http://127.0.0.1:8765/speak", {
      method: "POST",
      body: text,
      headers: {
        "Content-Type": "application/octet-stream",
        "X-ResQ-Language": lang,
      },
      signal: AbortSignal.any([ctrl.signal, AbortSignal.timeout(12000)]),
      credentials: "omit",
      redirect: "error",
    });
    if (!response.ok || response.headers.get("Content-Type") !== "audio/wav")
      throw Error();
    const blob = await response.blob();
    if (ctrl.signal.aborted) return;
    const a = (audio = new Audio(URL.createObjectURL(blob)));
    a.playbackRate = rate;
    a.onended = () => {
      if (a === audio) stopSpeech();
    };
    await a.play();
  } catch {
    if (!ctrl.signal.aborted) {
      stopSpeech();
      error(
        "Local eSpeak unavailable. Check the voice helper or read the text.",
      );
    }
  }
}
export function speak(
  text: string,
  lang: string,
  name: string,
  rate: number,
  error: (s: string) => void,
) {
  stopSpeech();
  if (name === "eSpeak NG") {
    void synthesize(text, lang, rate, error);
    return;
  }
  const voices = localVoices(lang),
    voice = voices.find((v) => v.name === name) ?? voices[0];
  if (!voice) {
    error(
      "No local " +
        (lang === "ta" ? "Tamil" : "English") +
        " voice. Text is still available.",
    );
    return;
  }
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice;
  u.lang = voice.lang;
  u.rate = rate;
  u.onerror = (e) => {
    if (e.error !== "interrupted" && e.error !== "canceled")
      error("Local speech playback failed.");
  };
  window.speechSynthesis.speak(u);
}
