# Simulation and benchmark

The clock advances integer seconds in a dedicated worker. A wall-clock accumulator multiplies elapsed time by the chosen playback rate. Pausing stops advancement. The renderer interpolates between snapshots. Decisions, rerouting and signal timing use worker ticks. The command journal records accepted reports, approvals, closures, capacity edits, cancellations and fleet changes. Seeking rebuilds the initial configuration and replays timestamped commands in submission order. Replaying uses stored extraction results. Wall-time profiling can differ on replay.

## Model

1. Intake accepts one supported place or junction and a recognizable event. Missing counts remain unknown. Assessment labels fire or a count reaching the configured threshold as requiring an advanced unit. The default threshold is two. These are illustrative fleet constraints. A dispatcher reviews the report before any assignment.
2. The eligibility stage removes offline, assigned and unsuitable units. Graph construction splits polylines at shared points. Binary-heap Dijkstra skips closed edges and minimizes integer travel time plus an expected signal cost. Speed is by road class, 7–23 m/s before congestion. A seeded edge factor multiplies scenario load and caps the reduction at 83%. The cost of an edge is the ceiling of meters divided by effective m/s. Route search adds one second at priority signals and one eighth cycle for standard signals. Candidate ranking runs the priority route forward with isolated signals. The active ETA sums remaining edge times, so queued delays can change it.
3. Normal cycles alternate east/west and north/south with two seconds of clearance in each half. The default period is 40 seconds. A priority approach requests a signal up to ten seconds before reaching it. The current owner retains its axis, opposing requests wait, switching includes a two-second stop and release returns through clearance. Approval reserves a unit and invalidates pending rankings. Operator reroute tries to avoid the next unentered edge. A closure recalculates both routes from the next reachable junction. A vehicle already on an edge can finish it. Reopen disconnected segments to recover.
4. Standard and optimized response runs share origin, destination, start second, closures, speed field and seed. The normal-cycle vehicle runs independently, without competing for the unit. Only the optimized fleet requests priority. The paired endpoint is scene arrival. Saved seconds equal standard minus optimized. Percent uses the standard time as denominator. During travel, estimates assume no future edits or competing requests. Manual route choices change the treatment. Arrival, wait, distance and intersections are counted as the worker runs.
5. After an eight-second synthetic scene hold, the fastest reachable eligible hospital with a free space is reserved. One facility accepts standard missions only. A capacity hold can be cleared by editing free spaces and resuming. Transfer completion releases the ambulance. Capacity remains consumed until edited or reset. Review and travel are separate. The simulator pauses when operations finish or the four-hour exercise boundary is reached.

## Measured examples

Run **Analytics → Run benchmarks**, approve the batch and export the JSON. The worker creates isolated engines and approves the top-ranked units in incident order at second zero. Times below are simulated seconds. Each pair lists standard first and optimized second. Distance is rounded to meters.

|Scenario|Seed|Unit|Time|Signal wait|Distance|Priority count|Invariant|
|---|---:|---|---:|---:|---:|---:|---|
|Road traffic accident|42|AMB-12|265 / 212|53 / 0|2058 / 2058|5|Operator approval precedes travel|
|Simultaneous, first|23|AMB-12|237 / 219|17 / 0|1853 / 1853|4|Independent assignment|
|Simultaneous, second|23|AMB-09|103 / 103|0 / 0|878 / 878|1|Different unit|
|Heavy congestion|51|AMB-12|325 / 316|9 / 0|1953 / 1953|3|98% load setting|
|Nearest unavailable|42|AMB-24|310 / 236|66 / 0|2113 / 2110|7|AMB-12 excluded|
|Road closure|42|AMB-12|265 / 218|47 / 0|2062 / 2062|5|Forward segment closes at 12s|
|Limited capacity|62|AMB-12|252 / 220|32 / 0|1850 / 1850|4|Only Mission Health open|
|Conflict, first|42|AMB-07|14 / 14|0 / 0|104 / 104|1|Shared signal 334|
|Conflict, second|42|AMB-12|26 / 20|6 / 0|146 / 146|1|Conflicting approach queues|

The conflict can resolve before the second ambulance reaches the line. Zero stopped seconds is consistent with an earlier queued request. For manual conflict reproduction, approve both calls while still near second zero. The benchmark always does this. These fixtures use idealized advance priority, static per-edge loads and no queue spillback. They measure the implemented model only. The saved time has no established predictive validity for real EMS.

