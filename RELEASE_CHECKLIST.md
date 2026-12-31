# v1.4.0 verification

## Local release

- [x] Clean v1.3.0 baseline at `26bfd43`. [Plan and dependency inventory](RELEASE_PLAN.md). The old branch and benchmark fixtures remain intact.
- [x] Node 24.15.0 on Windows. TypeScript application check, ESLint against src, Vitest and Vite build passed. Baseline 68 tests in six files, candidate 74 in seven. An isolated offline npm install from the lockfile reproduced these checks and JS bundles. The legacy test needs the tracked v1.1.0 benchmark file. The install warned about ESLint 9 support and the esbuild installation script. No new dependencies were added.
- [x] [SF](screenshots/v1.4.0/after/sf-benchmarks.json) and [Madurai](screenshots/v1.4.0/after/mdu-benchmarks.json) detailed downloads match all 18 pairs in 14 scenarios. The SF compatibility export also matched. Tests cover selection, unavailable units, simultaneous assignments, diversion, signal conflicts and restoration, hospital capacity, transfer, release, invalid transitions and replay.
- [x] [Chrome public-origin test](screenshots/v1.4.0/demo/verification.json) with real dist files, injected stale AI preferences and reduced motion. Zero collected browser errors or unexpected origins. Tested first visit, dismissal and persistence, Enter and Escape, both presets, an offline guided SF run, pause, summary, restart, analytics, JSON and CSV downloads, replay and return live. Covered English, Tamil, Romanized and mixed typing and missing or ambiguous locations. This verifies loaded sessions, not a cold-start offline install.
- [x] [Anna Nagar regression](screenshots/v1.4.0/demo/anna-nagar.png) matched MDU-04 and 375 / 243 / 132 / 321 simulated seconds. Signal recovery and unit release appeared in the event log. Verified city cancellation and acceptance after completed runs, empty replay on return, city persistence and no cross-city events. The [additional Madurai workflow](screenshots/v1.4.0/workflow/mission.json) exercised cancellation during travel, local offline operation, transfer and replay.
- [x] [Layout record](screenshots/v1.4.0/layout.json) covers eight workspaces × two cities × five viewport sizes (1920 × 1080, 1440 × 900, 1366 × 768, 768 × 1024 and 390 × 844). No measured overflow of the checked containers. An intercepted road request failed intentionally, then retry succeeded. The 34 axe scans at desktop and phone sizes plus five public workflow scans reported no tagged WCAG 2.0/2.1 A/AA violations. Separate intake checks also passed. Automated results do not certify full accessibility, physical device behavior or every possible map label position.
- [x] [Local inference receipts](screenshots/v1.4.0/local-ai.json) include eight real Ollama responses, five accepted and three fallbacks. Verified clarification, corrections, schema checks and event counts. The local voice endpoint responded. [Synthetic speech results and prior holdouts](AI_EVALUATION.md) remain separate. No physical microphone test.
- [x] Runtime licenses compared to installed LICENSE files, processed map files unchanged and linked. [Third-party notices](THIRD_PARTY_NOTICES.md) remain in force. The lockfile also records development-only licenses, including MPL, Apache, BSD, Python and Blue Oak. Development tools and optional model runtimes are outside the static artifact.
- [x] `node scripts/release-audit.mjs` examined tracked paths and Git blobs reachable from local refs for key patterns, user paths, binary names and sizes. No flagged files. Largest current and historical blob was public/land.json at 5,955,985 bytes. This is a heuristic scan. It cannot prove that every file, screenshot or dependency is safe.
- [ ] Existing author metadata contains a personal email. Review visibility before sharing history. No history was rewritten. A blanket source license is withheld until rights and licensing intent are confirmed. See [GitHub licensing guidance](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository).
- [ ] Approval for GitHub creation and push, followed by separate approval for an eligible personal deployment. Hosted CI, production URL, live response headers, account limits and traffic remain unverified. See [deployment runbook](DEPLOYMENT.md).

## Profile

[Before](screenshots/v1.4.0/before/profile.json) and [after](screenshots/v1.4.0/after/profile.json) used Chrome 159.0.8154.113, fresh contexts, the same Vite preview on loopback and the same [profiling script](scripts/profile.mjs). Each city used a 1440 × 900 viewport, a mobile capture, return to desktop and a six-second sample after dispatch at 10×. First view is navigation to receipt of the first worker snapshot, excluding the next paint. Initialization spans posting graph data to receiving that snapshot. Each number is a single observation.

| Observation | SF before | SF after | Madurai before | Madurai after |
|---|---:|---:|---:|---:|
| Last geographic response end, ms | 702 | 781 | 278 | 313 |
| First view, ms | 850 | 938 | 482 | 524 |
| Worker initialization, ms | 73 | 77 | 119 | 124 |
| Animation callback time, total ms | 555 | 205 | 379 | 147 |
| Animation callback p95, ms | 4.5 | 1.6 | 3.0 | 1.1 |
| Frame interval p95, ms | 9.6 | 8.3 | 8.6 | 8.3 |
| Window JS heap sample, MiB | 15.9 | 27.4 | 27.3 | 21.9 |

| JavaScript | Raw before | Raw after | Gzip before | Gzip after |
|---|---:|---:|---:|---:|
| Main | 439,624 | 446,625 | 141,830 | 144,284 |
| Worker | 122,222 | 122,397 | 38,832 | 38,907 |

Viewport filtering reduced measured animation callback work in both samples. This is elapsed time inside page animation callbacks, excluding compositing, asynchronous painting, worker work and synchronous drawing outside those callbacks. The bundle grew and both first views arrived later. No startup or consistent memory improvement is claimed. Each initial load requested only the selected two JSON layers. The UI and worker still build separate graphs. Keeping the report console bundled lets an already loaded page open it without a new network request.

The public workflow also sampled JS heap before and after the 388-second SF mission and during and after the 375-second Madurai comparison. Samples ranged from 25.4 to 37.7 MiB. Heap snapshots vary with garbage collection and include test instrumentation. They exclude full process, GPU and worker memory. No extended soak or leak guarantee.

## Reproduce

Run the local commands in [README](README.md). With the production preview running on port 4173 and Chrome installed, use

```sh
node scripts/profile.mjs check
node scripts/city-layout.mjs
node scripts/city-workflow.mjs
node scripts/public-demo.mjs
node scripts/release-audit.mjs
```

These write new browser artifacts under the ignored research directory by default. Run historical live-console, intake, qa and voice-browser scripts from a scratch working directory below the repository to avoid replacing prior evidence. Provide a tests subdirectory and set RESQ_URL to the local preview. The voice test also requires the locally generated synthetic WAV. Use the live-console --voice switch for the explicit endpoint check. No live services or AI models are needed by CI.
