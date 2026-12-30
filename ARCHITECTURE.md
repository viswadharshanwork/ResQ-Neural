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
