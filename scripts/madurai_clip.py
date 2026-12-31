"""Clip the Geofabrik Southern Zone PBF to an intermediate local working file."""
import json
import sys
import osmium

def inside(p):
    return 78.075 <= p.lon <= 78.177 and 9.865 <= p.lat <= 9.954

features = []
reader = osmium.FileProcessor(sys.argv[1]).with_locations("sparse_mem_array")
reader.with_filter(osmium.filter.KeyFilter("place", "amenity", "railway", "highway", "natural", "waterway", "building", "leisure", "landuse", "tourism"))
for obj in reader:
    if obj.is_node():
        if not inside(obj.location) or 'name' not in obj.tags:
            continue
        path = [(obj.id, obj.location.lon, obj.location.lat)]
    elif obj.is_way():
        if not obj.nodes or not obj.nodes[0].location.valid():
            continue
        first = obj.nodes[0].location
        if abs(first.lat - 9.91) > .18 or abs(first.lon - 78.13) > .18:
            continue
        if not all(n.location.valid() for n in obj.nodes) or not any(inside(n.location) for n in obj.nodes):
            continue
        path = [(n.ref, n.lon, n.lat) for n in obj.nodes]
    else:
        continue
    features.append([obj.type_str() + str(obj.id), dict(obj.tags), path])
with open(sys.argv[2], "w", encoding="utf8") as f:
    json.dump(features, f, ensure_ascii=False)
print(len(features))
