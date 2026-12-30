# ResQ Neural intake evaluation

**Local LLM status** — No usable Ollama installation or local generative model was available. The model download requires explicit approval. There were zero validated model turns. Model accuracy, model-specific JSON validity, inference latency, memory and language rankings are unmeasured. See [hardware and candidate comparison](AI_SETUP.md). The synthetic speech measurements below used a real local Whisper model.

## Reproducible text checks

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
| Local generative inference | Unmeasured | Unmeasured | Unmeasured |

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

The test process used 62.5 MiB resident before loading the model, 215.5 MiB after evaluation and 377.5 MiB peak working set, including Python and synthesis. The cached model.bin is 145,217,532 bytes. No model download was performed. A separate Chrome fake microphone test recorded the generated English collision, encoded it through MediaRecorder, posted it to the local helper and received the exact sentence. An observed transcription took 1,248 ms.

**Use typed Tamil for this version.** The automatic detector missed both Tamil samples and forcing Tamil still produced substantial errors. The sample is too small to generalize to natural speech. Physical microphone quality, real acoustic conditions and external browser recognition were not tested. Synthesis playback checks verify that Chrome starts playing the local WAV. They cannot assess speaker audibility or pronunciation. See [voice setup and reproduction](VOICE_SETUP.md).
