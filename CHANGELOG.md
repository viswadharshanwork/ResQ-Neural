# ResQ Neural changelog

## 1.4.0 · Guided simulations and release verification

- Added first-visit guidance, a two-city Quick Demo, optional tour, keyboard dismissal, restart and a measured summary. Each demo runs through the existing worker with operator approval.
- Replaced native city prompts with an in-app confirmation and checked cancellation, persistence, post-handoff changes, map mismatch rejection and recovery. Combined incident creation and its snapshot, refreshed panel and map state on reset, and corrected completed progress for empty routes.
- Separated hosted rule processing from optional loopback model and voice input. Added a user-initiated Whisper connectivity check.
- Cached viewport candidates and reduced redundant worker messages. [Performance results](RELEASE_CHECKLIST.md) include initial load and memory tradeoffs.
- Added CI, release audit, public-origin Chrome tests, [portfolio materials](portfolio/) and [deployment guidance](DEPLOYMENT.md). All 18 benchmark rows were unchanged. No simulation algorithm or model changes.

## 1.3.0 · Multi-city mobility

- Added [Madurai](MADURAI.md) with offline roads, mapped places, 18 landmark references, seven synthetic units and four fictional facilities. Added a city selector with a reset confirmation and a persisted preference.
- Scoped the map, scenarios, aliases, Ollama schema, synthetic resources, event history, replay and exports by city. Legacy scenario imports default to San Francisco.
- Ran all 14 scenarios and validated the original San Francisco benchmark export byte for byte. [Results](SIMULATION.md) · [Madurai dispatch](screenshots/v1.3.0/workflow/response.png) · [Tamil intake](screenshots/v1.3.0/workflow/review.png)
- Tested 24 frozen location cases. The console retained 23 exact locations including appropriate unknowns. Local Qwen proposed a specific place for six of seven unknowns. Keep operator confirmation and typed Tamil review.

## 1.2.0 · Multilingual intake and voice

- Added a multi-turn Emergency Call Console to New incident. English, Tamil, Romanized Tamil and mixed reports use bounded extraction, correction handling, explicit unknown counts, a map location selector and a separate confirmation step.
- Added local model discovery, provider testing, schema-constrained inference, cancellation, timeout and configurable fallback. Each confirmed turn records its mode, validation outcome and available timings. Offline processing remains the default.
- Added optional Whisper transcription, consent-gated browser recognition, local English and Tamil eSpeak playback, speech rate and local browser voices.
- All seven scenarios and the 388-second default mission matched the prior release. [Test evidence](AI_EVALUATION.md) includes unsuccessful Tamil transcriptions. Use typed Tamil. Verified local Qwen3 4B Q4_K_M generation on the test GPU. Added a frozen 32-case multilingual test set, a resource sampler, stricter completion checks and a warning for unsupported automatic speech detection. Physical microphone and audible quality remain unverified.
- [Previous dialog](screenshots/v1.2.0/before/new-incident.png) · [Console](screenshots/v1.2.0/console.png) · [English](screenshots/v1.2.0/english.png) · [Tamil](screenshots/v1.2.0/tamil.png) · [Review](screenshots/v1.2.0/review.png) · [Settings](screenshots/v1.2.0/provider.png) · [Fallback](screenshots/v1.2.0/fallback.png) · [Actual fallback history](screenshots/v1.2.0/fallback-history.png) · [Mobile](screenshots/v1.2.0/console-390.png) · [Mobile review](screenshots/v1.2.0/mobile-review.png) · [Synthetic voice fixture](screenshots/v1.2.0/voice-fixture.png) · [Local voices](screenshots/v1.2.0/voices.png)

## 1.1.0 · Local refinement release

