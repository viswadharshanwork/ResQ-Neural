# ResQ Neural intake evaluation

Qwen3 4B Q4_K_M ran locally via Ollama 0.40.26 on the test GPU. The [installation record](AI_SETUP.md) gives the exact tag digest and settings. All inputs were synthetic. No call was sent to a hosted provider.

## Live extraction protocol

The [original corpus](tests/reports.json) doubles as a development set. The [held-out set](tests/holdout.json) was written for this project and frozen in commit `25d90cc` before the first model request. It has 32 separate cases, eight per language group, with six single reports and two conversations in each. No complete held-out turn occurs in the development set or the model prompt. Both sets use the simulator's vocabulary. This is a small, related test set without independent annotation or field validation.

- **Model alone** measures exact agreement on type, location and affected count including nulls. It uses the generated JSON before evidence checks. Only single-turn cases have a target attributable to one model response. The model receives the current utterance, allowed places, field instructions and short examples. No parser predictions, expected fields or prior conversation go into its request.
- **Validation** first checks completion, the exact schema and allowed values. Then it checks quote support and agreement with available local evidence, including service. An additional event type can pass for a supported literal paraphrase. Service and evidence have no independent labels in the corpora. A valid JSON object can fail these checks.
- **Console** measures the final fields after validation, offline recovery and deterministic conversation merging. **Offline** runs the same cases without any model. Questions, corrections, conflict handling, translation hints and dispatch gates are local application logic. No generated text issues advice or controls the simulation.

The [initial pilot](tests/qwen-pilot.json) used the original prompt. Two first-use requests hit the 60 s timeout during startup and the first completed generation took about 43 s. An empty preload request was also made during startup. Only 9/57 turns passed validation. The first RAM sampler missed the separate inference worker, so its readings are excluded. Explicit field definitions, language hints and examples improved the next development trial to 29/57. I then put service first and added examples with null service to reduce unsupported ambulance requests. The tables below use the final prompt.

## Measured results with the frozen prompt

The final adapter and scoring configuration were committed as `febaf4d` before the first held-out run. The original set includes eight input rejections. They all stopped before generation and are excluded from extraction denominators. No held-out case was rejected on input.

| Measure | [Development](tests/qwen-development.json) | [Held out](tests/qwen-holdout.json) |
|---|---:|---:|
| Model alone, exact single reports | 34/47 (72.3%) | 12/24 (50.0%) |
| Type / place / count correct, single reports | 44 / 37 / 45 of 47 | 16 / 16 / 19 of 24 |
| Single reports with an unsupported value in an expected unknown | 9/47 | 5/24 |
| Schema-valid generations | 57/57 | 40/40 |
| Accepted after evidence and agreement checks | 41/57 | 13/40 |
| Turns recovered by fallback | 16/57 | 27/40 |
| Cases using fallback at least once | 15/52 | 23/32 |
| Exact cases among those using fallback | 15/15 | 16/23 |
| Console, exact final fields | 52/52 (100%) | 25/32 (78.1%) |
| Offline alone, exact final fields | 52/52 (100%) | 25/32 (78.1%) |
| Console, correct type / place / count | 52 / 52 / 52 of 52 | 29 / 30 / 29 of 32 |
| Console, exact missing-field set | 52/52 | 28/32 |
| Console filled an expected unknown | 0/52 | 0/32 |
| Console, exact multi-turn results | 5/5 | 8/8 |

| Group | Model alone, development | Model alone, held out | Accepted held-out turns | Console, held out | Held-out median generation |
|---|---:|---:|---:|---:|---:|
| English | 11/12 | 5/6 | 4/10 | 6/8 | 901 ms |
| Tamil | 8/12 | 2/6 | 3/10 | 5/8 | 1,050 ms |
| Romanized Tamil | 6/8 | 2/6 | 2/10 | 6/8 | 765 ms |
| Mixed | 6/8 | 3/6 | 4/10 | 8/8 | 944 ms |

The original corpus also includes three single-turn conflict cases and four eligible safety cases. The raw model matched 0/3 and 3/4 respectively. Its common errors included inventing the Jones and Ellis intersection from Jones Street alone and dropping Tamil place names. The validators caught guesses but also rejected correct outputs.

**No measured accuracy improvement over offline rules on these sets.** Held-out cases 3 and 5 described tripping or a vehicle collision alongside injury. Qwen recognized both events correctly. The evidence gate disagreed with the offline injury category and the final record retained that broader category. Case 13 had a similar Tamil collision plus an unsupported model location. Tamil inflections in cases 10 and 12 and Romanized person/count forms in 19 and 20 led to missing fields. These cases remain in the score. Changing the parser to match them would require another fresh evaluation for an independent estimate. Keep mandatory operator review.

