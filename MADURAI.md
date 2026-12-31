# Madurai geography and simulation

## Source and reproduction

The local acquisition on 31 December 2026 used [Geofabrik Southern Zone](https://download.geofabrik.de/asia/india/southern-zone.html). The latest link resolved to southern-zone-261230.osm.pbf (562,766,353 bytes). The [rebuild script](scripts/madurai.ps1) pins the SHA-256 and dated URL. Geofabrik can expire old snapshots. Retain the matching PBF locally in .research/south.pbf for identical rebuilds. The processed public JSON is sufficient to use both the map and simulation.

The India-wide [regional feed](https://download.geofabrik.de/asia/india.html) contains unnecessary regions. The Southern Zone PBF retains OSM node identity and direction tags for local filtering. Existing San Francisco BBBike files cover another continent. A bounded [Overpass](https://wiki.openstreetmap.org/wiki/Overpass_API) query can serve a small landmark check. A prior request timed out, so this build uses one downloadable extract for both geometry and places. Raster tiles and generic place lists lack the directed topology required here.

Use Python 3.14 with osmium 4.4.0 and networkx 3.7, then run `pwsh -File scripts/madurai.ps1` at the repository root in a scratch checkout. The intermediate JSON is ignored. © OpenStreetMap contributors. Derived databases are distributed under [ODbL 1.0](public/licenses/ODbL-1.0.txt). Keep visible attribution and the [copyright and license link](https://www.openstreetmap.org/copyright) with the map and retain the open database license when redistributing derivatives.

## Geometry

The selection covers 78.075–78.177° E, 9.865–9.954° N. This rectangular area is a simulation boundary. Roads require both endpoints of each consecutive segment inside it. A first-node prefilter within 0.18 degrees of the origin may omit very long crossing ways. Whole contextual shapes can extend past the boundary. Geographic origin is 78.126° E, 9.91° N. Positions use 109,980 m per degree east and 110,610 m per degree south rounded to 0.1 m. These are approximate local distances.

Class order from slowest to fastest is living street, residential, unclassified, tertiary, secondary, primary, trunk and motorway, including their links. Exclude areas, private or prohibited vehicle access and unrecognized directions. Reverse negative one-way paths. Roundabouts and motorways default to one-way. Keep only the largest strongly connected component. Deduplicate directed segments using shared OSM node IDs and connect crossings only through common nodes. Map paths and routing share point indices. Service roads, lane restrictions, access schedules, turns and temporary conditions are outside this model.

The clip contained 30,763 features. The initial road graph contained 35,693 points and 77,258 directed point-to-point segments. Connectivity filtering removed 312 points and 377 directed segments. The retained 76,881 directed segments form 9,280 ordered street records including 683 one-way records. Classes include 7,787 residential, 405 primary and 196 secondary records. Place names fall back to “Local road” where absent.

The engine combines intermediate points into 40,856 directed edges linking 16,102 reachable routing nodes. Of these nodes 3,683 satisfy the selectable-junction rule and 1,172 receive simulated signals. Directional tests consume each source segment once and check that each edge uses the displayed geometry. Eight positive-length paths loop back to their starting junction. The shortest-path search has no incentive to traverse these loops. [Roads](public/madurai/roads.json) occupy 977,289 bytes. [Land](public/madurai/land.json) uses 1,655,593 bytes with 19,051 building outlines, 65 green-space polygons, 48 water polygons and six river lines. The rendered river stroke has illustrative width. Context excludes relation assembly and can have gaps.

## Mapped locations

The [reference table](src/madurai-landmarks.json) records the OSM node or way ID, source name, longitude, latitude, graph node, rounded offset and junction label for all 18 entries. The [landmark builder](scripts/madurai-landmarks.mjs) requires Node 24 and the project dependencies. It runs after the road build. For a node use its mapped position. For a way use the mapped vertex closest to a selectable junction. Choose the nearest junction by straight-line distance. The test independently repeats the projection and attachment and checks directed routes. The pinned source validates these approximate access points within the graph. Field access, entrances and barrier-free crossings remain unverified.

- Meenakshi Amman Temple, Madurai Junction and Periyar Bus Stand connect 191 m, 215 m and 74 m from their selected source positions.
- Mattuthavani refers to the mapped neighbourhood. The access point is 169 m away. Anna Nagar, KK Nagar, Goripalayam, Sellur, Arappalayam, Ellis Nagar, Kalavasal, Vandiyur, Villapuram, Anuppanadi and Palanganatham use neighbourhood or suburb references. The largest offset is 433 m at Vandiyur.
- Tallakulam uses the mapped water feature and an adjacent road 15 m from its boundary. The two bridge choices are Albert Victor and Kamarajar. “Vaigai bridge” needs clarification. Teppakulam and Thirupparankundram were excluded because the clipped feature list did not establish suitable named anchors.

## Synthetic operations

The seven units start at graph nodes 714, 21687, 16973, 610, 1715, 9769 and 4531 respectively. MDU-06 has standard capability. The others have advanced capability and MDU-07 starts offline. A fire or at least two affected people requires advanced capability at default settings. The simulation ranks reachable eligible units by travel time. A hospital must have a slot, appropriate capability and a reachable route. Every facility name below is fictional.

| Simulated facility | Node | Initial spaces | Capability |
|---|---:|---:|---|
| Sim · Lotus Care | 5816 | 3 | Advanced and standard |
| Sim · Hill Clinic | 2990 | 4 | Standard |
| Sim · Jasmine Centre | 5123 | 5 | Advanced and standard |
| Sim · Grove Medical | 8490 | 2 | Advanced and standard |

Synthetic speeds in class order are 6, 8, 9, 10, 11, 13, 15 and 18 m/s. Load is 0.62 or 0.96 in peak traffic. The fixed signal cycle is 44 s. Civilian markers shift a pixel to the left of directed travel. Ambulance and routing geometry stays on road centrelines. Lane changes, driving behaviour, real signal sites and government timing plans are outside the model. [Scenario design and measurements](SIMULATION.md)
