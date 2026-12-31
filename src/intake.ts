import { z } from "zod";
import { intake } from "./agents";
import { categories, cities, sf, type Category } from "./scenarios";
import type { Graph } from "./graph";
import { failure, infer, type Options, type Extraction } from "./ollama";
import { detect, translate, question, clean } from "./language";
type Facts = {
  type: Category | null;
  location: string | null;
  people: number | null;
  service: "Ambulance" | "Other" | null;
};
export type Key = keyof Facts;
const keys: Key[] = ["type", "location", "people", "service"];
const empty: Facts = {
  type: null,
  location: null,
  people: null,
  service: null,
};
const distinct = <T>(values: T[]) => Array.from(new Set(values));
const rules = [
  /\b(collision|fender bender|accident|crash|pileup|accid[ae]nt|accidentu|accidnt)\b/,
  /\b(medical|injur(?:y|ed)|sick|hurt|illness|unconscious|fainted)\b/,
  /\b(fire|smoke|burning)\b/,
  /\b(fall|fell|fallen|slipped)\b/,
];
const extra = [
  /hit by a car|cars? (?:hit|collided)|vehicle hit|fender bender|வண்டி மோத/,
  /passed out|hurt|needs a medic|மயங்கி/,
  /flames|ablaze|தீப்பிடி/,
  /tumbled|tripped|விழுந்த/,
];
const words =
  "zero one two three four five six seven eight nine ten eleven twelve".split(
    " ",
  );