## v1.1.0 regression check

The [v1.0.0 export](screenshots/v1.1.0/before/benchmarks.json) and [v1.1.0 export](screenshots/v1.1.0/after/benchmarks.json) match in every field across nine responses. Each time and wait pair shows standard / optimized seconds through scene arrival. Savings compare the two runs **within** a version. The update itself changed no response times. Both incidents appear separately for two-call scenarios.

| Scenario and call | Seed | v1.0.0 | v1.1.0 | Saved (s) | Reduction | Wait (s) | Outcome | Verified condition |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Road traffic accident | 42 | 265 / 212 | 265 / 212 | 53 | 20% | 53 / 0 | Complete | AMB-12 requires approval |
| Simultaneous incidents 1 | 23 | 237 / 219 | 237 / 219 | 18 | 7.6% | 17 / 0 | Complete | AMB-12 assigned |
| Simultaneous incidents 2 | 23 | 103 / 103 | 103 / 103 | 0 | 0% | 0 / 0 | Complete | AMB-09 assigned independently |
| Heavy congestion | 51 | 325 / 316 | 325 / 316 | 9 | 2.8% | 9 / 0 | Complete | Load 0.98 |
| Nearest unit unavailable | 42 | 310 / 236 | 310 / 236 | 74 | 23.9% | 66 / 0 | Complete | AMB-12 excluded, AMB-24 selected |
| Road closure | 42 | 265 / 218 | 265 / 218 | 47 | 17.7% | 47 / 0 | Complete | Forward closure at second 12 |
| Limited hospital capacity | 62 | 252 / 220 | 252 / 220 | 32 | 12.7% | 32 / 0 | Complete | Only Mission Health available |
| Conflicting priorities 1 | 42 | 14 / 14 | 14 / 14 | 0 | 0% | 0 / 0 | Complete | One owner at junction 334 |
| Conflicting priorities 2 | 42 | 26 / 20 | 26 / 20 | 6 | 23.1% | 6 / 0 | Complete | Opposing request queued |

### Reading a mission record

For the default scenario approved at 08:30:00, AMB-12 arrives at 08:33:32. The eight-second scene hold and 168-second transfer to North Medical finish at 08:36:28. Dispatch through vehicle release takes **388 seconds**. The standard comparison ends at the scene. Reduction is 53 ÷ 265 = 20% shorter response time.

The worker stores unrounded leg distances. Rounding each displayed measurement independently gives 2,058 m for response, 1,284 m for transfer and 3,343 m for the total. The optimized unit waits zero seconds at signals. It receives priority at five distinct intersections during response and eight across the full mission. Unique counts use the union across legs. A cancelled mission keeps only its observed progress. Missing arrival times are left blank in the export.

For compatibility, `meters`, `wait_s` and `prioritized` remain response-only fields. Use `response_m`, `transfer_m`, `mission_m`, `duration_s`, `total_wait_s` and `unique_priorities` for explicit scope. The `scene_at_s` and `hospital_at_s` values count seconds from the scenario start. Duration begins at dispatch.

## v1.2.0 comparison with v1.1.0

The new intake layer ends at operator confirmation. The [baseline](screenshots/v1.2.0/before/benchmarks.json) and [updated production export](screenshots/v1.2.0/after/benchmarks.json) have identical bytes. Every seed, distance, wait, priority count and scene response in the preceding table remains unchanged. In particular, the two simultaneous responses are 237 / 219 s and 103 / 103 s. Conflicting approaches yield 14 / 14 s and 26 / 20 s.

Two Chrome runs independently confirmed the full workflow. One used offline typed intake. The other used mixed Tamil and English, clarified the Jones and Ellis intersection and continued through visible fallback when Ollama was unavailable. Both measured 265 / 212 seconds through scene arrival and 388 seconds from dispatch to hospital release. Voice processing and model wall time are excluded from those measurements.

A third [Chrome workflow with local Qwen3](tests/browser-live.json) recorded three fallback turns and one validated correction for the confirmed incident. Operator approval, the 265 / 212 second comparison and the 388-second mission all matched. The full seven-scenario, nine-response export was also checked again after the prompt change.

## v1.3.0 city measurements

[San Francisco detailed export](tests/sf-benchmarks.json) · [Madurai detailed export](tests/mdu-benchmarks.json) · [Original browser baseline](screenshots/v1.3.0/before/benchmarks.json)

