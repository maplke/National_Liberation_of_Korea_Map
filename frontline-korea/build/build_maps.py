# -*- coding: utf-8 -*-
"""
회전 사령부 · 한반도 — 지도 자료(MAPDATA) 만들기 (frontline-japan/build/build_maps.py 에서 갈라져 나왔다)

  python3 build_maps.py <자료 폴더> <출력 mapdata.js>

자료 폴더에 있어야 하는 것
  skorea-provinces-2018-geo.json              남쪽 시도 경계 (github.com/southkorea/southkorea-maps, 통계청 SGIS)
  ne_10m_admin_1_states_provinces.geojson     북쪽 도 경계 (Natural Earth 10m)
  ne_10m_land.geojson                         Natural Earth 10m land (이웃 나라 땅)
  tiles/8_x_y.png                             Mapzen terrarium 고도 타일 (줌 8)

투영: 한양을 지나는 자오선을 가운데(中度)로 삼는 상송(정현) 도법. x = (경도 - 한양) · 111.32 · cos(위도), y = (북쪽 끝 위도 - 위도) · 110.57
하천은 고도 자료에서 물 흐름(우선 범람·누적 유량)을, 산줄기는 둘레보다 솟은 등성마루의 뼈대를 뽑는다.
"""
import base64, heapq, json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw
from shapely.geometry import shape, box, Polygon, MultiPolygon, LineString, Point
from shapely.ops import unary_union
from shapely import affinity

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import krdata as D
import coast as CO
import roadnet as RN

DL, OUT = sys.argv[1], sys.argv[2]
LON0 = 126.985           # 한양 (中度)
KX, KY = 111.32, 110.57
T_OPEN, T_FOREST, T_MARSH, T_HILLS, T_MOUNT, T_URBAN, T_DESERT, T_IMPASS = range(8)
F_ROAD, F_RAIL, F_RIVER, F_WATER, F_FORT = 8, 16, 32, 64, 128

REGION_OF = {'京畿': 'GYEONGGI', '忠淸': 'CHUNGCHEONG', '全羅': 'JEOLLA', '慶尙': 'GYEONGSANG', '江原': 'GANGWON', '黃海': 'HWANGHAE', '平安': 'PYEONGAN', '咸鏡': 'HAMGYEONG', '濟州': 'JEJU'}
SK = {'11': '京畿', '23': '京畿', '31': '京畿', '32': '江原', '33': '忠淸', '34': '忠淸', '25': '忠淸', '29': '忠淸', '35': '全羅', '36': '全羅', '24': '全羅', '37': '慶尙', '38': '慶尙', '21': '慶尙', '22': '慶尙', '26': '慶尙', '39': '濟州'}
NK = {'Kangwŏn-do': '江原', 'Hwanghae-bukto': '黃海', 'Hwanghae-namdo': '黃海', 'Hamgyŏng-bukto': '咸鏡', 'Hamgyŏng-namdo': '咸鏡', 'Rasŏn': '咸鏡', 'Ryanggang': '咸鏡', "P'yŏngan-bukto": '平安', "P'yŏngan-namdo": '平安', "P'yŏngyang": '平安', 'Chagang-do': '平安'}

# ---------------------------------------------------------------- 투영
class Proj:
    def __init__(self, bbox):
        self.bbox = bbox
        lats = np.linspace(bbox[1], bbox[3], 200)
        xs = [(lon - LON0) * KX * np.cos(np.radians(lats)) for lon in (bbox[0], bbox[2])]
        self.xmin = float(min(x.min() for x in xs)); self.xmax = float(max(x.max() for x in xs))
        self.W = self.xmax - self.xmin; self.H = (bbox[3] - bbox[1]) * KY
    def P(self, lon, lat):
        return (lon - LON0) * KX * np.cos(np.radians(lat)) - self.xmin, (self.bbox[3] - lat) * KY
    def L(self, x, y):
        lat = self.bbox[3] - y / KY
        return LON0 + (x + self.xmin) / (KX * np.cos(np.radians(lat))), lat
    def geom(self, g):
        def f(x, y, z=None):
            X, Y = self.P(np.asarray(x), np.asarray(y)); return X, Y
        from shapely.ops import transform
        return transform(f, g)

# ---------------------------------------------------------------- 고도
class Dem:
    Z = 8
    def __init__(self, folder):
        names = [f for f in os.listdir(folder) if f.endswith('.png')]
        xs = sorted({int(f.split('_')[1]) for f in names}); ys = sorted({int(f.split('_')[2][:-4]) for f in names})
        self.x0, self.y0 = xs[0], ys[0]
        self.a = np.full(((ys[-1] - ys[0] + 1) * 256, (xs[-1] - xs[0] + 1) * 256), -100.0, np.float32)
        for f in names:
            _, x, y = f[:-4].split('_'); x, y = int(x), int(y)
            im = np.asarray(Image.open(os.path.join(folder, f)).convert('RGB')).astype(np.float32)
            e = im[..., 0] * 256 + im[..., 1] + im[..., 2] / 256 - 32768
            self.a[(y - self.y0) * 256:(y - self.y0 + 1) * 256, (x - self.x0) * 256:(x - self.x0 + 1) * 256] = e
    def sample(self, lon, lat):
        n = 2 ** self.Z
        px = (np.asarray(lon) + 180) / 360 * n * 256 - self.x0 * 256
        r = np.radians(np.asarray(lat))
        py = (1 - np.log(np.tan(r) + 1 / np.cos(r)) / np.pi) / 2 * n * 256 - self.y0 * 256
        px = np.clip(px - 0.5, 0, self.a.shape[1] - 2); py = np.clip(py - 0.5, 0, self.a.shape[0] - 2)
        ix, iy = px.astype(int), py.astype(int); fx, fy = px - ix, py - iy
        a = self.a
        return (a[iy, ix] * (1 - fx) * (1 - fy) + a[iy, ix + 1] * fx * (1 - fy) + a[iy + 1, ix] * (1 - fx) * fy + a[iy + 1, ix + 1] * fx * fy)

