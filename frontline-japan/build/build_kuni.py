# -*- coding: utf-8 -*-
"""
옛 국(令制國) 경계와 석고 (kaisen/src/kuni.js) 만들기
  python3 build_kuni.py <자료 폴더> <land.json> <출력 kuni.js>
자료 폴더:
  j/data/kuni-regions.json   Jasonin2099/ryoseikoku-map 의 68국 경계 (みるラボ 令制国ポリゴン 을 간추린 것, CC BY-SA 4.0)
  kg/02_kyudaka_v2.01/01_Data/01_Village_point_data_v2.csv   本田謙一 「幕末期近世村領域データ」 (CC BY-SA 4.0). 투영을 맞추고 무쓰를 가르는 데 쓴다
land.json: {지도: {W,H,ky,proj}} (mapdata.js 에서 뽑은 투영)
경계는 바다까지 가장 가까운 국으로 넓혀 두고, 화면에서 뭍 모양으로 오려 그린다.
호(弧)로 나누어 이웃한 국이 같은 선을 나누어 쓴다: a = [[국, 국, x,y,dx,dy,…]] (0.1 단위, 둘째가 -1 이면 바깥 테), r = 국마다 [[호 번호(뒤집으면 ~번호) …] …]
"""
import sys, json, math, csv, re, collections
import numpy as np
from shapely.geometry import LineString
from scipy import ndimage
from scipy.spatial import cKDTree
from skimage.draw import polygon as fillpoly
SRC, LAND, OUT = sys.argv[1:4]
# 국: 한자(자료), 한글, 지도에 적는 한자, 도(道), 1598년 석고, 1834년 석고
#  1598: 慶長3年 検地目録 (더하면 18,509,043 석. 이키·쓰시마는 빠져 있다)
#  1834: 天保郷帳. 어림: 더하면 전국 합계와 2천 석쯤 어긋나므로 화면에는 만석 아래 한 자리까지만 적는다
T = """山城 야마시로 山城 기나이 225262 230131|大和 야마토 大和 기나이 448945 501361|河内 가와치 河内 기나이 242105 293786|和泉 이즈미 和泉 기나이 141512 172847|摂津 셋쓰 攝津 기나이 356069 417399
伊賀 이가 伊賀 도카이도 100000 110096|伊勢 이세 伊勢 도카이도 567105 716451|志摩 시마 志摩 도카이도 17854 21470|尾張 오와리 尾張 도카이도 571737 545875|三河 미카와 三河 도카이도 290715 466080|遠江 도토미 遠江 도카이도 255160 369552|駿河 스루가 駿河 도카이도 150000 250538|伊豆 이즈 伊豆 도카이도 69832 84171|甲斐 가이 甲斐 도카이도 227616 312159|相模 사가미 相模 도카이도 194304 286719|武蔵 무사시 武藏 도카이도 667126 1281431|安房 아와 安房 도카이도 45045 95736|上総 가즈사 上總 도카이도 378892 427313|下総 시모사 下總 도카이도 393255 681062|常陸 히타치 常陸 도카이도 530008 1005707
近江 오미 近江 도산도 775379 853095|美濃 미노 美濃 도산도 540000 699764|飛騨 히다 飛驒 도산도 38000 56602|信濃 시나노 信濃 도산도 408358 767788|上野 고즈케 上野 도산도 496377 637331|下野 시모쓰케 下野 도산도 374083 769905|岩代 무쓰·아이즈 陸奧·會津 도산도 425000 730152|磐城 무쓰·센다이 陸奧·仙臺 도산도 726806 1249005|陸中 무쓰·난부 陸奧·南部 도산도 280000 481042|陸奥 무쓰·쓰가루 陸奧·津輕 도산도 241000 414040|出羽 데와 出羽 도산도 318095 1295323
若狭 와카사 若狹 호쿠리쿠도 85000 91018|越前 에치젠 越前 호쿠리쿠도 499411 689304|加賀 가가 加賀 호쿠리쿠도 355570 483665|能登 노토 能登 호쿠리쿠도 210000 275369|越中 엣추 越中 호쿠리쿠도 380298 808008|越後 에치고 越後 호쿠리쿠도 390770 1142555|佐渡 사도 佐渡 호쿠리쿠도 17030 132565
丹波 단바 丹波 산인도 263887 324136|丹後 단고 丹後 산인도 110784 147614|但馬 다지마 但馬 산인도 114235 144313|因幡 이나바 因幡 산인도 88500 177844|伯耆 호키 伯耆 산인도 100947 217990|出雲 이즈모 出雲 산인도 186650 302627|石見 이와미 石見 산인도 111770 172209|隠岐 오키 隱岐 산인도 4980 12559
播磨 하리마 播磨 산요도 358534 651964|美作 미마사카 美作 산요도 186018 262099|備前 비젠 備前 산요도 223762 416581|備中 빗추 備中 산요도 176929 363915|備後 빈고 備後 산요도 186150 312054|安芸 아키 安藝 산요도 194150 310648|周防 스오 周防 산요도 167820 489428|長門 나가토 長門 산요도 130660 404853
紀伊 기이 紀伊 난카이도 243550 440858|淡路 아와지 淡路 난카이도 62104 97164|阿波 아와(시코쿠) 阿波 난카이도 183500 268894|讃岐 사누키 讃岐 난카이도 126200 291320|伊予 이요 伊豫 난카이도 366200 460997|土佐 도사 土佐 난카이도 98200 330026
筑前 지쿠젠 筑前 사이카이도 335695 651782|筑後 지쿠고 筑後 사이카이도 265998 375588|肥前 히젠 肥前 사이카이도 309935 706470|肥後 히고 肥後 사이카이도 341220 611920|豊前 부젠 豐前 사이카이도 140000 368913|豊後 분고 豐後 사이카이도 418313 417514|日向 휴가 日向 사이카이도 120088 340128|大隅 오스미 大隅 사이카이도 175057 170833|薩摩 사쓰마 薩摩 사이카이도 283488 315005|壱岐 이키 壹岐 사이카이도 0 32742|対馬 쓰시마 對馬 사이카이도 0 0"""
K = [x.split() for l in T.split('\n') for x in l.split('|')]; IX = {k[0]: i for i, k in enumerate(K)}; NK = len(K); EZO = NK
assert len(K) == 71 and sum(int(k[4]) for k in K) == 18509043, (len(K), sum(int(k[4]) for k in K))
D = math.radians
# 람베르트 투영 (자료를 만든 쪽과 같은 상수)
t = lambda p: math.tan(math.pi / 4 + p / 2)
n = math.log(math.cos(D(33)) / math.cos(D(44))) / math.log(t(D(44)) / t(D(33))); F = math.cos(D(33)) * t(D(33)) ** n / n; r0 = F / t(D(38)) ** n
def lcc(lon, lat): r = F / t(D(lat)) ** n; a = n * D(lon - 137); return r * math.sin(a), r0 - r * math.cos(a)
def inv(X, Y): r = math.hypot(X, r0 - Y); a = math.atan2(X, r0 - Y); return 137 + math.degrees(a / n), math.degrees(2 * math.atan((F / r) ** (1 / n)) - math.pi / 2)
def rings(d): return [np.array([[float(v) for v in p.split(',')] for p in re.split('[ML]', s) if p]) for s in re.findall(r'M[^MZ]+', d)]
J = json.load(open(f'{SRC}/j/data/kuni-regions.json')); P = {v['ja']: rings(v['d']) for v in J['kuni'].values()}; EZ = rings(J['outside']['hokkaido']['d'])
V = collections.defaultdict(list)
for r in csv.DictReader(open(f'{SRC}/kg/02_kyudaka_v2.01/01_Data/01_Village_point_data_v2.csv', encoding='cp932')):
    try: q = (float(r['Longitude']), float(r['Latitude']))
    except ValueError: continue
    if 128 < q[0] < 146 and 30 < q[1] < 46: V[r['国名']].append(q) # 자리를 모르는 마을(0,0)은 뺀다
