# ResQ Neural

## Short description

A two-city emergency response simulator that lets an operator compare ambulance routes, follow simulated signal priority and inspect every stage of a fictional mission. It runs as a static web app with optional local language and speech models.

## Technical overview

I built a React and TypeScript command center for bounded OpenStreetMap extracts of San Francisco and Madurai. A Web Worker advances an integer simulation clock and records operator decisions for replay. Eight software agents share responsibility for intake, assessment, fleet filtering, routing, ranking, signal priority, hospital selection and analytics. Canvas renders the map separately from the simulation.

The system compares two runs of the same unit from the same start. A binary heap supports Dijkstra search over directed edges. Traffic, lights, hospitals and unit availability are synthetic. In the Anna Nagar regression, the simulator recorded 375 seconds for the standard response and 243 seconds for the priority response. The unit reached the hospital after 321 seconds. The slower comparison continued independently.

A multilingual intake console handles English, Tamil, Romanized Tamil and mixed reports within a limited vocabulary. Optional local Qwen3 4B suggestions pass schema and evidence checks before review. Operators must confirm the report and approve dispatch separately. Local Whisper Base struggled with synthetic Tamil, so typed Tamil remains available.

[Evidence and limitations](../RELEASE_CHECKLIST.md) · [Architecture](../ARCHITECTURE.md) · [Screenshots](../screenshots/v1.4.0/demo/)