All nine paired scene responses across seven scenarios match v1.0.0. In the default example, standard response takes 265 simulated seconds and optimized response takes 212. The 53-second saving means **20% shorter response time**. [Scenario results, invariants and exports](SIMULATION.md#v110-regression-check)

### Improvements

- Command Center adds a resizable desktop panel, a collapsible mobile panel, mission milestones, expandable activity and separate estimates and measurements.
- The map distinguishes traveled and remaining paths, follows the active unit on request, fits the route and yields to manual navigation. Cached map rendering supports short pans. Signals gain compact markers, directional labels at close zoom, a corridor filter, a legend and a brief restored state.
- AI Agents shows eight stages, dependencies, outcomes, recorded execution timings and searchable input and output history. Analytics compares responses, signal delays, mission stages, fleet use, outcomes and seeded runs. Each workspace can expand with the map still accessible.
- Incidents adds history and map actions. Fleet adds capability filters, active assignments and remaining ETA. Hospitals explains synthetic capacity, eligibility and route time. Settings groups preferences and validates imported data before replacing a run.

### Corrections

- Distinguished response distance from transfer and total distance. Completion and cancellation freeze durations. Exported measurements use the same calculation as the panel.
- Reduced overlapping traffic and route labels, kept selected-unit information visible at phone width and distinguished a queued approach from the signal owner. Preserved traveled segments across detours.
- Added guards for malformed scenarios, invalid capacity edits and changes to assigned units. Added a local icon to eliminate a missing-resource console error.

### Visual comparison

| View | v1.0.0 | v1.1.0 |
|---|---|---|
| Command Center | [Before](screenshots/v1.1.0/before/command-center.png) | [After](screenshots/v1.1.0/after/command-center.png) |
| Incidents | [Before](screenshots/v1.1.0/before/incidents.png) | [After](screenshots/v1.1.0/after/incidents.png) |
| Fleet | [Before](screenshots/v1.1.0/before/fleet.png) | [After](screenshots/v1.1.0/after/fleet.png) |
| Traffic Network | [Before](screenshots/v1.1.0/before/traffic-network.png) | [After](screenshots/v1.1.0/after/traffic-network.png) |
| Hospitals | [Before](screenshots/v1.1.0/before/hospitals.png) | [After](screenshots/v1.1.0/after/hospitals.png) |
| AI Agents | [Before](screenshots/v1.1.0/before/ai-agents.png) | [After](screenshots/v1.1.0/after/ai-agents.png) |
| Analytics | [Before](screenshots/v1.1.0/before/analytics.png) | [After](screenshots/v1.1.0/after/analytics.png) |
| Settings | [Before](screenshots/v1.1.0/before/settings.png) | [After](screenshots/v1.1.0/after/settings.png) |
| 1920x1080 | [Before](screenshots/v1.1.0/before/1920x1080.png) | [After](screenshots/v1.1.0/after/1920x1080.png) |
| 1440x900 | [Before](screenshots/v1.1.0/before/1440x900.png) | [After](screenshots/v1.1.0/after/1440x900.png) |
| 1366x768 | [Before](screenshots/v1.1.0/before/1366x768.png) | [After](screenshots/v1.1.0/after/1366x768.png) |
| 768x1024 | [Before](screenshots/v1.1.0/before/768x1024.png) | [After](screenshots/v1.1.0/after/768x1024.png) |
| 390x844 | [Before](screenshots/v1.1.0/before/390x844.png) | [After](screenshots/v1.1.0/after/390x844.png) |
| Response | [Before](screenshots/v1.1.0/before/response.png) | [After](screenshots/v1.1.0/after/response.png) |

Additional views include [directional signals](screenshots/v1.1.0/after/traffic-detail.png), [hospital transfer](screenshots/v1.1.0/after/transfer.png), [final measurements](screenshots/v1.1.0/after/completed.png), [expanded pipeline](screenshots/v1.1.0/after/ai-agents-expanded.png), [expanded analytics](screenshots/v1.1.0/after/analytics-expanded.png), [compact results](screenshots/v1.1.0/after/measured-compact.png) and [expanded results](screenshots/v1.1.0/after/measured-analysis.png). Moving scenes may show different playback instants.

### Scope and limitations

See the [verification record](PROGRESS.md). The map and simulation remain local to central San Francisco. Capacity, fleet and traffic conditions are synthetic. The results describe this educational model only. Tests used desktop Chrome with resized viewports. Physical phones, a full accessibility audit, live Ollama inference and microphone input remain unverified. AI and voice verification are planned for v1.2.0. No public deployment or repository push is part of this release.

## 1.0.0

Initial local simulator with eight workspaces, seven seeded scenarios, operator approval, paired response simulation, hospital transfer, replay and optional local assistance.