J68 = {'岩代': '陸奥', '磐城': '陸奥', '陸前': '陸奥', '陸中': '陸奥', '羽前': '出羽', '羽後': '出羽'}
# 화면 좌표 → 투영 좌표: 국마다 마을의 네 끝과 경계의 네 끝을 견준다
VB = collections.defaultdict(list)
for k, L in V.items(): VB[J68.get(k, k)] += [lcc(*p) for p in L]
A, B = [], []
for k, R in P.items():
    if k in ('薩摩', '大隅', '対馬', '壱岐', '隠岐', '伊豆', '肥前', '越後') or k not in VB: continue
    v = np.array(VB[k]); q = np.concatenate(R); lo, hi = np.percentile(v, .2, 0), np.percentile(v, 99.8, 0); A.append(((lo + hi) / 2)); B.append((q.min(0) + q.max(0)) / 2)
A, B = np.array(A), np.array(B)
w = np.ones(len(A) * 2); X = np.vstack([np.c_[A[:, 0], np.ones(len(A)), np.zeros(len(A))], np.c_[-A[:, 1], np.zeros(len(A)), np.ones(len(A))]]); Y = np.r_[B[:, 0], B[:, 1]]
for _ in range(20): q = np.linalg.lstsq(X * w[:, None], Y * w, rcond=None)[0]; w = 1 / np.sqrt(1 + (X @ q - Y) ** 2)
s, x0, y0 = q; print('처음 맞춤', q)
VP = [(k, np.array(v)) for k, v in VB.items() if k in P]
def lab(sc=6):
    g = np.full((909 * sc, 1100 * sc), -1, np.int16)
    for i, k in enumerate(P):
        for R in P[k]: rr, cc = fillpoly(R[:, 1] * sc, R[:, 0] * sc, g.shape); g[rr, cc] = i
    return g
