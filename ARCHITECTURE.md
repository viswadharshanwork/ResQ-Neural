# ResQ Neural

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

The worker owns time, missions and replay. A typed message boundary keeps the renderer free of operational writes. Pure graph and traffic functions run without browser APIs for regression tests. Small local preferences use browser storage. Caller text is synthetic and session-scoped. Model data is advisory. No telephony, dispatch or traffic endpoints.

Use local metric coordinates and Canvas 2D for the bounded city extract. This avoids a WebGL requirement, basemap keys, tile requests and server infrastructure. React handles selection, forms and accessible companion lists.

## v1.1.0 data flow

- **Mission records.** The engine records creation, dispatch, arrival, transfer start and closure on its integer clock. Movement records completed directed edges across detours. The mission panel, lifecycle, analysis and exports read the same snapshot. `metrics.ts` calculates distances, combined waits, distinct granted intersections and elapsed stages. The closure timestamp freezes a finished or cancelled mission even as other calls progress.
- **Signal display.** The coordinator exposes the owning incident and the IDs waiting for a conflicting axis. Cancellation removes the affected request. The engine records recent release times for a five-second highlight. `signals.ts` derives the visible state from real controller transitions and the normal phase. Neither the highlight nor the label filter affects vehicle movement.
- **Map.** The lower canvas caches the projected ground layer with a 116 px margin for short translations. Zoom, layer or size changes invalidate that cache. The overlay handles vehicles, routes, signals, labels and hit targets. Route geometry and marker bounds reserve screen space before lower-priority labels. A manual camera action cancels tracking. Automatic framing responds to layout and mission changes. Reduced motion skips the camera tween.
- **Orchestration.** The worker publishes event results, inputs, outputs and wall-clock timings. A stage shows its latest recorded outcome. The history can be filtered without changing the log. The timing of a controller update can cover a batch of intersections. Near-instant events can measure below 0.01 ms. These timings are separate from simulated seconds. Parser and routing work execute locally. Only explicitly enabled assistance can request model output.
- **Validation.** The UI checks imported JSON, graph references and reports before reset. The worker checks them again before replacing its engine. Operational mutations go through the engine, which validates assignment and capacity. Replay is read-only. Browser preferences retain supported values in the existing `resq1` key. Camera, selection and panel changes stay out of the command journal.

## v1.2.0 intake boundary

1. The console holds editable input and the accepted turns in memory. Voice capture is optional and independent of the language model. Recording uses an explicit start action. Stop releases media tracks. Closing or clearing aborts pending browser operations. Local speech timing measures server decoding and inference. Browser speech timing covers the recording session through completion.
2. The local parser identifies reported facts, missing values, clashes and location hints. Each model request uses a fixed multilingual instruction and examples, an enumerated vocabulary and only the current caller turn. The app sends neither parser predictions nor prior turns. In tests a callback captures typed generations and timing before agreement checks, allowing rejected proposals to be scored separately. The browser enforces the response schema and checks quoted evidence against the caller's words. An additional recognized paraphrase may supply a category. Place, service and count must agree with deterministic checks. The model cannot emit executable tool calls, advice, coordinates, routing operations or approval commands through this schema.
3. The application merges turns, flags disagreements and generates a localized clarification from unresolved fields. A correction can replace a prior fact. The current structured form is editable. Its summary is display text only. New analysis regenerates the review from accepted turns, so apply final manual edits after the last turn. Retrying replaces the last analyzed turn. Abandoned conversations never enter the simulation journal.
4. The explicit confirmation sends a bounded submission with a session identifier. The worker validates the schema, checks for duplicate submission and re-parses canonical English scenario text through the original intake rules. Only this validated report reaches Assessment. Screens and history entries identify fallback, real inference if validated and reported transcription timings. Inference time excludes discovery. A failed attempt may only have total intake time. The worker timestamps accepted turn history at incident creation. No hidden reasoning is recorded.
5. The worker remains the sole authority for simulation time, ranking, routing, signal control, transfer and replay. Scenario export uses canonical reviewed text so older imports remain compatible. Raw audio stays out of storage and downloads. Original submitted text and edited speech are session data. Result exports include event metadata. Use synthetic data only.

The intake vocabulary is finite. Content checks can miss paraphrases. The important controls are restricted data types, deterministic eligibility, mandatory operator review and the separate dispatch action. The static build has no server credentials or generic proxy.

## City isolation in 1.3.0

The [city registry](src/scenarios.ts) supplies resource and incident nodes, optional aliases and district anchors, extent, framing, speeds, driving side, capacity, load, signal cycle and asset paths. A graph carries its city. Both worker and UI construct graphs using the same road records and registry ID. Each worker runs a single city. Landmark metadata ships with the application. [Dataset loading](src/dataset.ts) defers road and land fetches to the selected city and checks indices, geometry and synthetic resource references.

The shell keys the simulation by city and retry attempt. Confirmation terminates the old worker, cancels pending loads and resets the journal, local calls, settings forms and camera. A rejected switch continues the active worker. A failed load offers retry or another city. The preference key resq-city changes after a successful first snapshot. Shared presentation and provider preferences remain in resq1. No missions persist across reloads. City and dataset checks reject incompatible scenarios before engine reset. Legacy imports resolve to sf-261226.

