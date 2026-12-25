"""Cuts the real districts out of the Overture Maps open data and writes maps/<id>.json.

    pip install pyarrow shapely
    python tools/fetch_maps.py            # every district
    python tools/fetch_maps.py tokyo      # only these

Coordinates are whole decimetres from the centre of the district, x to the east, y to the south.
Overture's buildings, roads, water and trees come largely from OpenStreetMap: keep the attribution in the game.
"""
import json, math, os, sys
from concurrent.futures import ThreadPoolExecutor
import pyarrow.compute as pc
import pyarrow.fs as fs
import pyarrow.parquet as pq
import shapely
from shapely import affinity, wkb
from shapely.geometry import box
from shapely.ops import unary_union

RELEASE = os.environ.get('OVERTURE_RELEASE', '2026-12-16.0')
ROOT = f'overturemaps-us-west-2/release/{RELEASE}/'
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'maps')
HALF = 215          # metres of city kept each way; the hunt uses the middle 150
s3 = fs.S3FileSystem(anonymous=True, region='us-west-2', **({'proxy_options': os.environ['HTTPS_PROXY']} if os.environ.get('HTTPS_PROXY') else {}))

AREAS = json.load(open(os.path.join(HERE, 'areas.json')))
TYPES = {
    'building': ('theme=buildings/type=building', ['geometry', 'height', 'num_floors', 'is_underground', 'min_height']),
    'segment': ('theme=transportation/type=segment', ['geometry', 'subtype', 'class']),
    'water': ('theme=base/type=water', ['geometry', 'subtype']),
    'land': ('theme=base/type=land', ['geometry', 'subtype', 'class']),
    'land_use': ('theme=base/type=land_use', ['geometry', 'subtype', 'class']),
}
ROAD = {'motorway': 16, 'trunk': 15, 'primary': 14, 'secondary': 12, 'tertiary': 10, 'residential': 7, 'unclassified': 7,
        'living_street': 6, 'service': 4, 'pedestrian': 6, 'footway': 2, 'steps': 2, 'path': 2, 'cycleway': 2}


def bbox_of(a):
    dy = HALF / 110574
    dx = HALF / (111320 * math.cos(math.radians(a['lat'])))
    return a['lon'] - dx, a['lat'] - dy, a['lon'] + dx, a['lat'] + dy


def hits(b, q):
    return b[0] <= q[2] and b[2] >= q[0] and b[1] <= q[3] and b[3] >= q[1]


def groups(path, boxes):
    """The row groups of one file that may touch any of the boxes, from the statistics in its footer."""
    for attempt in range(4):
        try:
            f = pq.ParquetFile(path, filesystem=s3)
            break
        except Exception:
            if attempt == 3:
                raise
    md, found = f.metadata, []
    names = [md.row_group(0).column(i).path_in_schema for i in range(md.num_columns)]
    col = {k: names.index('bbox.' + k) for k in ('xmin', 'ymin', 'xmax', 'ymax')}
    for g in range(md.num_row_groups):
        s = {k: md.row_group(g).column(i).statistics for k, i in col.items()}
        b = (s['xmin'].min, s['ymin'].min, s['xmax'].max, s['ymax'].max)
        want = [k for k, q in boxes.items() if hits(b, q)]
        if want:
            found.append((path, g, want))
    return found


def read(job, columns, boxes):
    path, g, want = job
    for attempt in range(4):
        try:
            t = pq.ParquetFile(path, filesystem=s3).read_row_group(g, columns=columns + ['bbox'])
            break
        except Exception:
            if attempt == 3:
                raise
    out, bb = {}, t.column('bbox').combine_chunks()
    f = {k: bb.field(k) for k in ('xmin', 'ymin', 'xmax', 'ymax')}
    for k in want:
        q = boxes[k]
        m = pc.and_(pc.and_(pc.less_equal(f['xmin'], q[2]), pc.greater_equal(f['xmax'], q[0])),
                    pc.and_(pc.less_equal(f['ymin'], q[3]), pc.greater_equal(f['ymax'], q[1])))
        rows = t.filter(m).drop_columns(['bbox']).to_pylist()
        if rows:
            out[k] = rows
    return out