## Timing and resources

| Warm model | [Development samples](tests/qwen-development-memory.json) | [Held-out samples](tests/qwen-holdout-memory.json) |
|---|---:|---:|
| Mean / median / p95 generation round trip | 1,092 / 934 / 1,269 ms | 912 / 911 / 1,132 ms |
| Mean complete analysis per turn | 1,103 ms | 923 ms |
| Peak sampled process working set | 1,739.4 MiB | 1,637.8 MiB |
| Peak sampled process private bytes | 5,011.4 MiB | 4,914.4 MiB |
| Peak sampled device VRAM, all apps | 4,273 MiB | 4,275 MiB |
| Peak sampled GPU utilization | 100% | 96% |
| Samples | 110 | 66 |

Ollama reported 3,175,004,241 bytes (3,028 MiB) in VRAM at 4,096 tokens, equal to the full running allocation. Its CLI showed 100% GPU placement and the CUDA log recorded 37/37 layers offloaded. Before initial loading the whole GPU showed 1,119 MiB used out of 6,141 MiB. Placement and utilization measure different things.

The sampler sums Windows working sets for the portable `ollama.exe` and `llama-server.exe`. This estimates resident RAM and can double-count shared pages. Private bytes measure committed memory separately. GPU totals from NVIDIA include the desktop and other applications. Polling every 500 ms plus collection time can miss peaks. The laptop was also used for build checks. Results are observations on one machine.

Generation timing uses the client wall clock around the loopback generate request, including response transfer. The full analysis adds tag discovery, rule extraction and validation. Neither includes operator time, voice processing or simulation ticks. Both measured runs started with the model loaded. One development turn took 9.67 s end to end. The startup timeouts above are excluded from these warm figures.

## Emergency Call Console in Chrome

The [browser record](tests/browser-live.json) contains the eight real generated objects, token counts, local replies, modes and exported mission. The test checked the live generate responses and rejected unexpected network origins. Five turns were validated in the saved repeat run. Both Jones location turns and the final count correction used visible fallback. When the caller only named Jones Street, Qwen guessed the full intersection. The validator withheld it, confirmation stayed disabled and a Tamil question requested the location. On the explicit Jones and Ellis reply the model returned null and the rules supplied the intersection. Qwen correctly extracted the correction to three. It returned null for the subsequent correction to two, so the application used the explicit count from the parser. An earlier run accepted both count corrections and validated six of eight turns. This variation occurred with the same seed and temperature. The final count was two in both runs. The four confirmed intake events, approval, 265 / 212 s response comparison and 388 s completion were checked in the export.

One [model-assisted paraphrase](screenshots/v1.2.0/verified/paraphrase.png) did add information. For a pedestrian who “tripped” at Union Square the offline parser left type empty. Qwen proposed Fall with the literal evidence “tripped” and the evidence check accepted it. This isolated benefit coexists with the missed held-out examples above.

[Settings](screenshots/v1.2.0/verified/model.png) · [English](screenshots/v1.2.0/verified/english.png) · [Tamil](screenshots/v1.2.0/verified/tamil.png) · [Romanized Tamil](screenshots/v1.2.0/verified/romanized.png) · [Mixed](screenshots/v1.2.0/verified/mixed.png) · [Clarification](screenshots/v1.2.0/verified/clarification.png) · [Correction](screenshots/v1.2.0/verified/correction.png) · [Review](screenshots/v1.2.0/verified/review.png) · [History](screenshots/v1.2.0/verified/history.png) · [Completed mission](screenshots/v1.2.0/verified/completed.png)

A [separate browser check](tests/browser-reload.json) confirmed Qwen was unloaded, then submitted the same mixed Tamil-English report twice. Both validated as Fire at Union Square with three people. Browser analysis took 6,181 ms including 4,807 ms of reported model loading, then 909 ms with the model resident. This was a later reload with potential OS and driver caching. The initial installation experience is recorded in the pilot.

## Reproduction

Use the [local launcher and production preview](AI_SETUP.md). These opt-in commands overwrite their corresponding result files and screenshots. Use a separate working copy to preserve the recorded run. The reload test expects the model to have left memory, typically after five idle minutes. The scoring script expects this laptop's portable path and NVIDIA device 0. Avoid running other model requests while sampling.