For a third city add a reviewed dataset and entry, unique unit identifiers, city landmarks, traffic parameters, scenarios and a benchmark fixture. The current schema uses seven fleet slots, four facilities and seven scenario templates plus custom intake. Keep that shape or update the configuration schema and corresponding UI controls. Validate feature attachments and conflict timing for each new network.

## Release 1.4.0

The opening diagram shows the system boundary. The six views below expand it. A first-visit prompt and the header demo picker both lead into the normal engine. Same-city restart reuses loaded data and resets the worker. A different city creates a fresh component tree and worker. The in-app confirmation keeps the current selection until acceptance, including after handoff. Unmount aborts loading and terminates the prior worker.

### Eight software agents

```mermaid
flowchart LR
  I[1 Emergency intake] --> A[2 Incident assessment]
  A --> F[3 Fleet availability]
  F --> R[4 Route intelligence]
  R --> D[5 Dispatch ranking]
  D --> O{Operator approves?}
  O -->|Yes| C[6 Green corridor]
  C --> H[7 Hospital coordination]
  H -->|Transfer requests| C
  H --> M[8 Analytics]
  O -->|Reject| M
  C -->|Progress and waits| M
```

These are roles in a shared deterministic state machine. Agent activity is logged throughout a mission. Analytics reads snapshots and reports both estimates and observations. Each of the first five roles can finish before the operator starts playback.

### Emergency reports

```mermaid
flowchart TD
  T[Typed turn] --> E[Rule extraction and city matches]
  V[Optional local speech] --> U[Editable transcript] --> E
  E --> Q{Local model enabled?}
  Q -->|No| C[Merge facts and corrections]
  Q -->|Yes| L[Ollama structured proposal]
  L --> Z{Schema and evidence agree?}
  Z -->|Yes| C
  Z -->|No or timeout| B{Fallback allowed?}
  B -->|Yes| C
  B -->|No| X[Retry or choose rules]
  C --> N{Missing or conflicting facts?}
  N -->|Clarify| T
  N -->|Review| O[Operator edits and confirms]
  O --> W[Worker validates submission and checks duplicate ID]
  W --> I[Canonical intake and ranking]
  P[Preset synthetic text] --> I
```

The report acknowledgement includes its snapshot so selecting the new ID and reading the incident list happen together. A confirmed incident still requires dispatch approval.

### Ambulance selection and routing

```mermaid
flowchart TD
  A[City fleet] --> B[Filter offline, busy and insufficient capability]
  B --> C[Skip closed directed edges]
  C --> D[Heap Dijkstra with priority weights]
  C --> E[Heap Dijkstra with standard weights]
  D --> F{Both paths exist?}
  E --> F
  F -->|No| G[Exclude unit]
  F -->|Yes| H[Forecast priority ETA with isolated signals]
  H --> I[Rank by ETA]
  I --> J[Operator selects unit]
  J --> K{Revision and eligibility current?}
  K -->|Yes| L[Start paired vehicles]
  K -->|No| I
```

### Simulated traffic priority

```mermaid
flowchart TD
  A[Current edge within ten seconds of a signal] --> B[Group requests by junction]
  B --> C[Keep requesting owner or choose first request]
  C --> D{Axis change?}
  D -->|Yes| E[Two seconds clearance]
  D -->|No| F[Continue phase timer]
  E --> G[Grant axis and queue conflicting approaches]
  F --> G
  G --> H{Requests remain?}
  H -->|Yes| B
  H -->|No| I[Recovery clearance] --> J[Restore normal cycle]
  S[Standard comparison] --> N[Normal seeded phase only]
```

### Hospital transfer

```mermaid
stateDiagram-v2
  [*] --> Review
  Review --> Rejected
  Review --> Responding: Approved
  Responding --> OnScene: Arrived
  OnScene --> Check: Eight simulated seconds
  Check --> Hold: No eligible route or capacity
  Hold --> Check: Retry
  Check --> Transfer: Reserve capacity by route ETA
  Transfer --> Complete: Handoff and release
  Responding --> Cancelled
  OnScene --> Cancelled
  Hold --> Cancelled
  Transfer --> Cancelled: Return reserved capacity
  Complete --> [*]
```

Mission duration freezes at closure. The standard response and signal recovery may continue before automatic pause. Seeking rebuilds the engine from the initial configuration and recorded commands. Returning live restores the saved engine paused.

### Public and local modes

```mermaid
flowchart LR
  A[Static Vite client] --> B{Loopback hostname?}
  B -->|No| P[Public typed intake]
  P --> R[Deterministic rules]
  B -->|Yes| S[Local preferences]
  S --> R
  S -->|Explicit opt-in| O[Qwen3 via Ollama]
  S -->|Explicit recording| W[Whisper helper]
  W --> T[Editable text] --> R
  O --> V[Validate and review]
  R --> V
  V --> E[Same simulation worker]
```

The public host can further restrict connections with a same-origin content security policy. On loopback the optional browser recognizer may involve a remote provider. The Whisper status check asks the existing transcription endpoint for its allowed methods, without microphone input. This tests reachability only.

### Rendering

The road layer retains its overscan cache. The overlay computes candidate street positions and a conservative set of potentially visible illustrative vehicles when the camera, size, graph or seed changes. Full edge arc length bounds each vehicle’s reach. Moving symbols, paths and collision reservations still update during animation. Initial speed travels with worker initialization, avoiding an immediate redundant snapshot. No road simplification or change to the simulation tick was needed.
