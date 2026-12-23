# -*- coding: utf-8 -*-
"""
실제 전장 자료 (src/fields.js) 만들기
  python3 build_fields.py <자료 폴더> <출력 fields.js> [이름,이름…]   (이름을 주면 그 전장만 다시 만들어 끼운다)
자료 폴더: NxxEyyy.hgt.gz  — SRTM 1초 표고 (AWS elevation-tiles-prod/skadi)
          water.pkl       — Overture Maps base/water (ⓒ OpenStreetMap 기여자, ODbL)
표고는 60m 격자(9.6km 네모)로 줄여, 이웃 예측 오차를 라이스 부호로 묶는다. 꺾은선은 가운데에서 잰 m/10 (동, 북).
"""
import sys, os, gzip, math, json, heapq, pickle, collections
import numpy as np
from scipy import ndimage as nd
from shapely import wkb
from shapely.geometry import LineString, MultiLineString, box, Polygon, Point
from shapely.ops import linemerge, unary_union
from fields_spec import F
DL, OUT = sys.argv[1:3]; ONLY = sys.argv[3].split(',') if len(sys.argv) > 3 else None; N = 160; D = 60.0; HALF = N * D / 2
B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
tiles = {}
def tile(y, x):
    if (y, x) not in tiles:
        p = f'{DL}/N{y:02d}E{x:03d}.hgt.gz'
        tiles[y, x] = np.frombuffer(gzip.open(p).read(), '>i2').reshape(3601, 3601).astype(np.float32)
    return tiles[y, x]
def dem(c):
    kx, ky = 111320 * math.cos(math.radians(c[1])), 110950.; n2 = 2 * N; d2 = D / 2
    e = (np.arange(n2) + .5) * d2 - HALF; no = HALF - (np.arange(n2) + .5) * d2
    lon, lat = c[0] + e / kx, c[1] + no / ky; out = np.zeros((n2, n2), np.float32)
    for y in range(int(lat.min()), int(lat.max()) + 1):
        for x in range(int(lon.min()), int(lon.max()) + 1):
            T = tile(y, x); r = np.where((lat >= y) & (lat < y + 1))[0]; q = np.where((lon >= x) & (lon < x + 1))[0]
            if len(r) and len(q): out[np.ix_(r, q)] = nd.map_coordinates(T, np.meshgrid((y + 1 - lat[r]) * 3600, (lon[q] - x) * 3600, indexing='ij'), order=1)
    # 집·나무·레이더 잡음: 평지에서는 세게, 비탈에서는 약하게 고른다
    med = nd.median_filter(out, 5); g = nd.gaussian_filter(med, 6); rel = nd.maximum_filter(g, 15) - nd.minimum_filter(g, 15)
    w = np.clip((rel - 6) / 24, 0, 1); lo = nd.gaussian_filter(nd.percentile_filter(out, 30, 9), 4)
    out = lo * (1 - w) + (nd.gaussian_filter(out, .7)) * w
    return out.reshape(N, 2, N, 2).mean((1, 3)), kx, ky
def rice(q):
    q = q.astype(int); bits = []; mean = 2.0
    for y in range(N):
        for x in range(N):
            a = q[y, x - 1] if x else (q[y - 1, 0] if y else 0); b = q[y - 1, x] if y else a; c = q[y - 1, x - 1] if x and y else (b if not x else a)
            p = min(a, b) if c >= max(a, b) else max(a, b) if c <= min(a, b) else a + b - c
            v = int(q[y, x] - p); u = 2 * v if v >= 0 else -2 * v - 1
            k = 0
            while (1 << k) < mean and k < 10: k += 1
            h = u >> k
            if h < 20: bits += [1] * h + [0] + [(u >> i) & 1 for i in range(k - 1, -1, -1)]
            else: bits += [1] * 20 + [(u >> i) & 1 for i in range(13, -1, -1)]
            mean = (mean * 7 + u) / 8
    bits += [0] * (-len(bits) % 6)
    return ''.join(B64[int(''.join(map(str, bits[i:i + 6])), 2)] for i in range(0, len(bits), 6))
