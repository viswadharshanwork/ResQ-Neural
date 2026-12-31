# Progress

- M0 • Reviewed references, recorded design and acceptance gates. Local Git initialized.
- M1 • Build responsive console shell and inspect in Chrome
- M2 • Extract SF geometry and implement directed routing and canvas layers
- M3 • Model fixed ticks, recorded commands, vehicle movement and transfer lifecycle
- M4 • Connect guarded intake, eligibility, route ranking and worker command history
- M5 • Pair standard and priority vehicles with exclusive phased corridors
- M6 • Integrate live dispatch console, map inspector and seven operational workspaces
- M7 • 25 tests, strict build, lint, production Chrome workflow, five sizes and nine axe scans passed. Fixed rejection, zero-distance timing and map rendering stalls.
- M8 • Package Windows launcher, static hosting configuration, licenses and reproducible demo guide

## v1.1.0 verification record

1. Started at v1.0.0 (`f4992a3`) with a clean tree. Created `release/v1.1.0`, ran the original 25 tests, lint, build, browser workflow and accessibility scans. Captured all eight workspaces, five viewport sizes, active response and benchmark data in `5e7bcb1`. The baseline browser requested a missing favicon.
2. Refined the existing worker, map and interface in `f0e7a8a`. Preserved the geographic files, graph algorithm, scenario definitions, agent implementation, benchmark runner and existing dependencies. Added release checks and screenshots in `6a99472`.
3. Ran 32 tests including the original 25. Verified preserve-and-replay behavior, invalid commands, disconnected roads, corridor restoration, queue ownership and cancellation, completed measurements and equality with all baseline rows. Strict TypeScript, ESLint and production build passed. The bundler reported dependency comment warnings in Zod.
4. Checked typed intake, rejection, approval, follow and manual pan, fit, pause and resume, arrival, transfer, release, replay, timeline seeking, import and export, road restrictions, fleet and hospital edits, rerouting and cancellation in Chrome. Compared all eight final measurement values with exported data and timestamps. The production workflow completed without page or console errors. An interrupted development run was repeated against the production build.
5. Inspected [before and after images](CHANGELOG.md#visual-comparison). At 1920×1080, 1440×900, 1366×768, 768×1024 and 390×844, all eight workspaces fit horizontally. Both expanded workspaces retained map access. Checked mobile panel collapse, keyboard resizing, reduced motion, saved preferences, dismissed reset, invalid import and search filters. Axe reported zero WCAG 2.0/2.1 A/AA violations in the eight workspaces, intake dialog and post-intake check.
6. Sampled the production build with the 1,072-signal network. The approval control appeared after 1.83 s in one run. Chrome reported approximately 24 MiB of used JS heap after workspace capture, versus 23 MiB in the baseline sample. The browser delivered about 130 animation callbacks per second in a two-second sample at 10× playback. This measures browser scheduling. The moving canvas throttles steady draws to roughly 30 per second. A separate local-only browser run took 496 ms from starting the seven-scenario batch through availability of its export, including UI and worker time. No external requests were observed. The downloaded rows matched v1.0.0.
7. Updated the package and lockfile versions after verification. Repeated all 32 tests, lint and production build successfully. The simulation remains local. No deployment, push, AI model installation or microphone activation was performed.

Hardware load and browser settings affect these samples. They cannot establish a speedup or exclude long-term leaks. Physical mobile devices, extended performance testing and manual assistive-technology testing remain unverified. Live local model and speech checks are reserved for v1.2.0.

## v1.2.0 development
- M0. Branched from clean 19a195e. All 32 tests passed. Captured eight workspaces, expanded views, intake and nine matching responses under screenshots/v1.2.0/before. Found cached Whisper Base, no Ollama service or installed language model. Requested separate approval for model and speech runtime.
- M1. Added loopback-only installed-model discovery, strict structured extraction and bounded generation with caller cancellation. Model testing remains conditional on availability.
- M2. Added bounded multi-turn intake, field conflicts, evidence checks, explicit operator submission and canonical worker revalidation. Conversation data remains session-only.
- M3. Added Tamil script, Romanized Tamil, English and mixed normalization, bilingual prompts, original turns and normalized summaries. Capability is vocabulary-limited pending evaluation.
- M4. Added a local-only Whisper adapter and optional CPU transcription server, separate consent-gated browser recognition, local voice selection and playback controls. Physical microphone access has not been attempted.
- M5. Integrated the Emergency Call Console, provider and voice preferences, review controls, session IDs and per-turn telemetry with the existing eight-stage simulator. Updated browser scripts to require explicit confirmation.
- M6. Added a fixed 60-case corpus, adapter and voice tests. Initial offline score 55/60. Vocabulary fixes brought the same development set to 60/60. Unavailable-service recovery matched all 52 non-rejection cases. Cached Whisper Base ran offline on four generated clips and Chrome fake audio. Tamil transcription was unreliable. No genuine Ollama response.
- M7. Production build, TypeScript, lint and 53 tests passed. Verified all 8 workspaces and the intake console at 5 viewports. Axe returned zero violations in the workspace, dialog, review, provider and history scans. Confirmed 388 seconds through transfer with both offline intake and real connection failure. Baseline and updated simulation exports match byte for byte. Tested eSpeak playback start for English and Tamil in Chrome. No physical microphone or external recognition test.
- M8. Saved baseline 9aa09ab, implementation 45229f1 and QA 56d9692 on release/v1.2.0. Verified all 96 local documentation links. Replayed the synthetic evaluation with identical transcripts and word error rates. Served production assets under a simulated public origin in Chrome and verified the provider guard, offline review and all seven benchmarks without outgoing calls. No public deployment or push. The local voice helper uses pre-existing cached components. No new runtime or model install was needed for speech.

The package and root lockfile versions were advanced from 1.1.0 to 1.2.0 after the applicable checks. The versioned build, lint and 53 tests passed again, and all three compiled asset hashes matched the browser-tested build. No release tag was published.

### Live verification after approval

Resumed from `2f42ce8` on `release/v1.2.0`. The original offline and failed-connection results above describe the earlier build.

1. Froze 32 multilingual cases in `25d90cc`. Ran an extended [speech comparison](VOICE_SETUP.md#extended-tamil-investigation) using the existing eSpeak NG and Whisper Base installation. Added an editable transcript warning for unsupported automatic language detection in `30bf6d3`.
2. Verified the Windows archive, extracted portable Ollama outside the repository and installed only the approved Qwen3 4B Q4_K_M. The four application and helper ports listened on 127.0.0.1. Ollama reported cloud disabled. No paid services, hosting, public deployment or Git push.
3. Checked the [development pilot](tests/qwen-pilot.json), improved the multilingual extraction instructions, rejected incomplete completions and measured both inference processes. Froze the prompt in `febaf4d`. The [held-out evaluation](AI_EVALUATION.md) records raw inference, validation losses, deterministic fallback, memory and timing separately. Results justify keeping offline rules as the default.
4. Replayed the [console workflow](tests/browser-live.json) through Chrome with the real local API. Checked clarification, count corrections, manual approval, event history and export. The benchmark SHA-256 still matches the previous release, `d2e45977fb8bde46a0a412fd31245fbdf69f054a7a8d9edb77aa37f2ec885f32`.
5. All 59 regression tests, lint, TypeScript and production build passed. The eight workspaces and expanded views passed at five desktop Chrome viewport sizes. Automated accessibility checks found no violations in the tested states. The synthetic English microphone input transcribed exactly on the repeat run. Tamil recognition, physical microphones and subjective playback quality remain limitations. No physical phone testing or manual accessibility audit was performed.

## v1.3.0 multi-city update

M0 • Verified clean release/v1.2.0 at e40b11c, version 1.2.0. All 59 tests passed. Captured Chrome baseline and matched nine responses in screenshots/v1.3.0/before. Created release/v1.3.0 from that commit.

M1 • Geofabrik Southern Zone 261230 clipped and verified. 35,381 geometry points, 40,856 unique positive directed paths, 16,102 routing nodes reachable forward and backward, 3,683 selectable junctions and 18 verified feature references. See MADURAI.md.

M2 • Added per-graph city configuration, lazy road and land validation, worker and import checks. Legacy scenario files default to San Francisco. Resource lookup now follows the graph.

M3 • Ran seven scenarios per city. Adjusted the Madurai conflict approaches to trigger queueing and separated a facility from a co-located incident. All missions completed with measured transfer times. Saved the detailed runs under tests/.

M4 • Confirmed Chrome load and city change, distinct Madurai camera, fleet, route and attribution. City change remounts the simulation with a fresh worker after confirmation. Dataset identity follows scenario exports, replay and event history.

M5 • Frozen 24 cases at 64b70c4. Completed loopback Qwen3 inference on all 24 with the city schema, city vocabulary and operator review. Raw location matches 17/24, validated turns 14/24 and final location matches 23/24. Retained the unmatched transliteration.

M6 • Both per-city benchmark fixtures matched repeat runs. The original 388 s release and nine paired responses passed. All 68 tests, lint, TypeScript and build passed. Checked two-way reachability, individual segment directions, feature offsets, import isolation, replay and routing.

M7 • Chrome passed the offline Madurai dispatch, transfer, restoration and replay, switch cancellation, city persistence, retry after a missing dataset and return to San Francisco. All 80 workspace and viewport combinations passed width checks. All 34 axe scans returned zero violations. Fixed the narrow SF selector. Served the static site under a simulated public origin and checked Romanized input. Rechecked English synthetic microphone capture and local playback start in both languages. No physical microphone or device test.

M8 • Saved source and frozen evaluation at 64b70c4, implementation and QA at be445ca and documentation at a8c5715. Verified 153 local documentation links and the static data/license copies. Rechecked the local Qwen browser path with mixed Anna Nagar input. Chrome initially loaded in 1.51 s and switched in 1.04 s in the recorded layout run. These are individual desktop observations. After the clean acceptance checkpoint, advanced the application and lockfile to 1.3.0. All 68 tests, lint and production build passed again. The JS, worker and CSS hashes match the tested build. Local release only.

## v1.4.0 release preparation

Started at 26bfd43. Captured [baseline](screenshots/v1.4.0/before/) with 68 tests before editing, then added guided missions, city confirmation, renderer changes and six regression tests. The initial Madurai export check requested the SF-only Detailed JSON command. The profiler now uses Madurai's complete Export benchmarks file. Both city comparisons match their frozen data.

A browser assertion read the previous incident immediately after Confirm incident. The worker had emitted creation and state in separate messages. It now sends them together and the browser waits for the new approval action. The existing Whisper server supports OPTIONS on its transcription route. The availability check uses that method and works without updating the running service.

The first isolated test copy omitted the tracked legacy benchmark in screenshots/v1.1.0/before. Restoring the fixture made the independent install pass all 74 tests and produce matching JS. [Full evidence](RELEASE_CHECKLIST.md) and [release plan](RELEASE_PLAN.md). Local work only. No push or deployment.
