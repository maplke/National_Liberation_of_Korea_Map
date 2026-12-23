# -*- coding: utf-8 -*-
"""해안선 다듬기: 오늘날 경계 자료의 부두·방파제·매립 인공섬을 지운다. 해협(양쪽이 트인 물길)과 지협(양쪽이 붙은 땅)은 건드리지 않는다. 단위 km"""
from shapely import STRtree, clip_by_rect, prepare
from shapely.geometry import Point, box
from shapely.ops import unary_union

# 매립이 심한 만 (경도·위도 상자, 다듬는 반지름 km)
BAYS = [
    (126.45, 37.15, 126.85, 37.62, 0.9), (126.55, 36.85, 126.95, 37.10, 0.8), (128.80, 35.00, 129.15, 35.15, 0.6), (128.50, 35.05, 128.75, 35.22, 0.6),
    (129.30, 35.42, 129.42, 35.56, 0.6), (129.33, 35.98, 129.45, 36.08, 0.5), (127.55, 34.72, 127.80, 34.96, 0.7), (126.45, 35.60, 126.80, 36.05, 0.8),
    (126.33, 34.72, 126.50, 34.85, 0.6), (126.30, 36.80, 126.75, 37.02, 0.8),
]
# 매립 인공섬
FILL = []
NOISLE = []

def parts(g): return [p for p in getattr(g, 'geoms', [g]) if p.geom_type == 'Polygon' and p.area > 1e-6]
def mouths(p, tree, ps):
    """조각 p 가 맞닿는 덩어리 수"""
    b = p.buffer(0.02); x0, y0, x1, y1 = b.bounds; prepare(b); n = 0
    for i in tree.query(b):
        c = clip_by_rect(ps[i], x0 - .01, y0 - .01, x1 + .01, y1 + .01)      # 큰 섬 전체와 견주면 느리다
        if not c.is_empty and b.intersects(c): n += len(parts(b.intersection(c if c.is_valid else c.buffer(0))))
    return n

def near(tree, ps, b):
    """창 b 안의 땅"""
    return unary_union([c if c.is_valid else c.buffer(0) for i in tree.query(b) for c in [clip_by_rect(ps[i], *b.bounds)] if not c.is_empty])

def smooth(land, zones):
    """zones: [(창, 반지름)]. 창마다 고칠 조각을 모아 한 번에 반영한다"""
    for step in (0, 1):
        ps = parts(land); T = STRtree(ps); out = []
        for z, r in zones:
            m = 4 * r + 1; w = z.buffer(m, join_style=2); L = near(T, ps, w)
            if L.is_empty or L.area > w.area * 0.99999: continue
            if step == 0:        # 좁은 물틈 메우기: 바다와 닿는 어귀가 하나뿐인 것만 (둘이면 해협)
                c = parts(L.buffer(r).buffer(-r).difference(L)); body = parts(w.difference(L).difference(unary_union(c)))
            else:                # 가느다란 땅 지우기: 뭍에 한 군데만 붙은 것만 (둘이면 지협·모래톱)
                core = L.buffer(-r).buffer(r * 1.001); c = parts(L.difference(core)); body = parts(core)
            B = STRtree(body)
            for p in c:
                if p.area < 0.003 or not p.representative_point().within(z): continue
                n = mouths(p, B, body)
                if n == 1 or (step == 0 and n == 0): out.append(p.buffer(0.005))
        if out: u = unary_union(out); land = land.difference(u) if step else land.union(u)
    return land

def clean(land, pr, tol):
    P = lambda lo, la: tuple(float(v) for v in pr.P(lo, la))
    def zone(b): (x0, y0), (x1, y1) = P(b[0], b[3]), P(b[2], b[1]); return box(x0, y0, x1, y1)
    n0 = sum(len(p.exterior.coords) for p in parts(land))
    pts = [Point(P(*q)) for q in FILL]
    land = land.simplify(tol * 0.25).buffer(0); x0, y0, x1, y1 = land.bounds; q = 50
    land = smooth(land, [(box(x0 + i * q, y0 + j * q, x0 + i * q + q, y0 + j * q + q), 0.22) for i in range(int((x1 - x0) / q) + 1) for j in range(int((y1 - y0) / q) + 1)])
    land = smooth(land, [(zone(b), b[4]) for b in BAYS])
    nz = [zone(b) for b in NOISLE]
    keep = [p for p in parts(land) if not (p.area < 30 and any(p.distance(q) < 0.9 for q in pts)) and not (p.area < 14 and any(p.within(z) for z in nz))]
    out = unary_union(keep).simplify(tol).buffer(0)
    print('  해안 다듬기: 점', n0, '→', sum(len(p.exterior.coords) for p in parts(out)), '넓이', round(land.area), '→', round(out.area), flush=True)
    return out