# ---------------------------------------------------------------- 도우미
def polys_of(g):
    if g.is_empty: return []
    if isinstance(g, Polygon): return [g]
    if isinstance(g, MultiPolygon): return list(g.geoms)
    return [p for p in getattr(g, 'geoms', []) if isinstance(p, Polygon)]

def raster(polys, w, h, scale, value=1, img=None):
    img = img or Image.new('L', (w, h), 0); d = ImageDraw.Draw(img)
    for p in polys:
        ext = [(x * scale, y * scale) for x, y in p.exterior.coords]
        if len(ext) >= 3: d.polygon(ext, fill=value)
        for hole in p.interiors:
            hc = [(x * scale, y * scale) for x, y in hole.coords]
            if len(hc) >= 3: d.polygon(hc, fill=0)
    return img

def enc_ring(coords):
    out = []
    for x, y in coords: out += [int(round(x * 10)), int(round(y * 10))]
    return out

def chaikin(pts, it=2):
    for _ in range(it):
        if len(pts) < 3: return pts
        q = [pts[0]]
        for a, b in zip(pts[:-1], pts[1:]):
            q.append((0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1])); q.append((0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]))
        q.append(pts[-1]); pts = q
    return pts

def ellipse(lon, lat, rx, ry, rot, pr):
    cx, cy = pr.P(lon, lat)
    t = np.linspace(0, 2 * np.pi, 40, endpoint=False)
    p = Polygon([(cx + rx * math.cos(a), cy + ry * math.sin(a)) for a in t])
    return affinity.rotate(p, rot, origin=(cx, cy))

# ---------------------------------------------------------------- 공통 자료
print('자료 읽는 중…', flush=True)
_sk = json.load(open(os.path.join(DL, 'skorea-provinces-2018-geo.json'), encoding='utf-8'))
_ne = json.load(open(os.path.join(DL, 'ne_10m_admin_1_states_provinces.geojson'), encoding='utf-8'))
PREF = [(SK[f['properties']['code']], shape(f['geometry']).simplify(0.0008).buffer(0)) for f in _sk['features']]
_nk = [(NK[f['properties']['name']], shape(f['geometry']).buffer(0)) for f in _ne['features'] if f['properties']['adm0_a3'] == 'PRK']
_S = unary_union([g for _, g in PREF])
PREF += [(n, g.difference(_S)) for n, g in _nk]
KOREA = unary_union([g for _, g in PREF]).buffer(0.003, 2).buffer(-0.003, 2)      # 도 경계를 따로 간추리며 생긴 실틈을 메운다
# 두 자료가 맞닿는 데의 틈 메우기 (서쪽은 임진강 어귀까지만: 한강 하구와 강화 물길은 남긴다)
_gap = KOREA.buffer(0.045).buffer(-0.045).difference(KOREA).intersection(box(126.74, 37.93, 128.33, 38.68))
_ne_kr = unary_union([shape(f['geometry']).buffer(0) for f in _ne['features'] if f['properties']['adm0_a3'] in ('PRK', 'KOR')])
KOREA = unary_union([KOREA, _gap, _ne_kr.intersection(box(126.74, 37.93, 128.33, 38.60))])
PREF.append(('江原', _gap))
# 오늘날의 큰 간척지는 옛 갯벌·바다로 되돌린다 (어림한 꼴): 새만금, 시화호, 천수만 AB지구, 석문·대호, 영산강 하구
TIDAL = [[(126.40, 35.70), (126.40, 35.96), (126.60, 35.965), (126.66, 35.925), (126.70, 35.86), (126.68, 35.79), (126.62, 35.735), (126.52, 35.69)],
         [(126.60, 37.23), (126.60, 37.32), (126.70, 37.33), (126.80, 37.29), (126.80, 37.25), (126.70, 37.225)],
         [(126.36, 36.60), (126.37, 36.67), (126.42, 36.70), (126.47, 36.67), (126.49, 36.60), (126.44, 36.585)]]
KOREA = KOREA.difference(unary_union([Polygon(t) for t in TIDAL])).buffer(0)
NE = json.load(open(os.path.join(DL, 'ne_10m_land.geojson')))
NE_LAND = unary_union([shape(f['geometry']).buffer(0).intersection(box(118, 28, 138, 48)) for f in NE['features'] if shape(f['geometry']).intersects(box(118, 28, 138, 48))])
_near = _ne_kr.buffer(0.12)      # 이웃 땅: 두 나라 밖의 섬과 뭍만. 해안선이 조금 어긋나 생기는 부스러기는 버린다
NE_LAND = unary_union([p for p in getattr(NE_LAND.difference(KOREA.buffer(0.02)).difference(_ne_kr.buffer(0.01)), 'geoms', []) if not p.within(_near)])
DEM = Dem(os.path.join(DL, 'tiles'))

