"""Run with pyosmium and a BBBike SanFrancisco.osm.pbf extract."""
import osmium, json, sys
from collections import Counter
classes = ['living_street','residential','unclassified','tertiary','secondary','primary','trunk','motorway']
nodes, streets, parks, buildings, coast = {}, [], [], [], []
def xy(n):
    return (round((n.lon+122.42)*87900),round((37.78-n.lat)*111000))
class Extract(osmium.SimpleHandler):
    def way(self,w):
        t=w.tags
        h=t.get('highway','').removesuffix('_link')
        park=t.get('leisure') in ('park','garden','pitch') or t.get('landuse') in ('grass','recreation_ground')
        shore=t.get('natural')=='coastline'
        building='building' in t
        if not (park or shore or building or h in classes): return
        coords=[xy(n) for n in w.nodes if n.location.valid()]
        if len(coords)!=len(w.nodes) or not any(-4100<x<3600 and -3450<y<3100 for x,y in coords): return
        if building or park or shore:
            if building and (len(coords)>22 or len(coords)<4):return
            (parks if park else coast if shore else buildings).append([v for p in coords for v in p])
            return
        if t.get('access') in ('private','no') or t.get('motor_vehicle')=='no':return
        ids=[]
        for n,p in zip(w.nodes,coords):
            if abs(p[0])>5000 or abs(p[1])>4300: continue
            if not ids or p!=nodes[ids[-1]][1]:
                if n.ref not in nodes:nodes[n.ref]=(len(nodes),p)
                ids.append(n.ref)
        if len(ids)<2:return
        direction=t.get('oneway','yes' if h=='motorway' or t.get('junction')=='roundabout' else 'no')
        if direction=='-1':ids.reverse()
        streets.append([classes.index(h),int(direction in ('yes','1','true','-1')),t.get('name',''),*[nodes[n][0] for n in ids]])
Extract().apply_file(sys.argv[1],locations=True)
for name,data in [('roads',dict(points=[n[1] for n in nodes.values()],streets=streets)),('land',dict(parks=parks,buildings=buildings,coast=coast))]:
    with open('public/'+name+'.json','w') as f: json.dump(data,f,separators=(',',':'))
print(len(nodes),len(streets),len(parks),len(buildings),len(coast))
