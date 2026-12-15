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
from shapely.geometry import shape, box, Polygon, MultiPolygon, LineString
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
    t[(emean > th['impass_e']) & (relief > th['impass_r'])] = T_IMPASS
    # 에조치 1868: 사람 손이 닿지 않은 숲과 습원
    if cfg.get('ezoWild'):
        cy = np.arange(gh)[:, None] * cs + cs / 2; cx = np.arange(gw)[None, :] * cs + cs / 2
        lo, la = pr.L(cx + 0 * cy, cy + 0 * cx)
        ezo = (la > 41.95) | ((la > 41.55) & (lo > 140.95))
        t[ezo & (t == T_OPEN)] = T_FOREST
        t[ezo & (emean < 25) & (relief < 30)] = T_MARSH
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
        step = step or cs / 3; n = 0
        for (x1, y1), (x2, y2) in zip(pts[:-1], pts[1:]):
            L = math.hypot(x2 - x1, y2 - y1); k = max(1, int(L / step))
            for j in range(k + 1):
                f = j / k; cy_, cx_ = cell_of(x1 + (x2 - x1) * f, y1 + (y2 - y1) * f)
                if grid[cy_, cx_] & F_WATER or reg[cy_, cx_]: continue
                grid[cy_, cx_] |= flag; n += 1
                if flag in (F_ROAD, F_RAIL) and (grid[cy_, cx_] & 7) == T_IMPASS: grid[cy_, cx_] = (grid[cy_, cx_] & 0xF8) | T_MOUNT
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
    roads = [(c, rt_road.line(proj_pts(p), cfg['cres'] * 0.6)) for c, p in cfg['roads']]
    for c, p in roads: stamp_line(p, F_ROAD)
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
        'contours': cont, 'clevels': cfg['levels'], 'peaks': peaks,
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

# ---------------------------------------------------------------- 설정
TERR_JP = dict(forest_r=170, forest_e=180, hills_r=380, hills_e=420, mount_r=750, mount_e=900, impass_e=1900, impass_r=1300)
TERR_KY = dict(forest_r=110, forest_e=150, hills_r=230, hills_e=330, mount_r=460, mount_e=750, impass_e=99999, impass_r=99999)
TITLE_JP = {'t': '大日本沿海輿地全圖', 's': '伊能忠敬 測 · 文政四年 上呈', 'at': None}
CFGS = [
    dict(id='japan', name='일본 열도 (이노 소도)', bbox=[128.55, 30.95, 146.05, 45.62], cs=8, terr=TERR_JP, ezoWild=True,
         cres=1.25, levels=[150, 400, 800, 1300, 2000, 2700],
         rres=1.0, A1=600, A2=2600, tol=0.35, minIsland=6,
         roads=D.ROADS_JP, cities=D.CITIES_JP, provinces=D.PROVINCES_JP, seas=D.SEAS_JP, compass=D.COMPASS_JP,
         title=dict(TITLE_JP, at=[142.2, 33.2]), forts=[(139.93, 37.49, 6.5)]),
    dict(id='kyushu', name='규슈 (이노 중도)', bbox=[129.50, 30.95, 132.10, 34.02], cs=3, terr=TERR_KY,
         cres=0.45, levels=[60, 200, 400, 650, 950, 1300, 1650],
         rres=0.5, A1=120, A2=420, tol=0.15, minIsland=1.5,
         roads=D.ROADS_KY, cities=D.CITIES_KY, provinces=D.PROVINCES_KY, seas=D.SEAS_KY, compass=D.COMPASS_KY,
         title={'t': '大日本沿海輿地全圖', 's': '九州 · 伊能忠敬 測', 'at': [131.85, 31.25]}, forts=[(130.706, 32.806, 4.5)]),
]

if __name__ == '__main__':
    out = {}
    for cfg in CFGS:
        out[cfg['id']] = build(cfg)
    # 1945 규슈: 같은 지형에 철도만 더한다
    k45 = dict(CFGS[1]); k45['id'] = 'kyushu45'; k45['name'] = '규슈 (1945)'; k45['rails'] = D.RAILS_KY45; k45['forts'] = []
    out['kyushu45'] = build(k45)
    out['kyushu45']['contours'] = 'kyushu'   # 같은 땅: 등고선은 규슈 지도 것을 쓴다
    js = 'const MAPDATA = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n'
    open(OUT, 'w', encoding='utf-8').write(js)
    print('출력', OUT, len(js) // 1024, 'KB')