# ---------------------------------------------------------------- 하천 (우선 범람 + 누적 유량)
def dem_rivers(pr, land_polys, lake_polys, res, A1, A2):
    w, h = int(pr.W / res) + 1, int(pr.H / res) + 1
    m = np.asarray(raster(land_polys, w, h, 1 / res)) > 0
    lk = np.asarray(raster(lake_polys, w, h, 1 / res)) > 0 if lake_polys else np.zeros_like(m)
    ys, xs = np.mgrid[0:h, 0:w]
    lon, lat = pr.L((xs + 0.5) * res, (ys + 0.5) * res)
    el = DEM.sample(lon, lat).astype(np.float64); el[el < 0] = 0
    el = el + np.random.RandomState(7).rand(h, w) * 0.01
    N = w * h; mf = m.ravel(); ef = el.ravel()
    recv = np.full(N, -1, np.int64); done = np.zeros(N, bool); order = []
    hp = []
    nb = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]
    # 바다에 닿은 땅이 씨앗
    for i in np.flatnonzero(mf):
        y, x = divmod(int(i), w)
        coast = False
        for dy, dx in nb:
            yy, xx = y + dy, x + dx
            if yy < 0 or xx < 0 or yy >= h or xx >= w or not mf[yy * w + xx]: coast = True; break
        if coast: heapq.heappush(hp, (ef[i], int(i))); done[i] = True
    fill = ef.copy()
    while hp:
        z, i = heapq.heappop(hp); order.append(i)
        y, x = divmod(i, w)
        for dy, dx in nb:
            yy, xx = y + dy, x + dx
            if yy < 0 or xx < 0 or yy >= h or xx >= w: continue
            j = yy * w + xx
            if done[j] or not mf[j]: continue
            done[j] = True; fill[j] = max(ef[j], z + 1e-4); recv[j] = i
            heapq.heappush(hp, (fill[j], j))
    acc = np.full(N, res * res)
    for i in reversed(order):
        r = recv[i]
        if r >= 0: acc[r] += acc[i]
    def trace(A):
        riv = (acc >= A) & mf & ~lk.ravel()
        ups = np.zeros(N, np.int32)
        for i in np.flatnonzero(riv):
            r = recv[i]
            if r >= 0 and riv[r]: ups[r] += 1
        # 바다까지 거리가 먼 머리부터 그려야 본류가 길게 이어진다
        dist = np.zeros(N)
        for i in order:
            r = recv[i]
            if r >= 0: dist[i] = dist[r] + 1
        heads = [i for i in np.flatnonzero(riv) if ups[i] == 0]
        heads.sort(key=lambda i: -dist[i])
        seen = np.zeros(N, bool); lines = []
        for hd in heads:
            pts = []; i = hd
            while i >= 0 and riv[i]:
                y, x = divmod(int(i), w); pts.append(((x + 0.5) * res, (y + 0.5) * res))
                if seen[i]: break
                seen[i] = True; i = recv[i]
            if len(pts) >= 3:
                ls = LineString(pts).simplify(res * 0.6)
                lines.append(chaikin(list(ls.coords), 2))
        return lines
    return trace(A1), trace(A2), (recv, order, acc, w, h), m

# ---------------------------------------------------------------- 고도 격자 (등고선·길 찾기용)
def elev_grid(pr, land_polys, lake_polys, res):
    from scipy import ndimage
    w, h = int(pr.W / res) + 1, int(pr.H / res) + 1
    m = np.asarray(raster(land_polys, w, h, 1 / res)) > 0
    lk = np.asarray(raster(lake_polys, w, h, 1 / res)) > 0 if lake_polys else np.zeros_like(m)
    ys, xs = np.mgrid[0:h, 0:w]
    lon, lat = pr.L((xs + 0.5) * res, (ys + 0.5) * res)
    el = np.maximum(DEM.sample(lon, lat).astype(np.float64), 0)
    el = ndimage.gaussian_filter(el, 0.8)
    return el, m, lk

def contours(el, m, lk, res, levels, tol, min_len):
    """등고선: 땅 위 고도를 levels마다 닫힌 고리로. [고도, x0*10, y0*10, …]"""
    from skimage import measure
    e = np.where(m & ~lk, el, -300.0)
    e = np.pad(e, 1, constant_values=-300.0)
    out, nv = [], 0
    for lv in levels:
        for cnt in measure.find_contours(e, lv):
            pts = [((c - 1 + 0.5) * res, (r - 1 + 0.5) * res) for r, c in cnt]
            if len(pts) < 4: continue
            ls = LineString(pts)
            if ls.length < min_len: continue
            ls = ls.simplify(tol)
            co = list(ls.coords)
            if len(co) < 4: continue
            co = chaikin(co, 1)
            out.append([lv] + [int(round(v * 10)) for pt in co for v in pt]); nv += len(co)
    return out, nv


