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
  Intake -. optional .-> Ollama
```

The worker owns time, missions and replay. A typed message boundary keeps the renderer free of operational writes. Pure graph and traffic functions run without browser APIs for regression tests. Small local preferences use browser storage. Caller text is synthetic and session-scoped. Model data is advisory. No telephony, dispatch or traffic endpoints.

Use local metric coordinates and Canvas 2D for the bounded city extract. This avoids a WebGL requirement, basemap keys, tile requests and server infrastructure. React handles selection, forms and accessible companion lists.

## v1.1.0 data flow

- **Mission records.** The engine records creation, dispatch, arrival, transfer start and closure on its integer clock. Movement records completed directed edges across detours. The mission panel, lifecycle, analysis and exports read the same snapshot. `metrics.ts` calculates distances, combined waits, distinct granted intersections and elapsed stages. The closure timestamp freezes a finished or cancelled mission even as other calls progress.
- **Signal display.** The coordinator exposes the owning incident and the IDs waiting for a conflicting axis. Cancellation removes the affected request. The engine records recent release times for a five-second highlight. `signals.ts` derives the visible state from real controller transitions and the normal phase. Neither the highlight nor the label filter affects vehicle movement.
- **Map.** The lower canvas caches the projected ground layer with a 116 px margin for short translations. Zoom, layer or size changes invalidate that cache. The overlay handles vehicles, routes, signals, labels and hit targets. Route geometry and marker bounds reserve screen space before lower-priority labels. A manual camera action cancels tracking. Automatic framing responds to layout and mission changes. Reduced motion skips the camera tween.
- **Orchestration.** The worker publishes event results, inputs, outputs and wall-clock timings. A stage shows its latest recorded outcome. The history can be filtered without changing the log. The timing of a controller update can cover a batch of intersections. Near-instant events can measure below 0.01 ms. These timings are separate from simulated seconds. Parser and routing work execute locally. Only explicitly enabled assistance can request model output.
- **Validation.** The UI checks imported JSON, graph references and reports before reset. The worker checks them again before replacing its engine. Operational mutations go through the engine, which validates assignment and capacity. Replay is read-only. Browser preferences retain supported values in the existing `resq1` key. Camera, selection and panel changes stay out of the command journal.
