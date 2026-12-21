# -*- coding: utf-8 -*-
"""
전선 사령부 · 일본 — 지도 자료(MAPDATA) 만들기

  python3 build_maps.py <자료 폴더> <출력 mapdata.js>

자료 폴더에 있어야 하는 것
  jp.geojson              일본 도도부현 경계 (github.com/dataofjapan/land)
  land.geojson            Natural Earth 10m land (이웃 나라 땅)
  ne_10m_lakes.geojson    Natural Earth 10m lakes (비와호)
  tiles/8_x_y.png         Mapzen terrarium 고도 타일 (줌 8)

투영: 이노 다다타카의 「대일본연해여지전도」 소도(小圖)처럼 교토를 지나는 자오선을
가운데(中度)로 삼는 상송(정현) 도법. x = (경도 - 교토) · 111.32 · cos(위도), y = (북쪽 끝 위도 - 위도) · 110.57
하천은 고도 자료에서 물 흐름(우선 범람·누적 유량)을 계산해 뽑는다.
"""
import base64, heapq, json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw
from shapely.geometry import shape, box, Polygon, MultiPolygon, LineString, Point
from shapely.ops import unary_union
from shapely import affinity

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import jpdata as D

DL, OUT = sys.argv[1], sys.argv[2]
LON0 = 135.7681          # 교토 (中度)
KX, KY = 111.32, 110.57
T_OPEN, T_FOREST, T_MARSH, T_HILLS, T_MOUNT, T_URBAN, T_DESERT, T_IMPASS = range(8)
F_ROAD, F_RAIL, F_RIVER, F_WATER, F_FORT = 8, 16, 32, 64, 128

REGION_OF = {
    '北海道': 'EZO', '青森県': 'OU', '岩手県': 'OU', '宮城県': 'OU', '秋田県': 'OU', '山形県': 'OU', '福島県': 'OU',
    '新潟県': 'ECHIGO', '茨城県': 'KANTO', '栃木県': 'KANTO', '群馬県': 'KANTO', '埼玉県': 'KANTO', '千葉県': 'KANTO', '東京都': 'KANTO', '神奈川県': 'KANTO',
    '山梨県': 'KOSHIN', '長野県': 'KOSHIN', '富山県': 'HOKURIKU', '石川県': 'HOKURIKU', '福井県': 'HOKURIKU',
    '岐阜県': 'TOKAI', '静岡県': 'TOKAI', '愛知県': 'TOKAI', '三重県': 'TOKAI',
    '滋賀県': 'KINKI', '京都府': 'KINKI', '大阪府': 'KINKI', '兵庫県': 'KINKI', '奈良県': 'KINKI', '和歌山県': 'KINKI',
    '鳥取県': 'CHUGOKU', '島根県': 'CHUGOKU', '岡山県': 'CHUGOKU', '広島県': 'CHUGOKU', '山口県': 'CHUGOKU',
    '徳島県': 'SHIKOKU', '香川県': 'SHIKOKU', '愛媛県': 'SHIKOKU', '高知県': 'SHIKOKU',
    '福岡県': 'CHIKUZEN', '佐賀県': 'HIZEN', '長崎県': 'HIZEN', '熊本県': 'HIGO', '大分県': 'BUNGO', '宮崎県': 'HYUGA', '鹿児島県': 'SATSUMA',
}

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
JP = json.load(open(os.path.join(DL, 'jp.geojson')))
PREF = [(f['properties']['nam_ja'], shape(f['geometry']).buffer(0)) for f in JP['features'] if f['properties']['nam_ja'] != '沖縄県']
JAPAN = unary_union([g for _, g in PREF])
NE = json.load(open(os.path.join(DL, 'land.geojson')))
NE_LAND = unary_union([shape(f['geometry']).buffer(0) for f in NE['features'] if shape(f['geometry']).intersects(box(120, 25, 155, 52))])
LK = json.load(open(os.path.join(DL, 'ne_10m_lakes.geojson')))
BIWA = [shape(f['geometry']) for f in LK['features'] if (f['properties'].get('name') or '').startswith('Biwa')]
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
    return trace(A1), trace(A2), acc.reshape(h, w), m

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