The two batches each run seven seeded scenarios and nine calls. All 18 calls completed. For San Francisco, **Export benchmarks** preserves the original fields and bytes. **Detailed JSON** includes city identifiers and transfer results. For Madurai, **Export benchmarks** includes the extended fields. The simulation starts both calls at second zero for paired scenarios. The comparison ends at scene arrival. Mission duration includes the optimized response, scene handling and transfer. Conflict counts represent scenario-wide queue log events repeated on each row. Avoid summing them across calls.

All Madurai cases use [the documented fleet, facilities and synthetic timing](MADURAI.md#synthetic-operations) unless overridden below. Times and waits are simulated seconds. Distances are metres. Paired columns show standard / optimized.

| Scenario | Seed | Response | Saved | Wait | Road distance | Transfer | Mission |
|---|---:|---:|---:|---:|---:|---:|---:|
| mdu-0 · Temple collision | 42 | 247 / 191 | 56 (22.7%) | 58 / 2 | 1394 / 1394 | 414 | 613 |
| mdu-1 · Temple | 23 | 266 / 220 | 46 (17.3%) | 47 / 2 | 1399 / 1394 | 423 | 651 |
| mdu-1 · Anna Nagar | 23 | 308 / 242 | 66 (21.4%) | 67 / 1 | 1548 / 1548 | 68 | 318 |
| mdu-2 · Peak traffic | 51 | 282 / 255 | 27 (9.6%) | 27 / 0 | 1394 / 1394 | 632 | 895 |
| mdu-3 · Closest offline | 42 | 445 / 413 | 32 (7.2%) | 32 / 0 | 2814 / 2814 | 414 | 835 |
| mdu-4 · Diversion | 42 | 797 / 645 | 152 (19.1%) | 157 / 5 | 4620 / 4620 | 414 | 1067 |
| mdu-5 · Limited beds | 62 | 227 / 211 | 16 (7.0%) | 18 / 2 | 1409 / 1409 | 620 | 839 |
| mdu-6 · Palmal first | 42 | 8 / 8 | 0 (0%) | 0 / 0 | 33 / 33 | 438 | 454 |
| mdu-6 · Palmal second | 42 | 20 / 11 | 9 (45%) | 11 / 2 | 30 / 30 | 436 | 455 |

- mdu-0 exercises a collision with two affected people near Meenakshi Amman Temple and dispatch of MDU-01. mdu-1 adds a simultaneous fall near Anna Nagar and must assign different units.
- mdu-2 raises synthetic load to 0.96. mdu-3 disables MDU-01 and the ranking selects MDU-02. mdu-4 closes a segment ahead after 12 seconds and must recalculate the route. mdu-5 restricts capacity to two spaces at Jasmine Centre. Each must complete a transfer.
- mdu-6 places the first two units at graph nodes 183 and 1982 approaching junction 182, Palmal Cross Street and Panthadi 1st Street. Two conflict log events occurred. The first response saw zero improvement. Both calls completed and the signal returned to normal.

Networks, starting positions, scenarios and traffic assumptions differ between cities. These results describe the simulator only. Neither the simulated timings nor differences between cities measure real emergency service performance.

## 1.4.0 regression

The two detailed browser exports ([San Francisco](screenshots/v1.4.0/after/sf-benchmarks.json), [Madurai](screenshots/v1.4.0/after/mdu-benchmarks.json)) matched the baseline in every field across 18 pairs. All 14 city scenarios completed. The worker's clock, seeded conditions, eligibility rules, graph search and transfer algorithm are unchanged.

For an independent check, choose the default Madurai collision with seed 42, reject the preset while time is zero and enter “அண்ணா நகர் அருகே கார் விபத்து. இரண்டு பேர் காயம்.” Confirm Anna Nagar, traffic collision and two affected people. Approve the first-ranked unit. In [Chrome](screenshots/v1.4.0/demo/verification.json), MDU-04 arrived at 243 s. Handoff completed at 321 s and released the unit. The slower paired run reached the scene at 375 s, a 132-second difference. Wait for the standard run before exporting a final comparison. The earlier temple and Anna Nagar scenario has different inputs and a different seed.

The route bar tracks edges of the current leg. A completed leg with no edges now renders full. The footer timeline shows recorded history, so live playback is at its right edge even when the mission is still active. Replay moves within that history. A finished mission keeps its closure timestamp while comparisons or other incidents run.
