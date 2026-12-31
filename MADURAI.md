# Madurai geography and simulation

## Source and reproduction

The local acquisition on 31 December 2026 used [Geofabrik Southern Zone](https://download.geofabrik.de/asia/india/southern-zone.html). The latest link resolved to southern-zone-261230.osm.pbf (562,766,353 bytes). The [rebuild script](scripts/madurai.ps1) pins the SHA-256 and dated URL. Geofabrik can expire old snapshots. Retain the matching PBF locally in .research/south.pbf for identical rebuilds. The processed public JSON is sufficient to use both the map and simulation.

The India-wide [regional feed](https://download.geofabrik.de/asia/india.html) contains unnecessary regions. The Southern Zone PBF retains OSM node identity and direction tags for local filtering. Existing San Francisco BBBike files cover another continent. A bounded [Overpass](https://wiki.openstreetmap.org/wiki/Overpass_API) query can serve a small landmark check. A prior request timed out, so this build uses one downloadable extract for both geometry and places. Raster tiles and generic place lists lack the directed topology required here.

Use Python 3.14 with osmium 4.4.0 and networkx 3.7, then run `pwsh -File scripts/madurai.ps1` at the repository root in a scratch checkout. The intermediate JSON is ignored. © OpenStreetMap contributors. Derived databases are distributed under [ODbL 1.0](public/licenses/ODbL-1.0.txt). Keep visible attribution and the [copyright and license link](https://www.openstreetmap.org/copyright) with the map and retain the open database license when redistributing derivatives.

## Geometry

The selection covers 78.075–78.177° E, 9.865–9.954° N. This rectangular area is a simulation boundary. Roads require both endpoints of each consecutive segment inside it. A first-node prefilter within 0.18 degrees of the origin may omit very long crossing ways. Whole contextual shapes can extend past the boundary. Geographic origin is 78.126° E, 9.91° N. Positions use 109,980 m per degree east and 110,610 m per degree south rounded to 0.1 m. These are approximate local distances.

Class order from slowest to fastest is living street, residential, unclassified, tertiary, secondary, primary, trunk and motorway, including their links. Exclude areas, private or prohibited vehicle access and unrecognized directions. Reverse negative one-way paths. Roundabouts and motorways default to one-way. Keep only the largest strongly connected component. Deduplicate directed segments using shared OSM node IDs and connect crossings only through common nodes. Map paths and routing share point indices. Service roads, lane restrictions, access schedules, turns and temporary conditions are outside this model.