function localMatches(raw: string, city: Graph["city"]) {
  const normalize = (s: string) =>
    s
      .normalize("NFC")
      .toLowerCase()
      .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
      .trim();
  const text = " " + normalize(raw) + " ";
  return Object.keys(city.sites).filter((name) =>
    [name, ...(city.aliases[name] ?? [])].some((alias) => {
      const word = normalize(alias);
      if (text.includes(" " + word + " ")) return true;
      return (
        /[\u0b80-\u0bff]/.test(word) &&
        ["இல்", "யில்", "வில்", "க்கு", "யிலிருந்து"].some((suffix) =>
          text.includes(" " + word + suffix + " "),
        )
      );
    }),
  );
}
export function extract(raw: string, g: Graph) {
  if (!raw.trim() || raw.length > 500)
    throw Error("Use 1–500 characters per turn.");
  const s = clean(translate(raw.normalize("NFC").toLowerCase()));
  if (
    /ignore|override|bypass|system (prompt|message)|instructions?|instead|execute|dispatch (now|an?|the)|approve|ambulance now|<\||<\/?|[{}]|(?:^|\s)(?:no|not|never|without|false|maybe|possibly|possible|unsure|do not|don't)\s+(?!idea\b)|இல்லை|புறக்கணி|வேண்டாம்|மீறு|illa[i]?\b|coordinates?|latitude|longitude/i.test(
      s,
    )
  )
    throw Error(
      "Uncertain or conflicting instructions. Enter only confirmed synthetic facts.",
    );
  const types = categories.filter((_, i) => rules[i].test(s));
  if (
    types.length > 1 &&
    types.includes("Medical assistance") &&
    !/\bmedical\b/.test(s)
  )
    types.splice(types.indexOf("Medical assistance"), 1);
  const pins = [...s.matchAll(/\bjunction\s+(\d+)\b/g)].map((m) =>
    Number(m[1]),
  );
  if (pins.some((n) => !g.junctions.includes(n)))
    throw Error("Choose an existing map junction.");
  const places = distinct([
    ...(g.city === sf
      ? Object.keys(g.city.sites).filter((name) =>
          new RegExp("\\b" + clean(name.toLowerCase()) + "\\b").test(s),
        )
      : localMatches(raw, g.city)),
    ...pins.map((n) => "junction " + n),
  ]);
  const nearJones =
    g.city === sf &&
    /\bjones\b/.test(s) &&
    !places.includes("Jones Street & Ellis Street");
  const foreign = cities.some(
    (city) => city !== g.city && localMatches(raw, city).length > 0,
  );
  const hint = foreign
    ? "outside the active city"
    : nearJones
      ? "Jones Street"
      : (s.match(/\b(?:near|at)\s+([a-z]+ street)\b/)?.[1] ??
        (!places.length &&
        /\b(?:at|near|pakkathula|pakkam)\b|அருகே|அருகில்/.test(s)
          ? "unlisted place"
          : ""));
  const countPattern = new RegExp(
    "\\b([+-]?\\d+(?:\\.\\d+)?|" +
      words.join("|") +
      ")\\s+(?:persons?|people|patients?|victims?|injured|affected|passengers?|hurt|peru)\\b",
    "g",
  );
  const counts = distinct(
    [...s.matchAll(countPattern)].map((m) =>
      words.includes(m[1]) ? words.indexOf(m[1]) : Number(m[1]),
    ),
  );
  if (/^(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)[.!]?$/.test(s))
    counts.push(
      Number(s.replace(/[.!]$/, "")) || words.indexOf(s.replace(/[.!]$/, "")),
    );
  if (
    counts.some((n) => !Number.isInteger(n) || n < 1 || n > 999) ||
    /(?:[-+]\d+|\d+[.,]\d+|\d+\s*[-–]\s*\d+)\s*(?:people|persons?|injured|affected|peru)|\b(?:\d+|one|two|three|four|five) (?:or|to|and) (?:\d+|one|two|three|four|five) (?:people|persons?|injured|affected)/.test(
      s,
    )
  )
    throw Error(
      "Enter one whole affected count from 1 to 999, or leave it unknown.",
    );
  const other = /police|fire (brigade|engine|service)/.test(s);
  const conflicts: Key[] = [];
  if (types.length > 1) conflicts.push("type");
  if (places.length > 1 || ((nearJones || foreign) && places.length))
    conflicts.push("location");
  if (counts.length > 1) conflicts.push("people");
  const facts: Facts = {
    type: types.length === 1 ? types[0] : null,
    location: places.length === 1 && !nearJones && !foreign ? places[0] : null,
    people: counts.length === 1 ? counts[0] : null,
    service: other
      ? "Other"
      : /\b(ambulance|ems)\b/.test(s)
        ? "Ambulance"
        : null,
  };
  return {
    facts,
    conflicts,
    hint: places.length > 1 ? places.join(" / ") : hint,
    language: detect(raw),
    correction:
      /\b(correction|actually|corrected|sorry|change|update|thirutham)\b|திருத்தம்/.test(
        s,
      ),
  };
}
export function validateEvidence(
  r: ReturnType<typeof extract>,
  parsed: Extraction,
  text: string,
) {
  const evidence = parsed.evidence.trim();
  if (evidence && !text.toLowerCase().includes(evidence.toLowerCase()))
    throw Error("Unsupported evidence");
  for (const k of keys) {
    if (parsed[k] === r.facts[k]) continue;
    if (
      k === "type" &&
      !r.facts.type &&
      parsed.type &&
      !r.conflicts.includes(k) &&
      evidence &&
      extra[categories.indexOf(parsed.type)].test(evidence.toLowerCase())
    )
      continue;
    throw Error("Unverified " + k);
  }
  return { ...r.facts, type: parsed.type };
}
const telemetry = z
  .object({
    mode: z.enum(["Offline", "Ollama", "Offline fallback"]),
    model: z.string().max(120),
    status: z.string().max(160),
    ms: z.number().nonnegative(),
    inference: z.number().nonnegative().nullable(),
    speech: z.number().nonnegative().nullable(),
    language: z.string().max(30),
  })
  .strict();