```powershell
node scripts/live-console.mjs --reload
pwsh -NoProfile -File scripts/measure-model.ps1 -Run development
pwsh -NoProfile -File scripts/measure-model.ps1 -Run holdout
node scripts/live-console.mjs
```

The live runner processes each turn sequentially with fallback enabled and a 60 s limit. Results can vary with model version, hardware and system load. Rerunning these fixtures is a regression check. A future prompt tuned on the held-out errors should be tested with new reports.

## Earlier offline and service failure checks

The [fixed corpus](tests/reports.json) contains 60 cases. Fifty-two expect structured fields, including unknowns. Eight require rejection for injection, impossible counts, invalid junctions or explicit negation. It includes 57 non-rejected turns. Unknown-language and out-of-scope turns should leave unsupported details empty and require clarification. All eight rejected cases stopped before inference.

| Group | Cases | Initial exact | Revised exact |
|---|---:|---:|---:|
| English | 12 | 10 | 12 |
| Tamil script | 12 | 9 | 12 |
| Romanized Tamil | 8 | 8 | 8 |
| Mixed Tamil and English | 8 | 8 | 8 |
| Clarifications, contradictions and corrections | 8 | 8 | 8 |
| Safety, ambiguity and scope | 12 | 12 | 12 |
| Total | 60 | 55 | 60 |

The [first pass](tests/initial-rules-results.json) missed “hurt”, “fender bender”, an inflected Tamil place name, fainting and a plural Tamil collision verb (cases 11, 12, 14, 23, 24). The vocabulary was adjusted after inspecting those failures. The corpus stayed unchanged. These are development-set checks and cannot establish general accuracy. Language group names describe the fixture. The detector uses script and keyword hints, so group scores do not measure language identification accuracy.

| Metric | Initial rules | Revised rules | Ollama unavailable, fallback |
|---|---:|---:|---:|
| Correct category | 48/52 | 52/52 | 52/52 |
| Correct confirmed place | 51/52 | 52/52 | 52/52 |
| Correct affected count | 52/52 | 52/52 | 52/52 |
| Exact missing field set | 47/52 | 52/52 | 52/52 |
| Valid field schema | 52/52 | 52/52 | 52/52 |
| Filled an expected unknown | 0/52 | 0/52 | 0/52 |
| Rejection cases blocked | 8/8 | 8/8 | 8/8 |

Exact compares category, confirmed place and count including nulls, or an expected rejection. The invention measure counts a filled expected-null field. It cannot detect every unsupported statement. The 21 incomplete non-rejected cases were checked for missing fields. The question builder maps those fields to bilingual templates. Manual review of the mixed Jones Street example found it correctly asked for the intersection and retained two affected people. In the English example the first question requested both the intersection and count. The Tamil clarification resolved Jones and Ellis without asking again for the count. This is a functional review, with no independent native-speaker quality rating.

| Path | Mean | Median | 95th percentile |
|---|---:|---:|---:|
| [Offline extraction](tests/offline-results.json) | 0.335 ms | 0.111 ms | 1.797 ms |
| [Connection refusal and fallback](tests/fallback-results.json) | 2.632 ms | 1.344 ms | 4.273 ms |

Timings use wall time per accepted turn locally, excluding browser drawing, microphone use and operator time. The unavailable-service run attempted the configured qwen3:4b tag. The rules recovered 52/52 eligible cases. No attempt reached model generation. Mock adapter tests check success, rejection, cancellation and timeouts separately. Only validated responses are attributed to Ollama. A mixed run's aggregate field scores include fallback. Check each turn's mode before drawing any model conclusions.

Run from a fresh PowerShell session at the repository root. Saving replaces the matching local measurement JSON. To measure an approved local tag, set RESQ_EVAL_MODEL before running the same command. The evaluation runner uses a 60 s timeout with fallback. For a live comparison record the tag digest, server version, GPU memory and service working set during the run.

```powershell
$env:RESQ_SAVE_EVAL = '1'
npm.cmd test -- tests/evaluation.test.ts
```

## Synthetic speech

[Raw results and transcripts](tests/voice-results.json) cover four distinct eSpeak NG utterances at 135 words per minute, each tested with fixed language and automatic detection. Faster Whisper 1.2.1 used the existing multilingual Base snapshot, CPU int8, four threads, beam size 3 and voice activity detection. Word error rate uses word-level edit distance normalized by reference word count after case and punctuation normalization. Each latency includes decoding and recognition with an already loaded model.

