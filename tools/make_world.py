"""Cuts the world's land into hexes, each given to the closest district, and writes maps/world.json.

    pip install shapely
    python tools/make_world.py path/to/world-atlas/land-110m.json   # Natural Earth, public domain (npm: world-atlas)
"""
import json, math, os, sys
from shapely.geometry import Polygon, box
from shapely.ops import unary_union
from shapely import make_valid

HERE = os.path.dirname(os.path.abspath(__file__))
AREAS = json.load(open(os.path.join(HERE, 'areas.json')))
topo = json.load(open(sys.argv[1]))
sx, sy = topo['transform']['scale']; tx, ty = topo['transform']['translate']
arcs = []
for a in topo['arcs']:
    x = y = 0; pts = []
    for dx, dy in a:
        x += dx; y += dy; pts.append((x * sx + tx, y * sy + ty))
    arcs.append(pts)
def ring(ids):
    out = []
    for i in ids:
        p = arcs[i] if i >= 0 else arcs[~i][::-1]
        out += p if not out else p[1:]
    return out
land = []
for g in topo['objects']['land']['geometries']:
    for poly in (g['arcs'] if g['type'] == 'MultiPolygon' else [g['arcs']]):
        land.append(make_valid(Polygon(ring(poly[0]), [ring(h) for h in poly[1:]])))
land = unary_union(land)
K, P = math.cos(math.radians(38)), 3.0          # squeeze of the longitudes, width of a hex in degrees of latitude
def far(a, lon, lat):
    p, q = math.radians(a['lat']), math.radians(lat)
    return math.acos(max(-1, min(1, math.sin(p) * math.sin(q) + math.cos(p) * math.cos(q) * math.cos(math.radians(a['lon'] - lon)))))
cells, rh = {}, P * math.sqrt(3) / 2
def centre(c, r): return ((c + (r & 1) / 2) * P / K - 180, 80 - r * rh)
cols = int(360 * K / P)
rows = int((80 + 56) / rh) + 1
for r in range(rows):
    for c in range(cols):
        lon, lat = centre(c, r)
        hexa = box(lon - P / K / 2, lat - rh / 2, lon + P / K / 2, lat + rh / 2)
        if land.intersection(hexa).area > 0.42 * hexa.area:
            cells[c, r] = min(range(len(AREAS)), key=lambda i: far(AREAS[i], lon, lat))
homes = []
for i, a in enumerate(AREAS):
    r0 = round((80 - a['lat']) / rh)
    best = min(((c, r) for r in range(r0 - 1, r0 + 2) for c in range(cols)),
               key=lambda q: math.hypot((centre(*q)[0] - a['lon']) * K, centre(*q)[1] - a['lat']) + (0 if q in cells else 1.2))
    cells[best] = i; homes.append(list(best))
near = []
for i, a in enumerate(AREAS):
    order = sorted((j for j in range(len(AREAS)) if j != i), key=lambda j: far(a, AREAS[j]['lon'], AREAS[j]['lat']))
    near.append(set(order[:3]))
for i in range(len(AREAS)):
    for j in list(near[i]): near[j].add(i)
out = {'cols': cols, 'rows': rows, 'cells': [v for (c, r), i in sorted(cells.items(), key=lambda q: (q[0][1], q[0][0])) for v in (c, r, i)],
       'home': homes, 'near': [sorted(s) for s in near]}
json.dump(out, open(os.path.join(HERE, '..', 'maps', 'world.json'), 'w'), separators=(',', ':'))
from collections import Counter
n = Counter(cells.values())
print(cols, rows, len(cells), {AREAS[i]['id']: n[i] for i in n}); print({AREAS[i]['id']: [AREAS[j]['id'] for j in s] for i, s in enumerate(near)})