def road_graph(roads, eg, res, step, merge_r, end_r, links):
    """가도망: 길을 step km마다 꼭짓점으로 나누고, 다른 길의 꼭짓점과 merge_r 안이면 합친다 (갈림길).
    길 끝은 end_r 안의 아무 꼭짓점에나 붙인다. links: 나루·해협처럼 따로 잇는 [(x1,y1,x2,y2,cls)].
    결과: v = [x*10, y*10, 고도m, ...], e = [a, b, 등급, ...] (등급 1 샛길, 2 큰 가도, 3 뱃길)"""
    V, E, grid = [], {}, {}
    G = 2.0
    def key(x, y): return int(x // G), int(y // G)
    def near(x, y, r, line_id=None):
        kx, ky = key(x, y); best, bd = None, r
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for i in grid.get((kx + dx, ky + dy), ()):
                    if line_id is not None and V[i][3] == line_id: continue
                    d = math.hypot(V[i][0] - x, V[i][1] - y)
                    if d < bd: best, bd = i, d
        return best
    def add(x, y, lid):
        r_, c_ = min(eg.shape[0] - 1, max(0, int(y / res))), min(eg.shape[1] - 1, max(0, int(x / res)))
        V.append([x, y, float(eg[r_, c_]), lid]); grid.setdefault(key(x, y), []).append(len(V) - 1); return len(V) - 1
    def edge(a, b, c):
        if a == b: return
        k = (min(a, b), max(a, b)); E[k] = max(E.get(k, 0), c)
    order = sorted(range(len(roads)), key=lambda i: {2: 0, 1: 1, 3: 2}[roads[i][0]])
    for lid in order:
        c, pts = roads[lid]
        if len(pts) < 2: continue
        ls = LineString(pts); L = ls.length; n = max(1, int(round(L / step)))
        seq = []
        for j in range(n + 1):
            p = ls.interpolate(j / n, normalized=True); x, y = p.x, p.y
            end = j == 0 or j == n
            i = near(x, y, end_r if end else merge_r, lid)
            if i is None: i = add(x, y, lid)
            if not seq or seq[-1] != i: seq.append(i)
        for a, b in zip(seq[:-1], seq[1:]): edge(a, b, c)
    for x1, y1, x2, y2, c in links:
        # 해협 끝은 6 km 안의 가장 가까운 꼭짓점 (격자 칸보다 넓게 찾는다)
        def far(x, y, r=6.0):
            d = [(math.hypot(V[i][0] - x, V[i][1] - y), i) for i in range(len(V))]
            d = min(d) if d else (1e9, None)
            return d[1] if d[0] <= r else None
        a = far(x1, y1); b = far(x2, y2)
        if a is not None and b is not None: edge(a, b, c)
    # 연결 요소
    par = list(range(len(V)))
    def f(i):
        while par[i] != i: par[i] = par[par[i]]; i = par[i]
        return i
    for a, b in E: par[f(a)] = f(b)
    from collections import Counter
    comp = Counter(f(i) for i in range(len(V)))
    v = [int(round(t)) for x, y, el, _ in V for t in (x * 10, y * 10, el)]
    e = [t for (a, b), c in E.items() for t in (a, b, c)]
    return {'v': v, 'e': e}, len(V), len(E), sorted(comp.values(), reverse=True)[:6]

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


# ---------------------------------------------------------------- 에도 주요 가도 (CODH)
# ROIS-DS 인문학 오픈데이터 공동이용센터 「江戸主要街道データセット」 (doi:10.20676/00000452, CC BY-SA 4.0)
CODH_PATH = os.path.join(DL, 'edo-road-v4.geojson')
CODH = json.load(open(CODH_PATH, encoding='utf-8'))['features'] if os.path.exists(CODH_PATH) else []
JAPAN_P = None
# 오늘날 해안선은 매립지가 넓어 뱃길을 땅으로 본다: 알려진 나루는 따로 적는다 (東海道 七里の渡し: 宮 → 桑名)
CODH_FERRY = [('東海道', (136.906, 35.120), (136.690, 35.062))]
def on_land(lon, lat):
    global JAPAN_P
    if JAPAN_P is None:
        from shapely.prepared import prep
        JAPAN_P = prep(JAPAN.buffer(0.004))
    return JAPAN_P.contains(Point(lon, lat))

def codh_roads(pr, cfg):
    """CODH 노선을 그대로 쓴다. 바다·호수를 건너는 구간(나루)은 따로 떼어 3번(뱃길)으로 둔다."""
    bb = box(*cfg['bbox']).buffer(0.3); major = cfg.get('codh_major', set()); out = []
    for f in CODH:
        nm = f['properties']['name']; cls = 2 if nm in major or f['properties']['numbering'] in major else 1
        cc = [tuple(c[:2]) for c in f['geometry']['coordinates']]
        if not LineString(cc).intersects(bb): continue
        fer = set()
        for fn, A, B in CODH_FERRY:
            if fn != nm: continue
            ia = min(range(len(cc)), key=lambda i: (cc[i][0] - A[0]) ** 2 + (cc[i][1] - A[1]) ** 2)
            ib = min(range(len(cc)), key=lambda i: (cc[i][0] - B[0]) ** 2 + (cc[i][1] - B[1]) ** 2)
            fer |= set(range(min(ia, ib), max(ia, ib)))
        land, ferry = [cc[0]], []
        def flush_land():
            if len(land) > 1: out.append((cls, land[:]))
        for i, (a, b) in enumerate(zip(cc[:-1], cc[1:])):
            km = math.hypot((b[0] - a[0]) * KX * math.cos(math.radians(a[1])), (b[1] - a[1]) * KY)
            wet = i in fer or (km > 1.2 and not on_land((a[0] + b[0]) / 2, (a[1] + b[1]) / 2))
            if wet:
                if not ferry: flush_land(); ferry = [a]
                ferry.append(b); land = [b]
            else:
                if ferry: out.append((3, ferry)); ferry = []
                land.append(b)
        if ferry: out.append((3, ferry))
        flush_land()
    res = []
    for c, pts in out:
        w = [tuple(float(v) for v in pr.P(lo, la)) for lo, la in pts]
        if c != 3:
            w = list(LineString(w).simplify(cfg['cres'] * 0.3).coords)
            if len(w) > 2: w = chaikin(w, 1)
        res.append((c, w))
    return res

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
    jp = pr.geom(JAPAN.intersection(clipLL)).intersection(rect)
    foreign = pr.geom(NE_LAND.intersection(clipLL).difference(JAPAN.buffer(0.02))).intersection(rect)
    lakes = [pr.geom(b) for b in BIWA] + [ellipse(lo, la, rx, ry, rot, pr) for _, lo, la, rx, ry, rot in D.LAKES]
    lakes = [l.intersection(jp) for l in lakes]; lakes = [l for l in lakes if not l.is_empty and l.area > 1]
    lake_u = unary_union(lakes)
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
    codh = codh_roads(pr, cfg)
    hand = trim_hand([(c, proj_pts(p)) for c, p in cfg['roads']], codh, cfg.get('codh_r', 3.5))
    roads = codh + [(c, rt_road.line(p, cfg['cres'] * 0.6)) for c, p in hand]
    # 지방 가도·脇往還 (경유지 지명 → 좌표): 이미 그은 길과 겹치는 부분은 버린다
    side = trim_hand([(c, proj_pts(p)) for c, p in cfg.get('roads2', [])], roads, cfg.get('codh_r', 3.5)) if cfg.get('roads2') else []
    roads += [(c, rt_road.line(p, cfg['cres'] * 0.6)) for c, p in side]
    print('  가도: CODH', sum(1 for c, _ in codh if c != 3), '나루', sum(1 for c, _ in codh if c == 3), '보조', len(hand), '지방', len(side), flush=True)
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
    cities, kanji, castle, stars = [], {}, [], []
    for ko, kj, lo, la, size, port, fl_ in cfg['cities']:
        x, y = (float(v) for v in pr.P(lo, la))
        r, c = cell_of(x, y)
        if grid[r, c] & F_WATER or reg[r, c]:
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
        cities.append([ko, round(x, 1), round(y, 1), size, port]); kanji[ko] = kj
        if 'c' in fl_: castle.append(ko)
        if 's' in fl_: stars.append([round(x, 1), round(y, 1)])

    # 가도망 (회전 엔진용)
    links = [tuple(float(v) for v in pr.P(lo1, la1)) + tuple(float(v) for v in pr.P(lo2, la2)) + (c,) for lo1, la1, lo2, la2, c in cfg.get('links', [])]
    graph, nv_, ne_, comps = road_graph([(c, p) for c, p in roads], eg, cfg['cres'], cfg.get('gstep', 2.0), cfg.get('gmerge', 0.9), cfg.get('gend', 2.5), links)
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
    land_r = rings(jp, tol, cfg['minIsland']) + rings(foreign, tol * 2, 20)
    lake_r = rings(lake_u, tol, 1)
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
        'style': 'ino', 'kanji': kanji, 'castle': castle, 'stars': stars,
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

# ---------------------------------------------------------------- 전국 지도: 지방 가도와 마을, 규슈는 규슈 지도의 것
OLD_KJ = str.maketrans('沢亀塩広浜関辺青徳姫児荘発横軽条国万桜来恵気楽黒渋豊竜斎県舘', '澤龜鹽廣濱關邊靑德姬兒莊發橫輕條國萬櫻來惠氣樂黑澁豐龍齋縣館')
KJ_FIX = {'常陸大宮市': '大宮', '鹿嶋市': '鹿島', '香取市': '佐原', '筑西市': '下館', '那須烏山市': '烏山', 'ひたちなか市': '那珂湊', '甲州市': '塩山',
          '都留市': '谷村', '魚沼市': '小出', '大和郡山市': '郡山', '丹波篠山市': '篠山', '常陸太田市': '太田', '富士宮市': '大宮', '郡上市': '八幡', '美濃市': '上有知', '春野': '秋葉',
          '小野新町': '小野新町', '五日市': '五日市', '塙町': '塙', '呉市': '呉', '関市': '関', '森町': '森', '河内長野市': '長野'}
KO_FIX = {'福島町': '마쓰마에 후쿠시마', '福岡': '난부 후쿠오카', '古川': '오사키 후루카와', '小松': '오키타마 고마쓰', '塙町': '무쓰 하나와', '常陸大宮市': '히타치 오미야',
          '植田': '이와키 우에다', '一宮': '가즈사 이치노미야', '金沢': '무사시 가나자와', '草津町': '조슈 구사쓰', '森町': '엔슈 모리', '白川村': '히다 시라카와',
          '大野市': '에치젠 오노', '大和郡山市': '야마토 고리야마', '勝山市': '에치젠 가쓰야마', '勝山': '미마사카 가쓰야마', '本荘': '데와 혼조', '春野': '아키하'}
KY_SKIP = {'다바루자카', '기치지 고개', '구시키노 해안', '후키아게하마', '가이몬다케', '시로야마', '아리아케 해안', '미야자키 해안', '에노다케'}

def kj_old(t):
    k = KJ_FIX.get(t)
    if k is None:
        k = t
        if len(k) >= 3 and k[-1] in '市町村' and not k.endswith('町村'): k = k[:-1]
    return k.translate(OLD_KJ)

def jp_extra():
    """roads_jp2.json (resolve_roads.py 결과) 과 규슈 지도의 길·도시를 전국 지도 설정에 더한다"""
    J = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'roads_jp2.json'), encoding='utf-8'))
    in_ky = lambda p: all(lo < 132.2 and la < 34.05 for lo, la in p)
    roads = [r for r in D.ROADS_JP if not in_ky(r[1])] + list(D.ROADS_KY)
    roads2 = [(r['c'], [tuple(q) for q in r['pts']]) for r in J['roads']]
    cities = list(D.CITIES_JP)
    def km(lo, la, lo2, la2): return math.hypot((lo - lo2) * 111.32 * math.cos(math.radians(la)), (la - la2) * 110.57)
    def near(lo, la, r=4.0): return any(km(lo, la, c[2], c[3]) < r for c in cities)
    names = {c[0] for c in cities}; nk = nt = 0
    for ko, kj, lo, la, size, port, fl in D.CITIES_KY:
        if ko in KY_SKIP or near(lo, la) or ko in names: continue
        cities.append((ko, kj, lo, la, 1 if 'c' in fl else 0, port, 'c' if 'c' in fl else '')); names.add(ko); nk += 1
    for t in J['towns']:
        lo, la = t['lon'], t['lat']
        if near(lo, la): continue
        ko = KO_FIX.get(t['kj'], t['ko'])
        if ko in names: print('  마을 이름 겹침, 건너뜀:', ko, t['kj']); continue
        cities.append((ko, kj_old(t['kj']), lo, la, 1 if t['c'] else 0, 1 if t['port'] else 0, 'c' if t['c'] else '')); names.add(ko); nt += 1
    print('  전국 지도: 길', len(roads), '+ 지방', len(roads2), '· 도시', len(D.CITIES_JP), '+ 규슈', nk, '+ 마을', nt, flush=True)
    return roads, roads2, cities

