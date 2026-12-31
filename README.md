# ResQ Neural · v1.4.0

**[🚀 Live Demo — https://resq-neural.vercel.app](https://resq-neural.vercel.app)**

- **Public demo:** Explore both cities (San Francisco and Madurai), deterministic multilingual incident processing (English, Tamil, Romanized Tamil, and mixed input), and the complete simulated emergency-response workflow — no account or API key required.
- **Local installation:** Optionally enable genuine local [Ollama](AI_SETUP.md) Qwen3 extraction and [Whisper](VOICE_SETUP.md) speech recognition on loopback (`127.0.0.1`).
- **Simulation notice:** No actual emergency services are connected, no real ambulances are dispatched, and no real traffic signals are controlled.

**Explore emergency dispatch decisions on a city map.** Compare two responses to the same fictional incident, watch a signal corridor form and follow the ambulance through hospital handoff. The simulator supports central San Francisco and a bounded Madurai urban extract.

> **Educational simulation only.** Use synthetic reports. All vehicles, patients, facilities, availability, signals and traffic conditions are simulated. This application cannot contact emergency services, dispatch real vehicles, diagnose patients or control infrastructure.

![San Francisco guided mission with the selected route and paired estimates](screenshots/v1.4.0/demo/guided.png)

## Try a mission

1. Choose **Quick Demo** (**Demo** on phones) and select San Francisco or Madurai. Starting a preset discards the current run. The introduction can be dismissed, and the tour is always available again.
2. Review the collision report, incident location and ranked units. Scroll the mission panel to **Approve dispatch** or select **Run scenario** and confirm the proposed unit. Playback starts at 10× for the tour.
3. Pause or change speed in the footer. Follow the signal requests, arrival, eight simulated seconds on scene and transfer. **View analytics** opens the results. Try **Replay**, **Return live** or **Restart demo**.
4. To try typed intake in Madurai, open **New incident** and enter “அண்ணா நகர் அருகே கார் விபத்து. இரண்டு பேர் காயம்.” Check the place and count, confirm the incident, then approve the dispatch separately. Ambiguous locations need clarification.

![Madurai command center with fictional fleet](screenshots/v1.4.0/after/mdu-desktop.png)

[Phone layout](screenshots/v1.4.0/after/mdu-mobile.png) · [Demo picker](screenshots/v1.4.0/demo/mobile-tour.png) · [Typed Tamil](screenshots/v1.4.0/demo/tamil.png) · [Mission summary](screenshots/v1.4.0/demo/summary.png) · [Analytics](screenshots/v1.4.0/demo/anna-nagar.png)

## What the simulator tests

How do road closures, traffic load, unit availability, limited beds and competing priority requests affect simulated response time? Explore seven scenarios per city across **Command Center, Incidents, Fleet, Traffic Network, Hospitals, AI Agents, Analytics and Settings**.

- React, TypeScript and Vite power the interface. Canvas 2D draws local geography and live overlays. A dedicated Web Worker owns the clock, commands and replay. Vitest, Playwright and axe cover regression and browser checks.
- [Eight software agents](ARCHITECTURE.md) coordinate intake, assessment, fleet filtering, route search, dispatch ranking, signal priority, hospital transfer and analytics. Decision logic is deterministic. Local model suggestions are optional.
- A directed graph respects the extract’s travel directions and active closures. Heap-based Dijkstra search uses travel seconds plus signal penalties. Offline, busy and under-equipped units are excluded. The engine sorts reachable candidates by forecast priority ETA. Operator approval starts the selected unit and its paired comparison.
- The clock advances in one-second steps. A simulated corridor handles conflicting approaches and restores normal timing. A reachable, capable hospital with capacity is selected by route cost. Handoff releases the unit.
- Each city loads its own road and land files. Switching requires confirmation and clears the previous simulation. Export JSON or CSV before switching or refreshing. The last successfully loaded city and preferences persist when storage is available.

## Architecture

```mermaid
flowchart LR
  UI[React controls] -->|commands| W[Dedicated worker]
  W -->|snapshots| UI
  UI --> Map[Canvas base and moving overlay]
  Data[Local OSM graph] --> W
  Data --> Map
  W --> Intake --> Assessment --> Fleet --> Routing --> Ranking
  Ranking --> Approval --> Corridor --> Hospital --> Analytics
  UI --> Console[Call console and review]
  Console -. local extraction .-> Ollama
  Console -. optional local speech .-> Voice[Whisper and eSpeak]
  Console -->|confirmed facts| W
```

[Agent pipeline, intake, routing, signals, transfer and operating modes](ARCHITECTURE.md)

## Measured simulation results

Seconds from dispatch, with the same starting unit and seed within each pair. Standard and optimized times end at the incident. Mission time ends at hospital handoff for the priority run. Differences reflect both routing and signal assumptions. These are deterministic examples on fictional workloads, with no field validation.

| Seed 42 example | Unit | Standard | Optimized | Difference | Mission |
|---|---|---:|---:|---:|---:|
| San Francisco collision | AMB-12 | 265 | 212 | 53 | 388 |
| Madurai temple collision | MDU-01 | 247 | 191 | 56 | 613 |
| Separate Tamil Anna Nagar report | MDU-04 | 375 | 243 | 132 | 321 |

[All 18 benchmark pairs](SIMULATION.md) include ties and simultaneous incidents. [Anna Nagar evidence](screenshots/v1.4.0/demo/verification.json) shows why the standard comparison may outlast the actual simulated mission.

## Language and speech

**Public simulation** runs as static files. No backend, account, API key or payment is required. Deterministic rules parse supported English, Tamil, Romanized Tamil and mixed reports. Spelling variants, unfamiliar places, ambiguity and paraphrases can prevent a match. Local services are disabled on public origins.

**Local AI** adds optional Qwen3 4B extraction through Ollama and optional Whisper Base input. Zod validates structured output. Evidence and agreement checks can reject model suggestions. The console labels validated inference, rule processing and fallback. An operator always reviews the facts. The simulation itself uses the same engine in either mode.

| Documented synthetic evaluation | Raw Qwen | Rules | Assisted pipeline |
|---|---:|---:|---:|
| SF exact type, place and count, single reports for raw model, all cases for final fields | 12/24 | 25/32 | 25/32 |
| Madurai exact location including unknowns | 17/24 | 23/24 | 23/24 |

The SF raw and final denominators differ because final cases include conversations. Neither holdout demonstrated higher final accuracy with model assistance. Tamil speech was unreliable in synthetic tests. Use typed Tamil. See [AI evaluation](AI_EVALUATION.md) for validation, timings, speech limits and test design.

## Run locally

Use Node.js 24 and npm. From a checkout at the project root run

```sh
npm ci
npm run dev
```

Open [the development server](http://127.0.0.1:5173). For a production preview and local checks run

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

Open [the preview](http://127.0.0.1:4173). The static build is in `dist/`. After loading a city, simulation and typed intake work without connectivity. Refresh and first access to another city need the files again. There is no installed offline cache.

### Optional local services

Use only preinstalled local models. On the documented Windows setup run each required helper in its own PowerShell terminal if it is not already running.

```powershell
pwsh -NoProfile -File scripts/start-ollama.ps1
pwsh -NoProfile -File scripts/voice-local.ps1
```

See [Ollama setup](AI_SETUP.md) for the portable installation path and [voice setup](VOICE_SETUP.md) for the Python environment and cached model. In Settings enable local Ollama, test the connection and select `qwen3:4b`. For speech, check Whisper, choose Local Whisper in New incident, select a language, record and stop, then edit before analysis. Browser recognition may send audio online. Leave it off for local processing. Never expose helper ports to a network.

## Scope and attribution

The graph covers bounded extracts. Place references snap to junctions and may be hundreds of meters away. Congestion is synthetic and civilian motion illustrative. The simulator omits real queues, clinical triage and live hospital capacity. Each run allows 12 reports, 100 closure entries and four simulated hours. The canvas may omit crowded labels. Automated checks do not establish full accessibility.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), via [BBBike](https://download.bbbike.org/osm/bbbike/SanFrancisco/) and [Geofabrik](https://download.geofabrik.de/asia/india/southern-zone.html). Derived databases are available under [ODbL 1.0](public/licenses/ODbL-1.0.txt). See [data and transformations](DATA.md), [Madurai sources](MADURAI.md) and [third-party notices](THIRD_PARTY_NOTICES.md). The [MIT License](LICENSE) covers original ResQ Neural source code. Map databases and third-party components retain their separate licenses. See [third-party notices](THIRD_PARTY_NOTICES.md).

[Verification](RELEASE_CHECKLIST.md) · [Deployment](DEPLOYMENT.md) · [Project overview](portfolio/PROJECT_DESCRIPTION.md) · [Demo scripts](portfolio/DEMO_SCRIPT.md) · [Change history](CHANGELOG.md) · [Progress](PROGRESS.md)