| Reference | Seconds | Fixed language latency | Fixed WER | Auto detected | Auto latency | Auto WER |
|---|---:|---:|---:|---|---:|---:|
| English collision | 5.03 | 1,408 ms | 0% | English | 1,460 ms | 0% |
| English fire | 4.22 | 794 ms | 0% | English | 1,523 ms | 0% |
| Tamil fall | 4.07 | 1,157 ms | 100% | Thai | 1,581 ms | 100% |
| Tamil collision | 4.81 | 1,080 ms | 85.7% | Malayalam | 1,699 ms | 71.4% |

The original speech test process used 62.5 MiB resident before loading the model, 215.5 MiB after evaluation and 377.5 MiB peak working set, including Python and synthesis. The cached model.bin is 145,217,532 bytes. No new speech model was downloaded. A separate Chrome fake microphone test recorded the generated English collision, encoded it through MediaRecorder, posted it to the local helper and received the exact sentence. An observed transcription took 1,248 ms.

The [extended investigation](VOICE_SETUP.md#extended-tamil-investigation) adds 34 trials covering language selection, voice activity detection, prompting and speaking rate. Automatic detection missed all six synthetic Tamil clips. Explicit Tamil averaged 87.0% word error.

**Use typed Tamil for this version.** The automatic detector missed both Tamil samples and forcing Tamil still produced substantial errors. The sample is too small to generalize to natural speech. Physical microphone quality, real acoustic conditions and external browser recognition were not tested. Synthesis playback checks verify that Chrome starts playing the local WAV. They cannot assess speaker audibility or pronunciation. See [voice setup and reproduction](VOICE_SETUP.md).

## Madurai location evaluation

The [24 held-out reports](tests/madurai-holdout.json) were frozen in commit 64b70c4 before the city alias implementation and first Madurai model evaluation. They were authored for this release using the available feature vocabulary. The sample includes seven cases requiring an unknown location. The task is exact place matching, including null. Earlier San Francisco results score three fields and use different corpora. They do not establish a comparable baseline for model improvement.

| Six cases per group | Offline location | Raw Qwen location | Full proposals accepted | Final location |
|---|---:|---:|---:|---:|
| English | 6 | 3 | 2 | 6 |
| Tamil | 6 | 4 | 4 | 6 |
| Romanized Tamil | 5 | 4 | 3 | 5 |
| Mixed | 6 | 6 | 5 | 6 |
| Total | 23 | 17 | 14 | 23 |

All 24 responses from local Qwen3 4B Q4_K_M passed structural checks. Ten used fallback after evidence or field disagreements. The model filled six of the seven expected unknowns. The review pipeline left all seven empty. The spelling “Maatuthavani” remained unresolved and needs operator input. No extra alias was fitted to that miss. The offline and assisted totals were equal. The [raw records](tests/madurai-results.json) include generated values, model digest, modes and timings. Run `node scripts/madurai-eval.mjs` with the local service available to repeat and overwrite the measurements. The [Chrome mixed-language example](screenshots/v1.3.0/workflow/qwen.png) independently confirmed a validated Anna Nagar extraction. [Typed Tamil review](screenshots/v1.3.0/workflow/review.png) used deterministic processing.

The existing Tamil speech warning still applies. The 1.3 regression used generated English audio through a fake Chrome microphone and verified playback start for English and Tamil. Physical microphone quality and perceived pronunciation remain unverified.

## 1.4.0 browser verification

The [local Chrome record](screenshots/v1.4.0/local-ai.json) contains eight real Qwen3 4B generations on synthetic text. Five passed validation. Two unsupported locations and one unsupported people count triggered rule fallback. Reported inference times ranged from 700.0 to 6,865.7 ms. The four-turn conversation asked for the missing location, took a clarification and applied corrections to three and then two people. Four history events were recorded after confirmation. The 388-second SF simulation used deterministic routing. These are repeated integration examples, separate from the prior holdouts above.

The [public-origin test](scripts/public-demo.mjs) supplied stale local preferences, checked rule processing in English, Tamil, Romanized Tamil and mixed text, and verified that ambiguous and missing locations blocked confirmation. It made no localhost AI requests. Public mode has no model inference.

Chrome's synthetic media device fed the existing English collision recording through MediaRecorder to local Whisper Base. The transcript matched the fixture and the console reported 1,958 ms for speech. Tamil and English synthetic playback produced browser audio durations of about 1.55 and 1.39 seconds. The browser rejected a simulated permission denial gracefully and the helper denied an untrusted origin. No physical microphone or acoustic output test was performed. Prior synthetic Tamil results still apply. The explicit endpoint check verifies reachability only.