# ---------------------------------------------------------------- 설정
TERR_JP = dict(forest_r=170, forest_e=180, hills_r=380, hills_e=420, mount_r=750, mount_e=900, impass_e=99999, impass2_e=99999, impass2_r=0, marsh_e=5)
TERR_KY = dict(forest_r=110, forest_e=150, hills_r=230, hills_e=330, mount_r=460, mount_e=750, impass_e=99999, impass2_e=99999, impass2_r=0, marsh_e=4)
TERR_KY45 = dict(TERR_KY, marsh_e=0)   # 1945: 저지는 이미 논과 간척지
CODH_MAJOR_JP = {'R001', 'R002', 'R003', 'R004', 'R005', 'R300', 'R400', 'R506', 'R600', 'R700', 'R700-1', 'R900', 'R901'}
CODH_MAJOR_KY = {'R900', 'R901', 'R902'}
BLOCK_JP, BLOCK_KY = int(os.environ.get('BLOCK_JP', 700)), int(os.environ.get('BLOCK_KY', 700))
TITLE_JP = {'t': '大日本沿海輿地全圖', 's': '伊能忠敬 測 · 文政四年 上呈', 'at': None}
CFGS = [
    dict(id='japan', name='일본 열도 (이노 소도)', bbox=[128.55, 30.95, 146.05, 45.62], cs=8, terr=TERR_JP, ezoWild=True,
         cres=1.25, levels=[150, 400, 800, 1300, 2000, 2700],
         rres=1.0, A1=600, A2=2600, tol=0.35, minIsland=6,
         roads=D.ROADS_JP, cities=D.CITIES_JP, provinces=D.PROVINCES_JP, seas=D.SEAS_JP, compass=D.COMPASS_JP,
         title=dict(TITLE_JP, at=[142.2, 33.2]), codh_major=CODH_MAJOR_JP, block=(BLOCK_JP, 4.0), links=[(130.939, 33.952, 130.941, 33.920, 3)], forts=[(139.93, 37.49, 6.5)]),
    dict(id='kyushu', name='규슈 (이노 중도)', bbox=[129.50, 30.95, 132.10, 34.02], cs=3, terr=TERR_KY, links=[(130.939, 33.952, 130.941, 33.920, 3)],
         cres=0.45, levels=[60, 200, 400, 650, 950, 1300, 1650],
         rres=0.5, A1=120, A2=420, tol=0.15, minIsland=1.5,
         roads=D.ROADS_KY, cities=D.CITIES_KY, provinces=D.PROVINCES_KY, seas=D.SEAS_KY, compass=D.COMPASS_KY,
         title={'t': '大日本沿海輿地全圖', 's': '九州 · 伊能忠敬 測', 'at': [131.85, 31.25]}, codh_major=CODH_MAJOR_KY, codh_r=2.5, block=(BLOCK_KY, 2.5), gstep=1.2, gmerge=0.6, gend=1.6, forts=[(130.706, 32.806, 4.5)]),
]

if __name__ == '__main__':
    out = {}
    CFGS[0]['roads'], CFGS[0]['roads2'], CFGS[0]['cities'] = jp_extra()
    for cfg in CFGS:
        out[cfg['id']] = build(cfg)
    # 1945 규슈: 같은 지형에 철도만 더한다
    if os.environ.get('NO_K45'): k45 = None
    else: k45 = dict(CFGS[1])
    if k45: k45['id'] = 'kyushu45'; k45['name'] = '규슈 (1945)'; k45['rails'] = D.RAILS_KY45; k45['forts'] = []; k45['terr'] = TERR_KY45
    if k45:
        out['kyushu45'] = build(k45)
        out['kyushu45']['contours'] = 'kyushu'   # 같은 땅: 등고선은 규슈 지도 것을 쓴다
    js = 'const MAPDATA = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n'
    open(OUT, 'w', encoding='utf-8').write(js)
    print('출력', OUT, len(js) // 1024, 'KB')