W = pickle.load(open(DL + '/water.pkl', 'rb'))
for r in W: r['n'] = (r['names'] or {}).get('primary')
def route(z, pts, river):
    # 지점 사이를 걷기 쉬운 데로 잇는다: 비탈에 벌점, 물 건너기에 벌점
    P = []; cl = lambda v: int(min(N - 1, max(0, v)))
    for a, b in zip(pts, pts[1:]):
        s = (cl((HALF - a[1]) / D), cl((a[0] + HALF) / D)); t = (cl((HALF - b[1]) / D), cl((b[0] + HALF) / D)); g = {s: 0}; pr = {}; Q = [(0, s)]
        while Q:
            d, u = heapq.heappop(Q)
            if u == t: break
            if d > g[u]: continue
            for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1), (1, 2), (2, 1), (-1, 2), (-2, 1), (1, -2), (2, -1), (-1, -2), (-2, -1)):
                v = (u[0] + dy, u[1] + dx)
                if not (0 <= v[0] < N and 0 <= v[1] < N): continue
                L = math.hypot(dy, dx) * D; sl = abs(z[v] - z[u]) / L; c = d + L * (1 + 60 * sl * sl + 6 * sl) + (260 if river[v] else 0) * math.hypot(dy, dx)
                if c < g.get(v, 1e18): g[v] = c; pr[v] = u; heapq.heappush(Q, (c + 0, v))
        q = [t]
        while q[-1] != s: q.append(pr[q[-1]])
        q = q[::-1]; P += [((x + .5) * D - HALF, HALF - (y + .5) * D) for y, x in q][1 if P else 0:]
        P[-1] = tuple(b)
    P[0] = tuple(pts[0]); L = LineString(P); c = np.array(L.coords)
    for _ in range(3): c[1:-1] = (c[:-2] + 2 * c[1:-1] + c[2:]) / 4
    return LineString(c).simplify(14)
def ints(g): return [int(round(v / 10)) for p in g.coords for v in p[:2]]
def shore(pts):
    # 손으로 잡은 물가·늪 가장자리: 곧은 변을 구불구불하게 (정해진 물결이라 다시 만들어도 같다)
    r = LineString(list(pts) + [pts[0]]); n = max(12, int(r.length / 130)); q = []
    for i in range(n):
        a = r.interpolate(i / n, True); b = r.interpolate(((i + .3) % n) / n, True); L = math.hypot(b.x - a.x, b.y - a.y) or 1; t = i / n * 2 * math.pi
        w = 55 * math.sin(5 * t + 1) + 38 * math.sin(11 * t + 2.3) + 24 * math.sin(23 * t)
        q.append((a.x - (b.y - a.y) / L * w, a.y + (b.x - a.x) / L * w))
    return Polygon(q).buffer(0).buffer(-40).buffer(80).buffer(-40)