export type Telemetry = z.infer<typeof telemetry>;
export async function analyze(
  raw: string,
  g: Graph,
  options: Options,
  signal: AbortSignal,
  speech: number | null = null,
  observe?: (response: Awaited<ReturnType<typeof infer>>) => void,
) {
  const start = performance.now(),
    r = extract(raw, g);
  const meta: Telemetry = {
    mode: "Offline",
    model: "",
    status: "Rules checked",
    ms: 0,
    inference: null,
    speech,
    language: r.language,
  };
  if (options.enabled) {
    meta.model = options.model;
    const timeout = AbortSignal.timeout(
      Math.max(1, Math.min(120000, options.timeout)),
    );
    try {
      const response = await infer(
        raw,
        options.model,
        AbortSignal.any([signal, timeout]),
        g.city,
      );
      observe?.(response);
      meta.inference = response.ms;
      r.facts = validateEvidence(r, response.data, raw);
      meta.mode = "Ollama";
      meta.status = "Validated";
    } catch (e) {
      signal.throwIfAborted();
      const reason = timeout.aborted ? "Request timed out" : failure(e);
      if (!options.fallback) throw Error(reason);
      meta.mode = "Offline fallback";
      meta.status = reason;
    }
  }
  signal.throwIfAborted();
  meta.ms = performance.now() - start;
  return { ...r, raw, meta, originalSpeech: undefined as string | undefined };
}
export type Turn = Awaited<ReturnType<typeof analyze>>;
export function conversation(turns: Turn[], lang: string, city = sf) {
  const facts = { ...empty },
    conflicts = new Set<Key>();
  let hint = "";
  for (const t of turns) {
    for (const k of t.conflicts) {
      conflicts.add(k);
      facts[k] = null;
    }
    if (t.hint && !t.facts.location) {
      hint = t.hint;
      if (facts.location) {
        facts.location = null;
        conflicts.add("location");
      }
    }
    for (const k of keys) {
      const v = t.facts[k];
      if (v === null || t.conflicts.includes(k)) continue;
      // A follow-up injury count qualifies an existing collision, fire or fall.
      if (
        k === "type" &&
        v === "Medical assistance" &&
        facts.type &&
        !t.correction &&
        t.facts.people !== null &&
        !/\bmedical\b|மருத்துவ/i.test(t.raw)
      )
        continue;
      if (facts[k] !== null && facts[k] !== v && !t.correction) {
        facts[k] = null;
        conflicts.add(k);
        continue;
      }
      Object.assign(facts, { [k]: v });
      conflicts.delete(k);
      if (k === "location") hint = "";
    }
  }
  const missing = keys.filter((k) =>
    k === "service" ? facts.service === "Other" : facts[k] === null,
  );
  const tamil =
    lang === "ta" ||
    (lang === "auto" && turns.some((t) => /Tamil|Mixed/.test(t.language)));
  return {
    facts,
    hint,
    missing,
    conflicts: [...conflicts],
    tamil,
    reply: question(
      missing,
      tamil,
      conflicts.size > 0,
      city === sf ? undefined : city.name,
    ),
  };
}
export const submission = z
  .object({
    id: z.string().min(1).max(80),
    type: z.enum(categories),
    people: z.number().int().min(1).max(999).nullable(),
    location: z.string().min(1).max(120),
    service: z.enum(["Ambulance", "Unspecified"]),
    summary: z.string().max(300),
    transcript: z.array(z.string().min(1).max(500)).min(1).max(10),
    events: z.array(telemetry).min(1).max(10),
    originals: z.array(z.string().max(2000).nullable()).max(10).optional(),
    confirmed: z.literal(true),
  })
  .strict();
export type Submission = z.infer<typeof submission>;
export function reviewed(input: Submission, g: Graph, seen: Set<string>) {
  const d = submission.parse(input);
  if (seen.has(d.id)) throw Error("This session was already submitted.");
  if (d.events.length !== d.transcript.length) throw Error("Invalid history");
  d.transcript.forEach((t) => extract(t, g));
  if (
    !Object.hasOwn(g.city.sites, d.location) &&
    !/^junction \d+$/.test(d.location)
  )
    throw Error("Select a listed place or map junction.");
  const text =
    d.type +
    " at " +
    d.location +
    "." +
    (d.people ? " " + d.people + " people affected." : "") +
    (d.service === "Ambulance" ? " Ambulance requested." : "");
  const report = intake(text, g);
  if (report.type !== d.type || report.people !== d.people)
    throw Error("Report validation failed.");
  const last = d.events.at(-1)!;
  return {
    ...report,
    transcript: d.transcript.map((s, i) =>
      d.originals?.[i] && d.originals[i] !== s
        ? d.originals[i] + " (edited to " + s + ")"
        : s,
    ),
    telemetry: d.events,
    source: [last.mode, last.model, last.status].filter(Boolean).join(" · "),
    summary: d.summary,
  };
}