def collect(kind, boxes):
    where, columns = TYPES[kind]
    files = [i.path for i in s3.get_file_info(fs.FileSelector(ROOT + where)) if i.path.endswith('.parquet')]
    with ThreadPoolExecutor(24) as ex:
        jobs = [j for js in ex.map(lambda p: groups(p, boxes), files) for j in js]
    print(f'{kind}: {len(jobs)} row groups', flush=True)
    rows = {k: [] for k in boxes}
    with ThreadPoolExecutor(6) as ex:
        for part in ex.map(lambda j: read(j, columns, boxes), jobs):
            for k, r in part.items():
                rows[k] += r
    return rows


def local(a):
    kx, ky = 111320 * math.cos(math.radians(a['lat'])), 110574
    return lambda g: affinity.affine_transform(g, [kx, 0, 0, -ky, -a['lon'] * kx, a['lat'] * ky])


def polys(g):
    if g.is_empty:
        return []
    if g.geom_type == 'Polygon':
        return [g]
    return [p for s in getattr(g, 'geoms', []) for p in polys(s)]


def lines(g):
    if g.geom_type == 'LineString':
        return [g]
    return [p for s in getattr(g, 'geoms', []) for p in lines(s)]


def ring(r):
    pts = [(round(x * 10), round(y * 10)) for x, y in list(r.coords)]
    if pts[0] == pts[-1]:
        pts.pop()
    return [v for p in pts for v in p]


def build(a, rows):
    to, clip = local(a), box(-HALF, -HALF, HALF, HALF)
    shape = lambda r: to(wkb.loads(r['geometry']))
    out = {'id': a['id'], 'b': [], 'r': [], 'w': [], 'g': [], 't': []}
    for i, r in enumerate(rows['building']):
        if r['is_underground'] or (r['min_height'] or 0) > 4:
            continue
        g = shapely.make_valid(shape(r)).simplify(0.6)
        h = r['height'] or (r['num_floors'] or 0) * 3.4 or a['storeys'] * 3.4 * (0.75 + (i * 7919 % 100) / 180)
        for p in polys(g):
            if p.area < 9 or not p.intersects(clip) or p.area > 60000:
                continue
            holes = [ring(q) for q in p.interiors if shapely.Polygon(q).area > 60]
            out['b'].append([round(h * 10), ring(p.exterior)] + holes)
    for r in rows['segment']:
        if r['subtype'] != 'road':
            continue
        w = ROAD.get(r['class'], 4)
        for l in lines(shape(r).intersection(clip).simplify(0.5)):
            if l.length > 3:
                out['r'].append([w] + ring(l) if l.coords[0] != l.coords[-1] else [w] + ring(l) + ring(l)[:2])
    wet = [shape(r) for r in rows['water']]
    wet = [shapely.make_valid(g) for g in wet if g.geom_type in ('Polygon', 'MultiPolygon')]
    if wet:
        for p in polys(unary_union(wet).intersection(clip).simplify(0.7)):
            if p.area > 40:
                out['w'].append([ring(p.exterior)] + [ring(q) for q in p.interiors if shapely.Polygon(q).area > 40])
    green = [shape(r) for r in rows['land_use'] if r['subtype'] in ('park', 'recreation', 'horticulture') or r['class'] in ('grass', 'garden', 'park')]
    green += [shape(r) for r in rows['land'] if r['subtype'] in ('grass', 'forest', 'shrub')]
    green = [shapely.make_valid(g) for g in green if g.geom_type in ('Polygon', 'MultiPolygon')]
    if green:
        for p in polys(unary_union(green).intersection(clip).simplify(0.8)):
            if p.area > 30:
                out['g'].append([ring(p.exterior)])
    trees = [shape(r) for r in rows['land'] if r['class'] == 'tree']
    out['t'] = [v for g in trees if g.geom_type == 'Point' and clip.contains(g) for v in (round(g.x * 10), round(g.y * 10))]
    return out


if __name__ == '__main__':
    todo = [a for a in AREAS if len(sys.argv) < 2 or a['id'] in sys.argv[1:]]
    boxes = {a['id']: bbox_of(a) for a in todo}
    data = {k: collect(k, boxes) for k in TYPES}
    os.makedirs(OUT, exist_ok=True)
    for a in todo:
        m = build(a, {k: data[k][a['id']] for k in TYPES})
        path = os.path.join(OUT, a['id'] + '.json')
        json.dump(m, open(path, 'w'), separators=(',', ':'))
        print(f"{a['id']:14} {len(m['b']):4} buildings {len(m['r']):4} roads {len(m['w']):2} water {len(m['g']):3} green {len(m['t']) // 2:4} trees {os.path.getsize(path) // 1024:4} KB", flush=True)
