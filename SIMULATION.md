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
