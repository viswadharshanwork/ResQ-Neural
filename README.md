# ResQ Neural · v1.3.0 · San Francisco and Madurai

A local, map-first emergency response simulator for studying dispatch decisions and signal priority. **Educational use only.** It cannot contact emergency services, issue real assignments, provide a diagnosis or operate traffic infrastructure. Use synthetic reports.

Choose **San Francisco, USA** or **Madurai, India** in the header or Settings. The browser remembers the last successfully loaded city. Confirming a switch clears the current incidents, replay and results. Export first if you need them. Cancelling keeps the active run.

![Madurai command center](screenshots/v1.3.0/mdu/1440-command-center.png)

## Try Madurai

1. Select **Madurai, India**. The Temple road collision uses fictional unit MDU-01 on a mapped street near Meenakshi Amman Temple. Select **10×** and approve dispatch to watch the full 613-second simulation.
2. For a separate example choose **New incident**. Type “மாட்டுத்தாவணி அருகே கார் விபத்து நடந்துள்ளது. இரண்டு பேர் காயமடைந்துள்ளனர். ஆம்புலன்ஸ் தேவை.” or “Mattuthavani pakkathula car accident aayiduchu. Rendu peru injured.”
3. Check the suggested location, collision and two people. Confirm the incident, then approve the simulation separately. Ambiguous locations need clarification. Use typed Tamil for reliable review. [Coverage and access offsets](MADURAI.md) · [Live local model results](AI_EVALUATION.md#madurai-location-evaluation)

## Run on Windows

Tested on Windows with Node.js 24.15 and Chrome. From PowerShell in this folder, use the following for a fresh checkout.

```powershell
npm.cmd ci
npm.cmd run dev
```

Open [localhost](http://127.0.0.1:5173). With dependencies present, only the second command is needed. You can also double-click **start.cmd**. Stop the terminal with Ctrl+C. No environment file, cloud service, API key or tile server is required. Initial dependency installation needs npm connectivity. The static assets and simulation run locally after installation.

## San Francisco demonstration

1. Open the road traffic accident. Read the submitted report by expanding the affected count. Open the ranking explanation to see excluded units. Compare planned times and distances by expanding Response time.
2. Select 10× and **Approve dispatch**. Follow AMB-12. Pause, inspect Traffic Network, then resume. The default response is 212 simulated seconds. The transfer ends at second 388. The paired baseline runs concurrently.
3. In **AI Agents**, search for “priority” to inspect requests, direction grants and restoration. **Analytics** exports measured response records as CSV or as JSON with the event history. Select **Run benchmarks** and approve the batch for all seven seeded fixtures.
4. Choose **Replay** or drag the timeline to inspect earlier state. Select **Return live** to restore the last operational snapshot. The bar represents recorded history. Replay is session-only.
5. Use the map scenario menu for road closures, hospital constraints and multiple incidents. Switch calls with the incident selector in Mission control. Each assignment needs approval. Use the map layers and mouse wheel, or focus the map and use arrow keys and +/−. On a phone scroll past the map to inspect the full panel.
6. For a custom call, click the map or choose **New incident**. Try “Collision at Union Square. Two people affected. Ambulance requested.” Choose a listed location if a report needs clarification. A new report joins the current exercise. Settings exports a fresh-start scenario of the reports, current restrictions, free capacity and availability. Import restarts from the scenario starting positions. Export results separately for recorded decisions.

## Working with the updated console

- Drag the desktop divider or focus it and use the left and right arrows. Double-click or press Home to reset its width. Collapse Mission control on smaller screens to see more of the map.
- Use **Fit active route** to frame the remaining path. During dispatch, **Follow ambulance** tracks the vehicle. Toggle it off to return to the saved view. Pan or zoom to take manual control. Turn off **Automatic route framing** in Settings to keep the camera under manual control.
- In **Traffic Network**, turn off **Show unrelated signals** to isolate the corridor. Zoom in for directional labels. Normal traffic alternates between axes. A priority request still has to clear the intersection before a grant.
- Expand **Mission measurements** to inspect the two legs and total. The response comparison stops at the incident. The mission duration also includes the scene hold and transfer.
- In **AI Agents**, select a stage to inspect its dependency and filter the event history. In **Analytics**, hover or focus a bar for details. Both workspaces expand alongside the map.
- **Incidents**, **Fleet** and **Hospitals** link records to the map. Vehicle availability and synthetic capacity changes affect subsequent dispatch and transfer decisions.

## Emergency Call Console in San Francisco

Choose **New incident**. Try “Jones Street pakkathula accident aayiduchu. Rendu peru injured.” Click **Analyze report**. The console should show a collision and two affected people, then ask for an intersection. Reply “Jones and Ellis Street.” Check the structured details, correct them if needed and select **Confirm incident**. The recommendation appears for operator review. Dispatch still requires its own approval.

- The console accepts up to ten synthetic turns of 500 characters each. It keeps the original text in session memory. If the count is genuinely unavailable, select **Count unknown**. Only listed places and valid map junctions can be confirmed.
- Offline rules run by default. Optional local Ollama discovery and extraction require a compatible installed model. Qwen3 4B Q4_K_M was tested locally on an test GPU. The console matched 25 of 32 held-out cases with or without local AI. Keep fallback on and check all fields. See [AI setup](AI_SETUP.md) and [measured evaluation](AI_EVALUATION.md).
- **Typing only** is the default. Optional Whisper and eSpeak NG run locally through a separate helper. The alternative browser recognizer may send audio online and asks before starting. Use typed Tamil because recognition performed poorly. See [voice setup](VOICE_SETUP.md).

![Incident review](screenshots/v1.2.0/review.png)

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
node scripts/refinement.mjs
node scripts/capture.mjs
node scripts/intake.mjs
node scripts/city-layout.mjs
node scripts/city-workflow.mjs
```

Chrome must be installed. The two city scripts target the loopback preview on port 4173 and replace [city evidence](screenshots/v1.3.0/). Older scripts refresh [v1.2.0 screenshots](screenshots/v1.2.0/) and compare the benchmark download with the saved v1.1.0 results. Run them in a separate checkout to preserve your release images. The 68 automated tests cover fourteen scenarios, clocks, replay, model validation and fallback, unreachable routes, operator changes, measurements and signal states. See the [verification record](PROGRESS.md) and [release notes with visual comparisons](CHANGELOG.md). Vite can report non-blocking dependency annotation warnings in Zod.

## Static release

The Vite build produces **dist/**. Serve it at the site root over HTTP. Keep the two root JSON files, the madurai folder, licenses, worker and asset chunks together. The included Vercel configuration uses npm and the Vite output directory. The public build uses offline intake and requires no hosted backend. Local model and voice endpoints are restricted to loopback pages. Free hosting depends on the account and intended use under [Vercel Hobby](https://vercel.com/docs/plans/hobby) and its [fair use guidelines](https://vercel.com/docs/limits/fair-use-guidelines). The repository has local milestone commits. Publishing and deployment require separate authorization.

## Scope and evidence

The prototype covers central San Francisco and a bounded Madurai extract. Each city loads its two static files on selection. The loaded simulation works offline. Reloading or switching requires access to the local server or hosted files. There is no installed offline cache. It uses a finite location vocabulary, map junctions, synthetic resources, fixed per-edge congestion and simplified intersection behavior. Civilian motion is illustrative. Real queues, driver behavior, clinical decisions and actual hospital capacity are outside the model. The demo supports up to 12 reports, 100 directed closure entries and four simulated hours per run. The map uses local Canvas layers. Labels can be omitted when crowded. Preferences are saved locally. Reloading clears mission history.

- [Design research](RESEARCH.md) · [Delivery plan](DEVELOPMENT_PLAN.md) · [Architecture](ARCHITECTURE.md) · [Milestones](PROGRESS.md)
- [Algorithms and measured scenarios](SIMULATION.md) · [Data sources](DATA.md) · [Licenses and notices](THIRD_PARTY_NOTICES.md)
- [San Francisco screenshots](screenshots/v1.3.0/sf/) · [Madurai screenshots](screenshots/v1.3.0/mdu/) · [Tamil review through replay](screenshots/v1.3.0/workflow/)