def ridge_lines(el, m, res, flow, AA=(110, 500, 2200)):
    """산줄기: 『산경표』의 원리(산은 물을 넘지 않는다)대로 물을 가르는 분수령을 잇는다.
    AA: 유역 넓이 (km²)의 세 단계. 큰 강을 가르는 줄기일수록 굵다 → [굵기 1~3, x*10, y*10, …]"""
    from scipy import ndimage
    from skimage.morphology import skeletonize
    recv, order, acc, w, h = flow; assert (h, w) == el.shape
    lvl = np.zeros((h, w), np.uint8)
    for n, A in enumerate(AA, 1):
        riv = (acc >= A) & m.ravel(); ups = np.zeros(w * h, np.int32); lab = np.zeros(w * h, np.int64); k = 0
        for i in np.flatnonzero(riv):
            if recv[i] >= 0: ups[recv[i]] += 1
        for i in order:                       # 하류 → 상류. 물이 만나는 데서 새 유역
            r = recv[i]
            if riv[i]:
                if r >= 0 and riv[r] and ups[r] == 1: lab[i] = lab[r]
                else: k += 1; lab[i] = k
            elif r >= 0: lab[i] = lab[r]
        L = lab.reshape(h, w); b = np.zeros((h, w), bool)
        b[:, :-1] |= (L[:, :-1] != L[:, 1:]) & m[:, :-1] & m[:, 1:]; b[:-1] |= (L[:-1] != L[1:]) & m[:-1] & m[1:]
        lvl[b] = n
    g = lambda km: ndimage.gaussian_filter(np.where(m, el, 0), km / res)
    lo = ndimage.minimum_filter(np.where(m, el, 0), int(9 / res)); up = g(0.8) - lo      # 둘레 골짜기에서 솟은 높이
    mask = ndimage.binary_dilation((lvl > 0) & (up > 70) & (el > 90)) & m
    sk = skeletonize(mask); lv = ndimage.maximum_filter(lvl, 3); pts = set(zip(*np.nonzero(sk)))
    nb = lambda q: [(q[0] + dy, q[1] + dx) for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (-1, 1), (1, -1), (1, 1)) if (q[0] + dy, q[1] + dx) in pts]
    deg = {q: len(nb(q)) for q in pts}; seen = set(); Ls = []
    def walk(q, r):
        o = [q, r]; seen.add(frozenset((q, r)))
        while deg[o[-1]] == 2:
            n = [k for k in nb(o[-1]) if k != o[-2] and frozenset((o[-1], k)) not in seen]
            if not n: break
            seen.add(frozenset((o[-1], n[0]))); o.append(n[0])
        return o
    for q in sorted(pts, key=lambda q: (deg[q] == 2, q)):
        for r in nb(q):
            if frozenset((q, r)) not in seen: Ls.append(walk(q, r))
    out = []
    for o in Ls:
        free = (deg[o[0]] == 1) + (deg[o[-1]] == 1); km = len(o) * res
        if (free == 2 and km < 12) or (free == 1 and km < 4): continue
        k = int(round(np.median([lv[q] for q in o])))
        co = chaikin(list(LineString([((x + .5) * res, (y + .5) * res) for y, x in o]).simplify(res * 0.5).coords), 1)
        out.append([max(1, k)] + [int(round(v * 10)) for p in co for v in p])
    print('  산줄기', len(out), '선', sum(len(r) for r in out) // 2, '점', flush=True); return out


def block_field(eg, em, elk, res, roads, cities, T, rp, B=350.0, sig=1.6):
    """도로 없는 높은 땅: 매끈한 고도가 T를 넘으면 막는다. 가도 둘레 rp km 안은 골짜기처럼 열어 준다.
    F > 0 이 막힌 곳. 바다·호수에는 가까운 땅의 값을 채워 등고선이 해안에서 끊기지 않게 한다."""
    from scipy import ndimage
    h, w = eg.shape
    land = em & ~elk
    el = ndimage.gaussian_filter(np.where(land, eg, 0), sig / res) / np.maximum(ndimage.gaussian_filter(land.astype(float), sig / res), 1e-3)
    img = Image.new('L', (w, h), 0); dr = ImageDraw.Draw(img)
    for pts in roads:
        dr.line([(x / res - 0.5, y / res - 0.5) for x, y in pts], fill=255, width=1)
    for x, y in cities:
        r = 2.5 / res; dr.ellipse((x / res - 0.5 - r, y / res - 0.5 - r, x / res - 0.5 + r, y / res - 0.5 + r), fill=255)
    rd = np.asarray(img) > 0
    dist = ndimage.distance_transform_edt(~rd) * res
    F = el - T - B * np.clip(1 - dist / rp, 0, 1)
    F = np.where(dist < 1.6, np.minimum(F, -40.0), F)
    F = ndimage.gaussian_filter(F, 0.6)
    F = np.where(dist < 1.2, np.minimum(F, -40.0), F)
    idx = ndimage.distance_transform_edt(~land, return_distances=False, return_indices=True)
    Ff = F[idx[0], idx[1]]
    return Ff, land

def field_rings(F, res, tol, min_area):
    """F = 0 등치선을 닫힌 고리로 (evenodd로 칠한다)"""
    from skimage import measure
    e = np.pad(F, 1, constant_values=-1000.0); out = []
    for cnt in measure.find_contours(e, 0.0):
        pts = [((c - 1 + 0.5) * res, (r - 1 + 0.5) * res) for r, c in cnt]
        if len(pts) < 4: continue
        pg = Polygon(pts)
        if not pg.is_valid or pg.area < min_area: continue
        co = list(LineString(pts).simplify(tol).coords)
        if len(co) < 4: continue
        co = chaikin(co, 1)
        out.append(enc_ring(co[:-1] if co[0] == co[-1] else co))
    return out


class Router:
    """고개와 골짜기를 따라 길을 낸다: 경사가 급할수록, 높을수록 비싸고 물은 아주 비싸다(해협만 건넌다)"""
    def __init__(self, el, m, lk, res, slope_k):
        gy, gx = np.gradient(el, res)            # m/km
        s = np.hypot(gx, gy)
        cost = 1 + (s / slope_k) ** 2 + el / 900.0
        cost = np.minimum(cost, 40)
        cost[~m | lk] = 300                  # 물: 해협처럼 다른 길이 없을 때만 건넌다
        self.cost, self.res, self.m = cost, res, m & ~lk
        self.h, self.w = cost.shape
    def cell(self, x, y): return min(self.h - 1, max(0, int(y / self.res))), min(self.w - 1, max(0, int(x / self.res)))
    def snap(self, rc):
        r, c = rc
        if self.m[r, c]: return rc
        for d in range(1, 12):
            ys, xs = np.mgrid[max(0, r - d):min(self.h, r + d + 1), max(0, c - d):min(self.w, c + d + 1)]
            ok = self.m[ys, xs]
            if ok.any():
                k = np.argmin(np.where(ok, (ys - r) ** 2 + (xs - c) ** 2, 1e9)); return int(ys.ravel()[k]), int(xs.ravel()[k])
        return rc
    def route(self, a, b):
        from skimage.graph import MCP_Geometric
        ra, rb = self.snap(self.cell(*a)), self.snap(self.cell(*b))
        D = math.hypot(*(np.subtract(ra, rb)))
        mg = int(max(12 / self.res, D * 0.4)) + 2
        r0, r1 = max(0, min(ra[0], rb[0]) - mg), min(self.h, max(ra[0], rb[0]) + mg + 1)
        c0, c1 = max(0, min(ra[1], rb[1]) - mg), min(self.w, max(ra[1], rb[1]) + mg + 1)
        mcp = MCP_Geometric(self.cost[r0:r1, c0:c1])
        mcp.find_costs([(ra[0] - r0, ra[1] - c0)], [(rb[0] - r0, rb[1] - c0)])
        path = mcp.traceback((rb[0] - r0, rb[1] - c0))
        return [((c + c0 + 0.5) * self.res, (r + r0 + 0.5) * self.res) for r, c in path]
    def line(self, pts, tol):
        out = [pts[0]]
        for a, b in zip(pts[:-1], pts[1:]):
            seg = self.route(a, b)
            out += seg[1:-1] + [b]
        co = list(LineString(out).simplify(tol).coords)
        return chaikin(co, 2)


def ferries(pr, cfg):
    """나루 (등급 3): 지형을 따라 다시 잇지 않고 곧게 둔다"""
    return [(c, [tuple(float(v) for v in pr.P(lo, la)) for lo, la in p]) for c, p in cfg['roads'] if c == 3]

def trim_hand(hand_w, codh_w, r, step=1.5, min_len=3.0):
    """손으로 잡은 경유지 길 가운데 CODH 노선과 겹치는 부분은 버리고, 남은 조각을 CODH 노선에 이어 붙인다."""
    if not codh_w: return hand_w
    U = unary_union([LineString(p) for c, p in codh_w if c != 3 and len(p) > 1])
    out = []
    for c, pts in hand_w:
        samp = []                                    # (점, 덮였나, 원래 경유지인가)
        for i, (a, b) in enumerate(zip(pts[:-1], pts[1:])):
            L = math.hypot(b[0] - a[0], b[1] - a[1]); k = max(1, int(L / step))
            for j in range(k):
                q = (a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k)
                samp.append((q, U.distance(Point(q)) < r, j == 0))
        samp.append((pts[-1], U.distance(Point(pts[-1])) < r, True))
        piece = None
        def snap(q):
            from shapely.ops import nearest_points
            p = nearest_points(U, Point(q))[0]; return (p.x, p.y)
        for i, (q, cov, wp) in enumerate(samp):
            if not cov:
                if piece is None: piece = [snap(samp[i - 1][0])] if i > 0 else []
                if wp or not piece: piece.append(q)
            elif piece is not None:
                piece.append(snap(q)); out.append((c, piece)); piece = None
        if piece is not None:
            if piece[-1] != samp[-1][0]: piece.append(samp[-1][0])
            out.append((c, piece))
    keep = []
    for c, p in out:
        p = [q for k, q in enumerate(p) if k == 0 or math.hypot(q[0] - p[k - 1][0], q[1] - p[k - 1][1]) > 0.3]
        if len(p) > 1 and LineString(p).length >= min_len: keep.append((c, p))
    return keep

# ---------------------------------------------------------------- 지도 하나 만들기
def build(cfg):
    mid = cfg['id']; print(f'== {mid}', flush=True)
    pr = Proj(cfg['bbox']); cs = cfg['cs']
    gw, gh = int(math.ceil(pr.W / cs)), int(math.ceil(pr.H / cs))
    lon_a, lat_a, lon_b, lat_b = cfg['bbox']
    clipLL = box(lon_a - 4, lat_a - 0.2, lon_b + 4, lat_b + 0.2)
    rect = box(0, 0, gw * cs, gh * cs)
    jp = CO.clean(pr.geom(KOREA.intersection(clipLL)), pr, cfg['tol']).intersection(rect)
    # 해안 다듬기에서 사라질 만큼 작아도 빠뜨릴 수 없는 섬 (독도: 보이도록 반지름 0.9km 로 키워 그린다)
    jp = unary_union([jp] + [Point(*[float(v) for v in pr.P(*q)]).buffer(0.9, 3) for q in ((131.8655, 37.2415),)])
    foreign = pr.geom(NE_LAND.intersection(clipLL).difference(KOREA.buffer(0.02))).intersection(rect)
    lakes = [ellipse(lo, la, rx, ry, rot, pr) for _, lo, la, rx, ry, rot in D.LAKES]
    lakes = [l.intersection(jp) for l in lakes]; lakes = [l for l in lakes if not l.is_empty and l.area > 1]
    lake_u = unary_union(lakes).simplify(cfg['tol'])
    jp_dry = jp.difference(lake_u)

    # 칸마다 땅 비율 (4×4 표본)
    ss = 4; sc = ss / cs
    a_jp = np.asarray(raster(polys_of(jp_dry), gw * ss, gh * ss, sc), np.float32)
    a_fr = np.asarray(raster(polys_of(foreign), gw * ss, gh * ss, sc), np.float32)
    def blk(a): return a.reshape(gh, ss, gw, ss).mean(axis=(1, 3))
    f_jp, f_fr = blk(a_jp), blk(a_fr)
    # 지역(옛 지방) 칸
    codes = [''] + sorted(set(REGION_OF.values())) + ['FOREIGN']
    img = Image.new('L', (gw * ss, gh * ss), 0)
    for nm, g in PREF:
        gg = g.intersection(clipLL)
        if gg.is_empty: continue
        raster(polys_of(pr.geom(gg)), gw * ss, gh * ss, sc, codes.index(REGION_OF[nm]), img)
    a_rg = np.asarray(img)
    # 고도 표본
    ys, xs = np.mgrid[0:gh * ss, 0:gw * ss]
    lon, lat = pr.L((xs + 0.5) / sc, (ys + 0.5) / sc)
    el = DEM.sample(lon, lat); el = np.where(a_jp > 0, np.maximum(el, 0), np.nan)
    elb = el.reshape(gh, ss, gw, ss)
    with np.errstate(all='ignore'):
        emean = np.nanmean(elb, axis=(1, 3)); emax = np.nanmax(elb, axis=(1, 3)); emin = np.nanmin(elb, axis=(1, 3))
    relief = np.nan_to_num(emax - emin); emean = np.nan_to_num(emean)

    grid = np.zeros((gh, gw), np.uint8); reg = np.zeros((gh, gw), np.uint8); ctry = np.zeros((gh, gw), np.uint8)
    land = f_jp >= 0.42; fl = (~land) & (f_fr >= 0.42)
    th = cfg['terr']
    t = np.full((gh, gw), T_OPEN, np.uint8)
    t[(relief > th['forest_r']) | (emean > th['forest_e'])] = T_FOREST
    t[(relief > th['hills_r']) | (emean > th['hills_e'])] = T_HILLS
    t[(relief > th['mount_r']) | (emean > th['mount_e'])] = T_MOUNT
    # 통행 불가: 고산 (평균 고도) 또는 높고 험한 산지 (평균 고도 + 칸 안 기복). 가도가 지나는 칸만 고개로 열린다.
    t[(emean > th['impass_e']) | ((emean > th['impass2_e']) & (relief > th['impass2_r']))] = T_IMPASS
    # 습지: 해발 몇 m 안 되는 평탄한 저지 (근세의 늪·갯벌·소택지. 메이지 이후 간척·배수로 사라진 곳)
    if th.get('marsh_cell'):
        t[(emean < th['marsh_e']) & (relief < th['marsh_r']) & ((t == T_OPEN) | (t == T_FOREST))] = T_MARSH
    # 에조치 1868: 사람 손이 닿지 않은 숲과 습원
    if cfg.get('ezoWild'):
        cy = np.arange(gh)[:, None] * cs + cs / 2; cx = np.arange(gw)[None, :] * cs + cs / 2
        lo, la = pr.L(cx + 0 * cy, cy + 0 * cx)
        ezo = (la > 41.95) | ((la > 41.55) & (lo > 140.95))
        t[ezo & (t == T_OPEN)] = T_FOREST
    grid[:] = t
    grid[~land & ~fl] = F_WATER
    grid[fl] = T_OPEN; reg[fl] = 1
    # 지역 코드: 칸 가운데 표본의 값 (없으면 가장 흔한 값)
    rb = a_rg.reshape(gh, ss, gw, ss)
    for y in range(gh):
        for x in range(gw):
            if not land[y, x]: continue
            v = rb[y, :, x, :].ravel(); v = v[v > 0]
            ctry[y, x] = np.bincount(v).argmax() if len(v) else 0
    ctry[fl] = codes.index('FOREIGN')

    def cell_of(x, y): return min(gh - 1, max(0, int(y // cs))), min(gw - 1, max(0, int(x // cs)))
    def stamp_line(pts, flag, step=None):
        step = step or cs / 3; n = 0; prev = None
        def put(cy_, cx_):
            if grid[cy_, cx_] & F_WATER or reg[cy_, cx_]: return False
            grid[cy_, cx_] |= flag
            if flag in (F_ROAD, F_RAIL) and (grid[cy_, cx_] & 7) == T_IMPASS: grid[cy_, cx_] = (grid[cy_, cx_] & 0xF8) | T_MOUNT
            return True
        for (x1, y1), (x2, y2) in zip(pts[:-1], pts[1:]):
            L = math.hypot(x2 - x1, y2 - y1); k = max(1, int(L / step))
            for j in range(k + 1):
                f = j / k; cy_, cx_ = cell_of(x1 + (x2 - x1) * f, y1 + (y2 - y1) * f)
                # 대각선으로만 이어지면 모서리를 못 지나므로, 산속 고갯길은 옆 칸 하나를 더 연다
                if flag in (F_ROAD, F_RAIL) and prev and prev[0] != cy_ and prev[1] != cx_:
                    a, b = (prev[0], cx_), (cy_, prev[1])
                    if (grid[a] & 7) == T_IMPASS and (grid[b] & 7) == T_IMPASS: put(*a)
                prev = (cy_, cx_)
                if put(cy_, cx_): n += 1
        return n

    # 하천
    riv1, riv2, acc, _ = dem_rivers(pr, polys_of(jp), polys_of(lake_u), cfg['rres'], cfg['A1'], cfg['A2'])
    for ln in dem_rivers_flag(riv1, riv2, cfg):
        stamp_line(ln, F_RIVER, cs / 2)
    # 길·철도
    proj_pts = lambda pts: [tuple(float(v) for v in pr.P(lo, la)) for lo, la in pts]
    eg, em, elk = elev_grid(pr, polys_of(jp), polys_of(lake_u), cfg['cres'])
    cont, nv = contours(eg, em, elk, cfg['cres'], cfg['levels'], cfg['cres'] * 0.45, cfg['cres'] * 6)
    print('  등고선', len(cont), '고리', nv, '점', flush=True)
    rt_road, rt_rail = Router(eg, em, elk, cfg['cres'], 70), Router(eg, em, elk, cfg['cres'], 28)
    codh = ferries(pr, cfg)
    ways = [(c, proj_pts(p), cfg.get('codh_r', 3.5)) for c, p in cfg['roads'] if c != 3] + [(c, proj_pts(p), cfg.get('codh_r', 3.5) * 0.75) for c, p in cfg.get('roads2', [])]
    cpos = [tuple(float(v) for v in pr.P(c[2], c[3])) for c in cfg['cities']]
    if os.environ.get('DUMP'): import pickle; pickle.dump((codh, ways, rt_road, cfg['cres'], cpos, cfg.get('cmove', 2.5), jp_dry, rect), open(os.environ['DUMP'] + mid + '.pkl', 'wb'))
    roads, cpos = RN.weave(codh, ways, rt_road, cfg['cres'], chaikin, trim_hand, cpos, cfg.get('cmove', 2.5), land=jp_dry, rect=rect)
    print('  길: 나루', sum(1 for c, _ in codh if c == 3), '경유지 길', len(ways), flush=True)
    for c, p in roads:
        if c != 3: stamp_line(p, F_ROAD)
    rails = [rt_rail.line(proj_pts(p), cfg['cres'] * 0.6) for p in cfg.get('rails', [])]
    for p in rails: stamp_line(p, F_RAIL)
    peaks = [[nm] + [round(float(v), 1) for v in pr.P(lo, la)] for nm, lo, la in D.PEAKS if box(*cfg['bbox']).contains(box(lo, la, lo, la))]
    # 성곽: 반경 안의 칸에 요새 표시 (시나리오의 fortSide 쪽이 지킬 때 방어 보너스)
    fort_rings = []
    for lo, la, rk in cfg.get('forts', []):
        fx, fy = (float(v) for v in pr.P(lo, la)); fort_rings.append([round(fx, 1), round(fy, 1), rk])
        for rr in range(gh):
            for cc in range(gw):
                if math.hypot((cc + 0.5) * cs - fx, (rr + 0.5) * cs - fy) <= rk and not (grid[rr, cc] & F_WATER):
                    grid[rr, cc] |= F_FORT

    # 도시
    road_u = unary_union([LineString(p) for c, p in roads if c != 3])
    cities, kanji, castle, stars = [], {}, [], []
    for (ko, kj, lo, la, size, port, fl_), (x, y) in zip(cfg['cities'], cpos):
        r, c = cell_of(x, y)
        if (grid[r, c] & F_WATER or reg[r, c]) and road_u.distance(Point(x, y)) > 0.1:   # 길 위에 놓은 마을은 그대로 둔다
            best = None
            for dy in range(-2, 3):
                for dx in range(-2, 3):
                    rr, cc = r + dy, c + dx
                    if 0 <= rr < gh and 0 <= cc < gw and not (grid[rr, cc] & F_WATER) and not reg[rr, cc]:
                        d = math.hypot((cc + 0.5) * cs - x, (rr + 0.5) * cs - y)
                        if best is None or d < best[0]: best = (d, rr, cc)
            if best:
                _, rr, cc = best; x = x + ((cc + 0.5) * cs - x) * 0.7; y = y + ((rr + 0.5) * cs - y) * 0.7
                r, c = cell_of(x, y)
                if grid[r, c] & F_WATER: x, y = (cc + 0.5) * cs, (rr + 0.5) * cs; r, c = rr, cc
        if size >= 3 and not grid[r, c] & F_WATER: grid[r, c] = (grid[r, c] & 0xF8) | T_URBAN
        cities.append([ko, round(x, 2), round(y, 2), size, port]); kanji[ko] = kj
        if 'c' in fl_: castle.append(ko)
        if 's' in fl_: stars.append([round(x, 1), round(y, 1)])

    # 가도망 (회전 엔진용)
    links = [tuple(float(v) for v in pr.P(lo1, la1)) + tuple(float(v) for v in pr.P(lo2, la2)) + (c,) for lo1, la1, lo2, la2, c in cfg.get('links', [])]
    height = lambda x, y: float(eg[min(eg.shape[0] - 1, max(0, int(y / cfg['cres']))), min(eg.shape[1] - 1, max(0, int(x / cfg['cres'])))])
    graph, nv_, ne_, comps = RN.to_graph(roads, height, cfg.get('gstep', 2.0), links)
    print('  가도망 꼭짓점', nv_, '변', ne_, '연결 요소', comps, flush=True)
    # 도로 없는 높은 땅은 막는다 (자연스러운 경계: 매끈한 고도장의 등치선, 판정: 칸의 절반 이상이 막힌 곳)
    def frac_cells(mask, landf, res):
        hh, ww = mask.shape; rr, cc = np.mgrid[0:hh, 0:ww]
        gy = np.clip(((rr + 0.5) * res // cs).astype(int), 0, gh - 1); gx = np.clip(((cc + 0.5) * res // cs).astype(int), 0, gw - 1)
        tot = np.zeros((gh, gw)); hit = np.zeros((gh, gw))
        np.add.at(tot, (gy[landf], gx[landf]), 1); np.add.at(hit, (gy[mask & landf], gx[mask & landf]), 1)
        return hit / np.maximum(tot, 1)
    city_w = [tuple(float(v) for v in pr.P(lo, la)) for _, _, lo, la, *_ in cfg['cities']]
    city_cells = {cell_of(x, y) for x, y in [(c[1], c[2]) for c in cities]}
    impass_r = marsh_r = None
    if cfg.get('block'):
        T, rp = cfg['block']
        Ff, landf = block_field(eg, em, elk, cfg['cres'], [p for c, p in roads if c != 3] + rails, city_w, T, rp)
        fr = frac_cells(Ff > 0, landf, cfg['cres'])
        prot = ((grid & (F_ROAD | F_RAIL)) > 0) | ((grid & F_WATER) > 0) | (reg > 0)
        for rc in city_cells: prot[rc] = True
        nb = (fr >= 0.5) & ~prot
        grid[nb] = (grid[nb] & 0xF8) | T_IMPASS
        # 고갯길이 칸 모서리로만 이어지면 옆 칸 하나를 연다 (낮은 쪽)
        hit = fr
        nfix = 0
        for c, p in roads + [(1, q) for q in rails]:
            if c == 3: continue
            prev = None
            for (x1, y1), (x2, y2) in zip(p[:-1], p[1:]):
                L = math.hypot(x2 - x1, y2 - y1); k = max(1, int(L / (cs / 4)))
                for j in range(k + 1):
                    cur = cell_of(x1 + (x2 - x1) * j / k, y1 + (y2 - y1) * j / k)
                    if prev and prev[0] != cur[0] and prev[1] != cur[1]:
                        a, b = (prev[0], cur[1]), (cur[0], prev[1])
                        if (grid[a] & 7) == T_IMPASS and (grid[b] & 7) == T_IMPASS:
                            o = a if hit[a] <= hit[b] else b; grid[o] = (grid[o] & 0xF8) | T_MOUNT; nfix += 1
                    prev = cur
        impass_r = field_rings(Ff, cfg['cres'], cfg['cres'] * 0.5, cfg['cres'] ** 2 * 6)
        print('  막힌 땅', int(((grid & 7) == T_IMPASS).sum()), '칸, 고개 보정', nfix, flush=True)
    if th.get('marsh_e'):
        from scipy import ndimage
        landf = em & ~elk
        es = ndimage.gaussian_filter(np.where(landf, eg, 0), 1.0 / cfg['cres']) / np.maximum(ndimage.gaussian_filter(landf.astype(float), 1.0 / cfg['cres']), 1e-3)
        Fm = th['marsh_e'] - es
        if cfg.get('ezoWild'):   # 에조치: 사람 손이 닿지 않은 저지 습원은 더 높은 곳까지
            hh, ww = es.shape; yy, xx = np.mgrid[0:hh, 0:ww]; lo_, la_ = pr.L((xx + 0.5) * cfg['cres'], (yy + 0.5) * cfg['cres'])
            ez = (la_ > 41.95) | ((la_ > 41.55) & (lo_ > 140.95)); Fm = np.where(ez, 22 - es, Fm)
        idx = ndimage.distance_transform_edt(~landf, return_distances=False, return_indices=True); Fm = Fm[idx[0], idx[1]]
        frm = frac_cells(Fm > 0, landf, cfg['cres'])
        tc = grid & 7
        mm = (frm >= 0.5) & ((tc == T_OPEN) | (tc == T_FOREST) | (tc == T_MARSH)) & ((grid & F_WATER) == 0)
        grid[mm] = (grid[mm] & 0xF8) | T_MARSH
        marsh_r = field_rings(Fm, cfg['cres'], cfg['cres'] * 0.4, cfg['cres'] ** 2 * 4)

    # 해안선·호수·이웃 땅 고리
    def rings(g, tol, minA):
        out = []
        for p in polys_of(g):
            if p.area < minA: continue
            q = p.simplify(tol)
            if q.is_empty or q.area < minA: continue
            for pp in polys_of(q):
                out.append(enc_ring(list(pp.exterior.coords)[:-1]))
        return out
    tol = cfg['tol']
    land_r = rings(jp, 0.01, cfg['minIsland']) + rings(foreign, tol * 2, 20)
    lake_r = rings(lake_u, 0.01, 1)
    neu_r = rings(foreign, tol * 2, 20)
    def enc_line(c, pts): return [c] + [int(round(v * 10)) for p in pts for v in p]
    # 통행 불가 산지와 습지의 테두리 (칸을 합쳐 조금 다듬는다): 그림과 게임 판정이 같은 칸을 쓴다
    def cell_rings(mask, sm):
        bx = [box(c * cs, r * cs, (c + 1) * cs, (r + 1) * cs) for r, c in zip(*np.nonzero(mask))]
        if not bx: return []
        u = unary_union(bx).buffer(cs * sm, join_style=1).buffer(-cs * sm * 1.6, join_style=1).buffer(cs * sm * 0.6, join_style=1)
        out = []
        def sm_ring(co):   # 닫힌 고리 다듬기: 칸 모서리를 깎아 등고선처럼 보이게
            co = list(co)[:-1]
            for _ in range(3):
                n = len(co); co = [q for i in range(n) for q in ((0.75 * co[i][0] + 0.25 * co[(i + 1) % n][0], 0.75 * co[i][1] + 0.25 * co[(i + 1) % n][1]),
                                                            (0.25 * co[i][0] + 0.75 * co[(i + 1) % n][0], 0.25 * co[i][1] + 0.75 * co[(i + 1) % n][1]))]
            return co
        for pp in polys_of(u.simplify(cs * 0.12)):
            if pp.area < cs * cs * 0.3: continue
            out.append(enc_ring(sm_ring(pp.exterior.coords)))
            for h in pp.interiors: out.append(enc_ring(sm_ring(h.coords)))
        return out
    terr_c = grid & 7; wet = (grid & F_WATER) > 0
    if impass_r is None: impass_r = cell_rings((terr_c == T_IMPASS) & ~wet, 0.35)
    if marsh_r is None: marsh_r = cell_rings((terr_c == T_MARSH) & ~wet, 0.3)
    rivers = [enc_line(1, l) for l in riv1 if len(l) > 2] + [enc_line(2, l) for l in riv2 if len(l) > 2]
    roads_e = [enc_line(c, p) for c, p in roads]
    rails_e = [[int(round(v * 10)) for pt in p for v in pt] for p in rails]

    P2 = lambda lo, la: [round(float(v), 1) for v in pr.P(lo, la)]
    b64 = lambda a: base64.b64encode(a.astype(np.uint8).tobytes()).decode()
    raw = {
        'id': mid, 'name': cfg['name'], 'bbox': [round(v, 3) for v in cfg['bbox']], 'kx': round(KX * math.cos(math.radians((lat_a + lat_b) / 2)), 4), 'ky': KY,
        'W': round(gw * cs, 1), 'H': round(gh * cs, 1), 'cs': cs, 'gw': gw, 'gh': gh,
        'proj': {'lon0': LON0, 'x0': round(pr.xmin, 3), 'kx': KX, 'lat1': lat_b},
        'regions': {}, 'ctry': b64(ctry), 'ctryCodes': codes, 'grid': b64(grid), 'reg': b64(reg),
        'land': land_r, 'lakes': lake_r, 'neutral': neu_r, 'rivers': rivers, 'roads': roads_e, 'rails': rails_e,
        'forts': [], 'fortRings': fort_rings, 'cities': cities, 'labels': [],
        'contours': cont, 'clevels': cfg['levels'], 'peaks': peaks, 'impass': impass_r, 'marsh': marsh_r, 'graph': graph,
        'ridges': ridge_lines(eg, em, cfg['cres'], acc), 'style': 'daedong', 'kanji': kanji, 'castle': castle, 'stars': stars,
        'provinces': [[nm] + P2(lo, la) for nm, lo, la in cfg['provinces']],
        'seas': [[nm] + P2(lo, la) + [ang] for nm, lo, la, ang in cfg['seas']],
        'compass': [P2(lo, la) for lo, la in cfg['compass']],
        'lakeNames': [[nm] + P2(lo, la) for nm, lo, la, *_ in D.LAKES if box(*cfg['bbox']).contains(box(lo, la, lo, la))],
        'title': cfg['title'],
    }
    # 경위선 (1도 간격): 지도 안에서 그릴 범위
    raw['grat'] = {'lat': [math.ceil(lat_a), math.floor(lat_b)], 'lon': [math.floor(lon_a - 3), math.ceil(lon_b + 3)]}
    tc = np.bincount(grid[~(grid & F_WATER).astype(bool)] & 7, minlength=8)
    print('  격자', gw, 'x', gh, '지형', dict(zip(['평지', '숲', '습지', '구릉', '산악', '도시', '사막', '불가'], tc.tolist())),
          '길 칸', int(((grid & F_ROAD) > 0).sum()), '강 칸', int(((grid & F_RIVER) > 0).sum()), '하천선', len(rivers), flush=True)
    return raw

def dem_rivers_flag(riv1, riv2, cfg):
    # 큰 강(A2 이상)만 '강을 건넌다' 칸으로 찍는다
    return riv2

# ---------------------------------------------------------------- 설정
TERR = dict(forest_r=150, forest_e=170, hills_r=330, hills_e=400, mount_r=650, mount_e=850, impass_e=99999, impass2_e=99999, impass2_r=0, marsh_e=3)
CFGS = [
    dict(id='korea', name='한반도 (대동여지도)', bbox=[123.55, 32.95, 132.15, 43.15], cs=6, terr=TERR,
         cres=1.0, levels=[120, 300, 600, 1000, 1500, 2000],
         rres=1.0, A1=300, A2=1500, tol=0.3, minIsland=2,
         roads=D.ROADS, cities=D.CITIES, provinces=D.PROVINCES, seas=D.SEAS, compass=D.COMPASS,
         title={'t': '大東輿地圖', 's': '古山子 校刊', 'at': [130.95, 36.15]}, block=(700, 3.0), links=D.LINKS, forts=[], gstep=1.6, cmove=2.0),
]

if __name__ == '__main__':
    out = {cfg['id']: build(cfg) for cfg in CFGS}
    js = 'const MAPDATA = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n'
    open(OUT, 'w', encoding='utf-8').write(js)
    print('출력', OUT, len(js) // 1024, 'KB')
