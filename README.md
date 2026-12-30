# ResQ Neural

A local, map-first emergency response simulator for studying dispatch decisions and signal priority. **Educational use only.** It cannot contact emergency services, issue real assignments, provide a diagnosis or operate traffic infrastructure. Use synthetic reports.

![San Francisco command center](screenshots/1440x900.png)

## Run on Windows

Tested on Windows with Node.js 24.15 and Chrome. From PowerShell in this folder, use the following for a fresh checkout.

```powershell
npm.cmd ci
npm.cmd run dev
```

Open [localhost](http://127.0.0.1:5173). With dependencies present, only the second command is needed. You can also double-click **start.cmd**. Stop the terminal with Ctrl+C. No environment file, cloud service, API key or tile server is required. Initial dependency installation needs npm connectivity. The static assets and simulation run locally after installation.

## Demonstration

1. Open the road traffic accident. Read the submitted report by expanding the affected count. Open the ranking explanation to see excluded units. Compare planned times and distances by expanding Response time.
2. Select 10× and **Approve dispatch**. Follow AMB-12. Pause, inspect Traffic Network, then resume. The default response is 212 simulated seconds. The transfer ends at second 388. The paired baseline runs concurrently.
3. In **AI Agents**, search for “priority” to inspect requests, direction grants and restoration. **Analytics** exports measured response records as CSV or as JSON with the event history. Select **Run benchmarks** and approve the batch for all seven seeded fixtures.
4. Choose **Replay** or drag the timeline to inspect earlier state. Select **Return live** to restore the last operational snapshot. The bar represents recorded history. Replay is session-only.
5. Use the map scenario menu for road closures, hospital constraints and multiple incidents. Switch calls with the incident selector in Mission control. Each assignment needs approval. Use the map layers and mouse wheel, or focus the map and use arrow keys and +/−. On a phone scroll past the map to inspect the full panel.
6. For a custom call, click the map or choose **New incident**. Try “Collision at Union Square. Two people affected. Ambulance requested.” Choose a listed location if a report needs clarification. A new report joins the current exercise. Settings exports a fresh-start scenario of the reports, current restrictions, free capacity and availability. Import restarts from the scenario starting positions. Export results separately for recorded decisions.

## Optional assistance

Settings can enable an already installed Ollama model on the local loopback endpoint at port 11434. Enter its installed name and use a new synthetic report. The browser must permit the local connection. A strict schema and matching category, service, location and count gate the advisory text. Missing essential inputs go through deterministic clarification first. An invalid or unavailable model falls back to local rules. Model prose requires operator review. Routing, resource constraints and approval remain in code. Voice input appears on browsers exposing webkitSpeechRecognition and may use the browser's online speech service. No audio is saved by the application.

## Verification

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd run build
npm.cmd run preview
```

With the preview running, use another PowerShell window in the same folder.

```powershell
$env:RESQ_URL = 'http://127.0.0.1:4173'
npm.cmd run qa
node scripts/accessibility.mjs
```

Chrome must be installed. QA refreshes screenshots. The initial 25 Vitest checks cover all scenarios, clocks and replay, parsing and injection attempts, unavailable resources, disconnected graphs, operator detours, cancellation, immediate arrival, simultaneous priority and model validation/failure. The end-to-end run exercises typed intake through replay and export, controls, approval, rejection, cancellation and import. Automated axe WCAG A/AA checks covered eight workspaces and the report dialog. The final production run reached its approval control in 1.63 s on the development machine. Each tested size had zero measured horizontal overflow on the body, workspace, sidebar, header and playback strip. Timing depends on local hardware. Browser checks used desktop Chrome with resized viewports. Live speech recognition and a real Ollama server were unverified. Vite can report harmless dependency annotation warnings in Zod.

## Static release

The Vite build produces **dist/**. Serve it at the site root over HTTP. Keep both data files, licenses, worker and asset chunks together. The included Vercel configuration uses npm and the Vite output directory. The app requires no hosted backend. Free hosting depends on the account and intended use under [Vercel Hobby](https://vercel.com/docs/plans/hobby) and its [fair use guidelines](https://vercel.com/docs/limits/fair-use-guidelines). The repository has local milestone commits. Publishing and deployment require separate authorization.

## Scope and evidence

The prototype covers central San Francisco. It uses a finite location vocabulary, map junctions, synthetic resources, fixed per-edge congestion and simplified intersection behavior. Civilian motion is illustrative. Real queues, driver behavior, clinical decisions and actual hospital capacity are outside the model. The demo supports up to 12 reports, 100 directed closure entries and four simulated hours per run. The map uses local Canvas layers. Labels can be omitted when crowded. Preferences are saved locally. Reloading clears mission history.

- [Design research](RESEARCH.md) · [Delivery plan](DEVELOPMENT_PLAN.md) · [Architecture](ARCHITECTURE.md) · [Milestones](PROGRESS.md)
- [Algorithms and measured scenarios](SIMULATION.md) · [Data sources](DATA.md) · [Licenses and notices](THIRD_PARTY_NOTICES.md)
- [1920×1080](screenshots/1920x1080.png) · [1440×900](screenshots/1440x900.png) · [1366×768](screenshots/1366x768.png) · [Tablet](screenshots/768x1024.png) · [Phone](screenshots/390x844.png)
- [Active response](screenshots/response.png) · [Measured analytics](screenshots/analytics.png)
