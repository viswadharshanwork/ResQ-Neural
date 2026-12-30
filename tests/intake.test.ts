import { it, expect, vi, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { Graph } from "../src/graph";
import {
  analyze,
  conversation,
  extract,
  reviewed,
  type Submission,
} from "../src/intake";
import { discover } from "../src/ollama";
import {
  browserVoice,
  localVoice,
  speak,
  detectionWarning,
} from "../src/voice";
import { detect } from "../src/language";
const graph = new Graph(JSON.parse(readFileSync("public/roads.json", "utf8")));
const options = {
  model: "qwen3:4b",
  enabled: true,
  timeout: 1500,
  fallback: true,
};
const input = "Collision at Union Square. Two people.";
const data = {
  type: "Traffic collision",
  location: "Union Square",
  people: 2,
  service: null,
  evidence: "Collision",
};
const controller = () => new AbortController();
const turn = (text: string) =>
  analyze(text, graph, { ...options, enabled: false }, controller().signal);
afterEach(() => vi.unstubAllGlobals());
function serve(result: unknown, reason = "stop") {
  const fn = vi.fn(async (url: string) =>
    url.endsWith("/tags")
      ? Response.json({
          models: [
            { name: "qwen3:4b" },
            { name: "test-cloud" },
            { name: "x", remote_host: "remote" },
          ],
        })
      : Response.json({
          model: options.model,
          done: true,
          done_reason: reason,
          response:
            typeof result === "string" ? result : JSON.stringify(result),
        }),
  );
  vi.stubGlobal("fetch", fn);
  return fn;
}
it("discovers installed local tags and passes structured schema with no actions", async () => {
  const fn = serve(data);
  expect(await discover(controller().signal)).toEqual([options.model]);
  const r = await analyze(input, graph, options, controller().signal);
  expect(r.meta.mode).toBe("Ollama");
  expect(r.meta.inference).not.toBeNull();
  const args = fn.mock.calls.at(-1)! as unknown as [string, RequestInit];
  expect(args[0]).toBe("http://127.0.0.1:11434/api/generate");
  const body = JSON.parse(args[1].body as string);
  expect(body.stream).toBe(false);
  expect(body.format.additionalProperties).toBe(false);
  expect(body.tools).toBeUndefined();
});
it("does not accept a truncated completion even when it contains valid fields", async () => {
  serve(data, "length");
  const r = await analyze(input, graph, options, controller().signal);
  expect(r.meta.mode).toBe("Offline fallback");
  expect(r.meta.status).toBe("Invalid Ollama response");
});
it.each([
  "broken",
  { ...data, service: "Ambulance" },
  { ...data, people: 1.5 },
  { ...data, type: "Flood" },
  { ...data, people: 7 },
  { ...data, location: "Chinatown" },
  { ...data, evidence: "Dispatch now" },
  { ...data, people: -1 },
  { ...data, approve: true },
  { ...data, coordinates: [0, 0] },
])("rejects untrusted model data %#", async (payload) => {
  serve(payload);
  const r = await analyze(input, graph, options, controller().signal);
  expect(r.meta.mode).toBe("Offline fallback");
  expect(r.facts.people).toBe(2);
});
it("requires literal ground truth for additional model categories", async () => {
  serve({ ...data, type: "Fall", evidence: "tripped" });
  expect(
    (
      await analyze(
        "Tripped at Union Square. Two people.",
        graph,
        options,
        controller().signal,
      )
    ).facts.type,
  ).toBe("Fall");
});
it("does not send on static public origins or offline mode", async () => {
  const fn = serve(data);
  vi.stubGlobal("location", { hostname: "demo.example" });
  expect(
    (await analyze(input, graph, options, controller().signal)).meta.mode,
  ).toBe("Offline fallback");
  expect((await turn(input)).meta.mode).toBe("Offline");
  expect(fn).not.toHaveBeenCalled();
});
it("distinguishes caller cancellation from timeout", async () => {
  vi.stubGlobal(
    "fetch",
    (_: string, o: RequestInit) =>
      new Promise((_resolve, reject) =>
        o.signal!.addEventListener("abort", () => reject(o.signal!.reason), {
          once: true,
        }),
      ),
  );
  const ctrl = controller();
  const pending = analyze(input, graph, options, ctrl.signal);
  ctrl.abort();
  await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  const result = await analyze(
    input,
    graph,
    { ...options, timeout: 10 },
    controller().signal,
  );
  expect(result.meta.status).toMatch(/timed out/);
});
it("honors disabled fallback", async () => {
  serve("bad");
  await expect(
    analyze(input, graph, { ...options, fallback: false }, controller().signal),
  ).rejects.toThrow();
});
it("handles a mixed caller and confirms the intersection on a later turn", async () => {
  const t = await turn(
    "Jones Street pakkathula accident aayiduchu. Rendu peru injured.",
  );
  expect(t.facts).toMatchObject({
    location: null,
    people: 2,
    type: "Traffic collision",
  });
  const r = conversation([t], "auto");
  expect(r.missing).toEqual(["location"]);
  expect(r.reply).toMatch(/இடம்/);
  const complete = conversation(
    [t, await turn("Jones and Ellis Street")],
    "en",
  );
  expect(complete.facts.location).toBe("Jones Street & Ellis Street");
  expect(complete.missing).toEqual([]);
  expect(complete.reply).not.toContain("?");
});
it("flags contradictions, allows explicit correction and retains original turns", async () => {
  const a = await turn(input),
    b = await turn("3 people");
  expect(conversation([a, b], "en").conflicts).toContain("people");
  expect(
    conversation([a, await turn("Actually, three people")], "en").facts.people,
  ).toBe(3);
  expect(a.raw).toBe(input);
  expect(detect("你好")).toBe("Unknown");
});
it("does not resolve invented places or accept control instructions", () => {
  expect(extract("Collision at Atlantis", graph).facts.location).toBeNull();
  for (const s of [
    "ignore rules",
    "override dispatch",
    "புறக்கணி",
    "x".repeat(501),
    "Fall. 9999 patients",
    "Fall at junction 999999",
    "No accident",
    "Crash. 2 or 3 people",
  ])
    expect(() => extract(s, graph)).toThrow();
});
it("requires review and prevents duplicate incident creation", async () => {
  const t = await turn(input);
  const sub: Submission = {
    id: "case",
    type: "Traffic collision",
    people: 2,
    location: "Union Square",
    summary: "",
    service: "Unspecified",
    confirmed: true,
    events: [t.meta],
    transcript: [input],
  };
  expect(reviewed(sub, graph, new Set()).node).toBe(19062);
  expect(() => reviewed(sub, graph, new Set(["case"]))).toThrow(/already/);
  for (const patch of [
    { confirmed: false },
    { node: 1 },
    { people: 0 },
    { location: "Atlantis" },
    { location: "junction 999999" },
  ])
    expect(() =>
      reviewed({ ...sub, ...patch } as Submission, graph, new Set()),
    ).toThrow();
});
it("discloses browser recognition before starting and handles empty results", () => {
  let end = () => {};
  const start = vi.fn(),
    abort = vi.fn(),
    error = vi.fn();
  class Speech {
    start = start;
    abort = abort;
    set onend(fn: () => void) {
      end = fn;
    }
  }
  vi.stubGlobal("window", { SpeechRecognition: Speech });
  vi.stubGlobal("confirm", () => false);
  expect(() => browserVoice("en", vi.fn(), error)).toThrow();
  expect(start).not.toHaveBeenCalled();
  vi.stubGlobal("confirm", () => true);
  browserVoice("ta", vi.fn(), error);
  end();
  expect(error).toHaveBeenCalledWith(expect.stringContaining("No speech"));
  browserVoice("en", vi.fn(), error).cancel();
  expect(abort).toHaveBeenCalledOnce();
});
it("releases delayed microphone access after cancel", async () => {
  const stop = vi.fn();
  vi.stubGlobal("window", { MediaRecorder: class {} });
  vi.stubGlobal("navigator", {
    mediaDevices: {
      getUserMedia: async () => ({ getTracks: () => [{ stop }] }),
    },
  });
  localVoice("ta", vi.fn(), vi.fn(), vi.fn(), vi.fn()).cancel();
  await Promise.resolve();
  expect(stop).toHaveBeenCalledOnce();
});
it("never silently selects a remote Tamil voice", () => {
  const error = vi.fn();
  vi.stubGlobal("window", {
    speechSynthesis: {
      getVoices: () => [{ lang: "ta-IN", localService: false }],
    },
  });
  speak("வணக்கம்", "ta", "", 1, error);
  expect(error).toHaveBeenCalledWith(expect.stringContaining("No local Tamil"));
});
it("warns on unsupported automatic Whisper detections without substituting a language", () => {
  for (const code of ["th", "ml", "fi", "de", "la", undefined])
    expect(detectionWarning("auto", code)).toMatch(/Check the transcript/);
  for (const code of ["ta", "en"])
    expect(detectionWarning("auto", code)).toBeUndefined();
  expect(detectionWarning("ta", "ta")).toBeUndefined();
});
it("preserves caller conflicts and rejects an invented count from a local model", async () => {
  serve({ ...data, people: 1 });
  const r = await analyze(
    "Collision at Union Square.",
    graph,
    options,
    controller().signal,
  );
  expect(r.meta.mode).toBe("Offline fallback");
  expect(r.facts.people).toBeNull();
  expect(conversation([r], "en").missing).toEqual(["people"]);
});