g6, NM = lab(), list(P)
def score(p):
    s, x, y = p; hit = tot = 0
    for k, v in VP:
        i = NM.index(k); c = np.clip(((x + s * v[:, 0]) * 6).astype(int), 0, g6.shape[1] - 1); r = np.clip(((y - s * v[:, 1]) * 6).astype(int), 0, g6.shape[0] - 1); hit += (g6[r, c] == i).sum(); tot += len(v)
    return hit / tot
best = (score((s, x0, y0)), s, x0, y0)
for st in (2, .7, .25, .1):
    for _ in range(6):
        b0 = best
        for ds in (-st * 3, 0, st * 3):
            for dx in (-st, 0, st):
                for dy in (-st, 0, st):
                    p = (b0[1] + ds * 3, b0[2] + dx, b0[3] + dy); q = score(p)
                    if q > best[0]: best = (q, *p)
        if best == b0: break
print('마을이 제 국 안에 드는 비율', round(best[0], 4), [round(v, 2) for v in best[1:]]); s, x0, y0 = best[1:]
geo = lambda R: [inv((x - x0) / s, (y0 - y) / s) for x, y in R]
GP = {k: [q for q in map(geo, v) if min(b for _, b in q) > 30.1] for k, v in P.items()}; GE = [geo(R) for R in EZ]
def build(m, SC, tol, keep):
    pj, W, H = m['proj'], m['W'], m['H']; f = lambda lo, la: ((lo - pj['lon0']) * pj['kx'] * math.cos(D(la)) - pj['x0'], (pj['lat1'] - la) * m['ky'])
    g = np.full((int(H * SC), int(W * SC)), -1, np.int32)
    def put(Rs, i):
        for R in Rs:
            q = np.array([f(*p) for p in R]); rr, cc = fillpoly(q[:, 1] * SC, q[:, 0] * SC, g.shape); g[rr, cc] = i
    for k, R in GP.items(): put(R, IX['陸奥'] if k == '陸奥' else IX[k])
    put(GE, EZO)
    # 무쓰는 가장 가까운 마을이 속한 곳으로 가른다
    M = [(p, IX['磐城' if k == '陸前' else k]) for k in ('岩代', '磐城', '陸前', '陸中', '陸奥') for p in V[k]]; tr = cKDTree([f(*p) for p, _ in M]); y, x = np.nonzero(g == IX['陸奥'])
    if len(x): g[y, x] = np.array([i for _, i in M])[tr.query(np.c_[(x + .5) / SC, (y + .5) / SC])[1]]
    # 다른 국에 둘러싸인 아주 작은 조각은 비워서 둘레에 넘긴다
    for i, sl in enumerate(ndimage.find_objects(g + 1)[:NK]):
        if sl is None: continue
        L, c = ndimage.label(g[sl] == i)
        if c < 2: continue
        z = np.bincount(L.ravel()); z[0] = 0; big = z.max()
        if big > 60 * SC * SC: g[sl][np.isin(L, np.nonzero((z < 12 * SC * SC) & (z > 0))[0])] = -1
    far, near = ndimage.distance_transform_edt(g < 0, return_indices=True); g = np.where(far < 14 * SC, g[near[0], near[1]], -1) # 바다로 14km 까지만 넓힌다
    g = ndimage.median_filter(g, size=3); g = np.pad(g, 1, constant_values=-1); h, w = g.shape
    # 격자 선을 따라 호를 잇는다. 왼쪽 국이 늘 왼쪽에 오도록 방향을 준 변
    out = collections.defaultdict(list) # (꼭짓점) → [(다음, 왼쪽, 오른쪽)]
    ys, xs = np.nonzero(g[:, :-1] != g[:, 1:])
    for y, x in zip(ys.tolist(), xs.tolist()): # 세로변: x+1, 위(y)→아래(y+1). 내려가면 왼쪽은 오른칸
        a, b = int(g[y, x]), int(g[y, x + 1]); out[(x + 1, y)].append(((x + 1, y + 1), b, a)); out[(x + 1, y + 1)].append(((x + 1, y), a, b))
    ys, xs = np.nonzero(g[:-1] != g[1:])
    for y, x in zip(ys.tolist(), xs.tolist()): # 가로변: 왼→오른쪽으로 가면 왼쪽은 윗칸
        a, b = int(g[y, x]), int(g[y + 1, x]); out[(x, y + 1)].append(((x + 1, y + 1), a, b)); out[(x + 1, y + 1)].append(((x, y + 1), b, a))
    node = {p for p, e in out.items() if len(e) != 2}; arcs = []; seen = set()
    def walk(p, e):
        q, l, r = e; L = [p]; seen.add((p, q))
        while True:
            seen.add((q, L[-1])); L.append(q)
            if q in node or q == p: break
            nx = [z for z in out[q] if z[0] != L[-2]][0]; seen.add((q, nx[0])); q = nx[0]
        arcs.append([l, r, L])
    for p in sorted(node):
        for e in out[p]:
            if (p, e[0]) not in seen: walk(p, e)
    for p in sorted(out):
        for e in out[p]:
            if (p, e[0]) not in seen: walk(p, e)
    A = []
    for l, r, L in arcs:
        q = np.array(L, float); cl = L[0] == L[-1]
        if -1 not in (l, r):
            for _ in range(4): q[1:-1] = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
        q = np.array(LineString(q).simplify((1.6 if -1 in (l, r) else tol if not cl else tol * .5) * SC).coords); q = np.round((q - 1) / SC * 10).astype(int); q = q[np.r_[True, np.any(np.diff(q, axis=0) != 0, 1)]]
        if len(q) < 2: q = np.array([q[0], q[0]])
        A.append([l, r, q])
    R = []
    for i in range(NK):
        S = collections.defaultdict(list); n = 0
        for k, (l, r, q) in enumerate(A):
            a, b = arcs[k][2][0], arcs[k][2][-1]
            if l == i: S[a].append((k, b)); n += 1
            if r == i: S[b].append((~k, a)); n += 1
        o = []
        while n:
            p = p0 = next(q for q in S if S[q]); ring = []
            while S[p]: k, p2 = S[p].pop(); n -= 1; ring.append(k); p = p2
            assert p == p0, (i, p, p0); o.append(ring)
        R.append(o)
    # 이름 자리: 뭍(원래 경계) 안에서 가장자리와 가장 먼 곳
    C = []; own = np.full(g.shape, -1, np.int32)
    for k, Rs in GP.items():
        for r in Rs: q = np.array([f(*p) for p in r]); rr, cc = fillpoly(q[:, 1] * SC, q[:, 0] * SC, own.shape); own[rr, cc] = IX[k]
    own = np.where(own == IX['陸奥'], g, own); own = np.where(own == g, own, -1); obj = ndimage.find_objects(own + 1, NK)
    for i in range(NK):
        sl = obj[i]
        if sl is None: C.append(None); continue
        d = ndimage.distance_transform_edt(np.pad(own[sl] == i, 1))[1:-1, 1:-1]; y, x = np.unravel_index(d.argmax(), d.shape)
        C.append([round(float(x + sl[1].start) / SC, 1), round(float(y + sl[0].start) / SC, 1), round(float(d.max()) / SC, 1), int((own[sl] == i).sum() / SC / SC)])
    print('호', len(A), '점', sum(len(a[2]) for a in A))
    enc = lambda q: [int(v) for v in np.r_[q[0], np.diff(q, axis=0).ravel()]]
    return dict(a=[[a[0], a[1]] + enc(a[2]) for a in A], r=R, c=C)
L = json.load(open(LAND)); out = {'japan': build(L['japan'], 3, .28, 0), 'kyushu': build(L['kyushu'], 6, .12, 0)}
js = "/* ===== kuni.js ===== */\n/* 옛 국의 경계와 석고. build/build_kuni.py 가 만든다. 경계: みるラボ 令制国ポリゴン · CODH 幕末期近世村領域データセット(本田謙一) 를 손질 (CC BY-SA 4.0)\n   k: [한자(자료), 한글, 지도에 적는 한자, 도(道), 1598년 석고, 1834년 석고], b: 지도마다 호·테두리·이름 자리 [x, y, 안쪽 반지름, 넓이] */\n"
js += 'const KUNI = ' + json.dumps(dict(k=[k[:4] + [int(k[4]), int(k[5])] for k in K], b=out), ensure_ascii=False, separators=(',', ':')) + ';\n'
open(OUT, 'w', encoding='utf-8').write(js); print(OUT, len(js) // 1024, 'KB')
