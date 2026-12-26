# -*- coding: utf-8 -*-
"""해안선 다듬기: 오늘날 경계 자료의 부두·방파제·매립 인공섬을 지운다. 해협(양쪽이 트인 물길)과 지협(양쪽이 붙은 땅)은 건드리지 않는다. 단위 km"""
from shapely import STRtree, clip_by_rect, prepare
from shapely.geometry import Point, box
from shapely.ops import unary_union

# 매립이 심한 만 (경도·위도 상자, 다듬는 반지름 km)
BAYS = [
    (139.60, 35.28, 140.15, 35.72, 1.1), (135.15, 34.25, 135.50, 34.75, 1.0), (134.40, 34.62, 135.15, 34.85, 0.7), (136.45, 34.55, 137.45, 35.15, 0.8),
    (138.45, 34.95, 138.60, 35.06, 0.5), (130.60, 33.82, 130.90, 33.98, 0.6), (130.93, 33.70, 131.05, 33.90, 0.6), (130.20, 33.56, 130.48, 33.72, 0.6),
    (132.25, 34.28, 132.60, 34.42, 0.7), (133.55, 34.40, 134.05, 34.66, 0.7), (133.30, 34.40, 133.50, 34.50, 0.6), (131.40, 33.93, 131.95, 34.08, 0.6),
    (131.10, 33.88, 131.40, 34.05, 0.6), (131.55, 33.20, 131.85, 33.30, 0.7), (133.70, 34.30, 134.10, 34.40, 0.6), (134.50, 33.95, 134.68, 34.20, 0.7),
    (130.10, 32.90, 130.65, 33.22, 0.8), (130.48, 32.40, 130.68, 32.70, 0.7), (138.95, 37.88, 139.35, 38.10, 0.6), (140.58, 35.80, 140.80, 36.02, 0.7),
    (140.90, 38.18, 141.35, 38.45, 0.6), (141.50, 42.55, 141.80, 42.68, 0.6), (141.42, 40.48, 141.62, 40.60, 0.6), (140.00, 39.70, 140.10, 39.80, 0.5),
    (138.20, 37.15, 138.30, 37.20, 0.4), (133.20, 33.90, 133.60, 34.00, 0.6), (132.68, 33.82, 132.75, 33.90, 0.4), (140.65, 41.76, 140.75, 41.85, 0.5),
]
# 매립 인공섬 (간사이·고베·주부·기타큐슈 공항, 포트아일랜드, 롯코아일랜드)
FILL = [(135.244, 34.434), (135.224, 34.633), (135.213, 34.665), (135.270, 34.690), (136.811, 34.858), (131.034, 33.846)]
NOISLE = [(139.62, 35.33, 140.15, 35.72), (135.16, 34.30, 135.50, 34.75)]     # 자연 섬이 없는 만 안쪽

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