RES = []
for id, s in F.items():
    if ONLY and id not in ONLY: continue
    z, kx, ky = dem(s['c']); c = s['c']; L = lambda p: ((p[0] - c[0]) * kx, (p[1] - c[1]) * ky)
    BX = box(-HALF, -HALF, HALF, HALF); bl = box(c[0] - HALF / kx, c[1] - HALF / ky, c[0] + HALF / kx, c[1] + HALF / ky)
    from shapely.ops import transform
    tl = lambda g: transform(lambda x, y, z=None: ((np.asarray(x) - c[0]) * kx, (np.asarray(y) - c[1]) * ky), g)
    near = [r for r in W if r['bbox']['xmin'] < bl.bounds[2] and r['bbox']['xmax'] > bl.bounds[0] and r['bbox']['ymin'] < bl.bounds[3] and r['bbox']['ymax'] > bl.bounds[1]]
    o = dict(id=id, nm=s['nm'], kj=s['kj'], c=list(c), r=s['r'], k=s['k'], d=s['d'], w=s['w'], riv=[], road=[], wat=[], marsh=[], vil=[], hill=[], ford=[]); miss = []
    rm = np.zeros((N, N), bool)
    for rv in s.get('riv', []):
        gs = [tl(wkb.loads(r['geometry'])).intersection(BX) for r in near if r['n'] == rv[0] and r['class'] in ('river', 'stream', 'canal', 'drain')]
        if rv[0] in s.get('cut', {}): gs = [g.intersection(box((s['cut'][rv[0]] - c[0]) * kx, -HALF, HALF, HALF)) for g in gs]
        ls = [l for g in gs for l in (g.geoms if hasattr(g, 'geoms') else [g]) if l.geom_type == 'LineString' and l.length > 1]
        if not ls: miss.append(rv[0]); continue
        m = linemerge(MultiLineString(ls)) if len(ls) > 1 else ls[0]; m = list(m.geoms) if hasattr(m, 'geoms') else [m]
        # 나란한 두 갈래(중복 물길)는 긴 쪽만
        m.sort(key=lambda l: -l.length); keep = []
        for l in m:
            if l.length < 150 or any(k.buffer(max(60, rv[1])).contains(l) for k in keep): continue
            keep.append(l)
        for l in keep:
            l = l.simplify(9); o['riv'].append([rv[1], 1 if len(rv) > 2 else 0, ints(l), rv[0]])
            if rv[1] >= 14:
                for t in np.arange(0, l.length, 25): p = l.interpolate(t); rm[min(N - 1, max(0, int((HALF - p.y) / D))), min(N - 1, max(0, int((p.x + HALF) / D)))] = 1
    for name, wd, pts, *dp in s.get('rivp', []):
        l = LineString([L(p) for p in pts]).intersection(BX); q = [l.interpolate(t) for t in np.arange(0, l.length, 60)]
        l = LineString([(p.x + 26 * math.sin(i * .5) + 14 * math.sin(i * 1.3), p.y) for i, p in enumerate(q)]).simplify(9); o['riv'].append([wd, 1 if dp else 0, ints(l), name])
        for t in np.arange(0, l.length, 25): p = l.interpolate(t); rm[min(N - 1, max(0, int((HALF - p.y) / D))), min(N - 1, max(0, int((p.x + HALF) / D)))] = 1
    pol = []
    for r in near:
        if (r['n'] and r['n'] in s.get('lakes', []) and r['class'] not in ('river', 'stream', 'canal')) or (s.get('sea') and (r['subtype'] == 'ocean' or r['class'] in ('bay', 'ocean', 'sea'))):
            g = tl(wkb.loads(r['geometry']))
            if 'Polygon' in g.geom_type: pol.append(g.buffer(0).intersection(BX))
    for name, pts, *lv in s.get('lake', []):
        g = shore([L(p) for p in pts])
        if lv: # 물높이보다 높은 곳은 뭍
            zz = nd.gaussian_filter(z, 1); cells = [box(x * D - HALF, HALF - (y + 1) * D, (x + 1) * D - HALF, HALF - y * D) for y, x in np.argwhere(zz < lv[0])]
            g = g.intersection(unary_union(cells)).buffer(45).buffer(-80).buffer(35)
        pol.append(g.intersection(BX))
    if pol:
        u = unary_union([p for p in pol if not p.is_empty])
        if s.get('sea'): u = BX.difference(BX.buffer(400).difference(u).buffer(-170).buffer(170)) # 오늘날의 부두와 방파제를 걷어 낸다
        u = u.simplify(18)
        for g in (u.geoms if hasattr(u, 'geoms') else [u]):
            if g.geom_type == 'Polygon' and g.area > 20000: o['wat'].append([ints(g.exterior)] + [ints(i) for i in g.interiors if Polygon(i).area > 15000])
        for y in range(N):
            for x in range(N):
                if u.contains(Point((x + .5) * D - HALF, HALF - (y + .5) * D)): rm[y, x] = 1
    for name, pts in s.get('marsh', []): g = shore([L(p) for p in pts]); g = max(g.geoms, key=lambda q: q.area) if hasattr(g, 'geoms') else g; o['marsh'].append([ints(g.exterior.simplify(12))])
    clampp = lambda p: (min(HALF - 1, max(-HALF + 1, p[0])), min(HALF - 1, max(-HALF + 1, p[1])))
    for rd in s['road']: o['road'].append([rd[0], ints(route(z, [clampp(L(p)) for p in rd[1:]], rm))])
    for v in s.get('vil', []): x, y = L(v[1:3]); o['vil'].append([v[0], round(x / 10), round(y / 10), v[3], v[4] if len(v) > 4 else 0])
    hs = []
    for h in s.get('hill', []):
        x, y = L(h[2:4]); iy, ix = int((HALF - y) / D), int((x + HALF) / D)
        if not (0 <= iy < N and 0 <= ix < N): miss.append('밖:' + h[0]); continue
        if len(h) > 4: # 봉우리: 둘레에서 가장 높은 칸으로
            m = int(h[4] / D); y0, x0 = max(0, iy - m), max(0, ix - m); q = z[y0:iy + m + 1, x0:ix + m + 1]; iy, ix = np.unravel_index(q.argmax(), q.shape); iy += y0; ix += x0; x, y = (ix + .5) * D - HALF, HALF - (iy + .5) * D
        hs.append(f'{h[0]}{z[iy, ix]:.0f}'); o['hill'].append([h[0], h[1], round(x / 10), round(y / 10)])
    for f in s.get('ford', []): x, y = L(f[1:3]); o['ford'].append([f[0], round(x / 10), round(y / 10)])
    q = np.maximum(0, np.rint(z)).astype(int); o['e'] = rice(q); RES.append(o)
    print(f"{id:12s} 표고 {q.min()}~{q.max()} {len(o['e'])/1024:.1f}KB 강 {len(o['riv'])} 물 {len(o['wat'])} | {' '.join(hs)}" + (f' !! {miss}' if miss else ''))
LN = {o['id']: json.dumps(o, ensure_ascii=False, separators=(',', ':')) for o in RES}
if ONLY: # 있던 줄은 그대로 두고, 다시 만든 전장만 바꿔 끼운다
    old = {json.loads(l.rstrip(','))['id']: l.rstrip(',') for l in open(OUT, encoding='utf-8').read().split('\n') if l.startswith('{"id"')}; old.update(LN); LN = {k: old[k] for k in F if k in old}
js = '/* 실제 전장 자료: build/build_fields.py 가 만든다. 표고 SRTM(NASA), 물길 ⓒ OpenStreetMap 기여자(ODbL, Overture Maps) */\nconst RFIELDS = [\n' + ',\n'.join(LN.values()) + '\n];\n'
open(OUT, 'w', encoding='utf-8').write(js); print(len(js.encode()) // 1024, 'KB')
