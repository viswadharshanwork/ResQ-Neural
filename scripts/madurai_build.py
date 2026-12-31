"""Build the connected, directed centreline graph and OSM context from a local clip."""
import json
import math
from pathlib import Path
import sys
import networkx as nx

data = json.loads(Path(sys.argv[1]).read_text(encoding="utf8"))
out = Path("public/madurai")
out.mkdir(exist_ok=True)
classes = 'living_street residential unclassified tertiary secondary primary trunk motorway'.split()
land = dict(parks=[], buildings=[], coast=[], water=[], rivers=[])
locations = {}
segments = []
graph = nx.DiGraph()
def project(lon, lat):
    return [round((lon-78.126)*109980, 1), round((9.91-lat)*110610, 1)]

for key,t,path in data:
    if key.startswith('n'):
        continue
    coords = [project(lon, lat) for _,lon,lat in path]
    flat = [x for p in coords for x in p]
    if path[0][0] == path[-1][0] and len(path)>3:
        if t.get("natural")=="water" or t.get("waterway")=="riverbank":
            land["water"].append(flat)
        elif t.get("leisure") in ["park","garden","pitch"] or t.get("landuse") in ["grass","recreation_ground"]:
            land["parks"].append(flat)
        elif "building" in t:
            land["buildings"].append(flat)
    if t.get("waterway")=="river":
        land["rivers"].append(flat)
    h = t.get("highway","").removesuffix("_link")
    if h not in classes or t.get("area")=="yes" or any(t.get(k) in ["private","no"] for k in ["access","vehicle","motor_vehicle","motorcar"]):
        continue
    direction = t.get("oneway","yes" if h=="motorway" or t.get("junction")=="roundabout" else "no")
    if direction not in ["yes","1","true","-1","no","0","false"]:
        continue
    if direction=="-1":
        path.reverse()
    one = int(direction in ["yes","1","true","-1"])
    for a,b in zip(path,path[1:]):
        if not all(78.075<=lon<=78.177 and 9.865<=lat<=9.954 for _,lon,lat in [a,b]):
            continue
        i,j = a[0],b[0]
        locations[i], locations[j] = project(*a[1:]),project(*b[1:])
        if locations[i] == locations[j]:
            continue
        graph.add_edge(i,j)
        if not one:
            graph.add_edge(j,i)
        segments.append((key,classes.index(h),one,t.get("name:en", t.get("name","")),i,j))

core = max(nx.strongly_connected_components(graph),key=len)
ids, streets, seen = {}, [], set()
last = None
for key,level,one,name,i,j in segments:
    if i not in core or j not in core:
        continue
    if (i,j) in seen and (one or (j,i) in seen):
        continue
    if not one and ((i,j) in seen or (j,i) in seen):
        if (i,j) in seen:
            i,j=j,i
        one=1
    seen.add((i,j))
    if not one:
        seen.add((j,i))
    a,b = [ids.setdefault(n,len(ids)) for n in (i,j)]
    if last == (key,one,a):
        streets[-1].append(b)
    else:
        streets.append([level,one,name,a,b])
    last = (key,one,b)
points = [locations[i] for i in ids]
assert len(seen)==graph.subgraph(core).number_of_edges()
for name,obj in [('roads',dict(points=points,streets=streets)),('land',land)]:
    (out/(name+'.json')).write_text(json.dumps(obj,separators=(',',':'),ensure_ascii=False),encoding="utf8")
print("raw nodes, directed segments",len(graph),graph.number_of_edges())
print("retained nodes, directed segments, ways, one-way",len(core),len(seen),len(streets),sum(s[1] for s in streets))
print({k:len(v) for k,v in land.items()})
