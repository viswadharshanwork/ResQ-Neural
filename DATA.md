# Offline geographic data

| Coverage | Dataset | Roads bytes | Context bytes | Geometry points | Directed edges | Selectable junctions | Synthetic signals |
|---|---|---:|---:|---:|---:|---:|---:|
| Central San Francisco | sf-261226 | 798,917 | 5,955,985 | 32,619 | 14,484 | 3,201 | 1,072 |
| Madurai urban extract | mdu-261230 | 977,289 | 1,655,593 | 35,381 | 40,856 | 3,683 | 1,172 |

Sizes are uncompressed. Both [Madurai roads](public/madurai/roads.json) and [context](public/madurai/land.json) come from the Southern Zone PBF. The [Madurai build record](MADURAI.md) describes filtering, projection and coverage. The deployed frontend requests the selected city only. All roads and context use the same local metre projection within each city.

## San Francisco

The public JSON files are a derived OpenStreetMap database © OpenStreetMap contributors, distributed under [ODbL 1.0](public/licenses/ODbL-1.0.txt). [Attribution and upstream sources](https://www.openstreetmap.org/copyright). [BBBike San Francisco extract](https://download.bbbike.org/osm/bbbike/SanFrancisco/SanFrancisco.osm.pbf) acquired 2026-12-30 on the development machine. The origin reported a last-modified date of 2026-12-26.

The development build counted 32,619 road geometry points, 14,484 directed edges, 3,201 named junction candidates, 1,072 synthetic signals, 1,635 green-space shapes, 46,903 simplified building outlines and 17 shoreline segments. Edge count includes reverse travel where permitted. Geographic coordinates use local approximate meters east and south of 37.78° N, 122.42° W, with 87,900 m per longitude degree and 111,000 m per latitude degree. The core box extends from 4.1 km west to 3.6 km east and 3.45 km north to 3.1 km south. Connecting ways can extend farther. Expect gaps at the edge.

- [roads.json](public/roads.json) stores point pairs and streets as class index, one-way bit, name and ordered point indices. Reverse one-way geometry is flipped during extraction. Dijkstra and rendering use these same indices.
- [land.json](public/land.json) stores flattened coordinate arrays for building, park and shoreline context. Small polygons are selectively retained. Coast ordering is specific to this snapshot. Labels, landmarks and district anchors are approximate.
- The extract excludes many service and private roads. It lacks turn restrictions, lane models, temporary access restrictions and verified emergency permissions. The graph models a subset of one-way tags and vehicle classes. Distances use rounded metric coordinates. Coverage is unsuitable for navigation.
- All units, facilities, signal placement, incidents, demand and speeds are synthetic. No hospital or caller database is included.

## Rebuilding

The runtime uses committed JSON. For maintainers, install Python and the osmium package, obtain the linked PBF, and run `py -3 scripts/extract.py SanFrancisco.osm.pbf` from the repository root in a scratch checkout with a public folder. New extracts change point indices and coastline ordering. Rebind scenario junctions, facilities and coast in the source and rerun tests before replacing this snapshot. Redistribution of modified data should retain attribution and the open database license.

## 1.4.0 loading and redistribution

The processed extracts and landmark records are unchanged. The [loader](src/dataset.ts) requests two files in parallel for the selected city, revalidates HTTP caches and aborts on unmount or a 30-second deadline. In addition to reference and coordinate validation it checks the counts of points, streets, buildings, coastline, parks, water and rivers. This catches swapped layers and many truncated files. Counts are a version check and cannot detect every altered coordinate. Update those expectations when intentionally replacing an extract.

Keep the map attribution visible in derived screenshots and interactive maps. Include a link to the [contributors and terms](https://www.openstreetmap.org/copyright), [license](public/licenses/ODbL-1.0.txt) and downloadable [SF roads](public/roads.json), [SF land](public/land.json), [Madurai roads](public/madurai/roads.json), [Madurai land](public/madurai/land.json) and [landmark database](src/madurai-landmarks.json). The latter is bundled in the app. Provide its source alongside the other derived data when publishing. The [OSMF attribution guidance](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines) and [third-party notices](THIRD_PARTY_NOTICES.md) apply.
