# -*- coding: utf-8 -*-
"""가도망 짜기: 여러 갈래로 모은 길을 한 그물로 잇는다.
  1) 바탕(CODH) 노선 위에 경유지 길을 하나씩 얹는다. 이미 있는 길 곁은 그 길로 합류하고, 겹친 토막은 버린다
  2) 경유지 사이가 그물로 이어지지 않으면 이음길을 낸다
  3) 갈림길을 지나쳐 삐져나온 토막은 자르고, 떠 있는 끝은 가까운 길에 붙인다
  4) 마을은 길 위에 놓고, 멀면 샛길을 낸다
  5) 만나는 자리마다 끊어 (noding) 그림과 계산이 같은 꼭짓점을 쓰게 한다
좌표는 km. 길은 (등급, [(x, y), ...]). 등급 1 샛길, 2 큰 가도, 3 뱃길"""
import math
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
from shapely import STRtree, union_all
from shapely.geometry import LineString, Point

hyp = math.hypot
def clean(p, e=1e-6): return [q for i, q in enumerate(p) if i == 0 or hyp(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) > e]

class Net:
    def __init__(self, router, res, chaikin):
        self.rt, self.res, self.chaikin = router, res, chaikin
        self.L, self.new, self.tree, self.base = [], [], None, router.cost
        rs = np.random.RandomState(1821); sh = router.cost.shape
        def nz(km): f = gaussian_filter(rs.randn(*sh), km / res); return f / f.std()
        self.nx, self.ny = nz(2.2), nz(2.2)
        self.todo = []; self.att = self.base * np.exp(0.35 * nz(max(1.6, res * 1.3)))      # 들판에서도 격자를 따라 곧게만 가지 않게
    # ---- 찾기
    def add(self, c, p):
        p = clean(p)
        if len(p) > 1: self.L.append((c, p)); self.todo.append((c, p)); self.tree = None
    def near(self, q, skip=()):
        """가장 가까운 땅길 (번호, 점, 거리)"""
        if self.tree is None: self.ls = [LineString(p) for _, p in self.L]; self.tree = STRtree(self.ls)
        P = Point(q); best = (None, None, 1e9)
        for r in (1, 4, 14):
            for i in self.tree.query(P.buffer(r)):
                if i in skip or self.L[i][0] == 3: continue
                d = self.ls[i].distance(P)
                if d < best[2]: best = (int(i), None, d)
            if best[0] is not None and best[2] <= r: break
        if best[0] is None: return best
        a = self.ls[best[0]]; s = a.interpolate(a.project(P)); return best[0], (s.x, s.y), best[2]
    # ---- 길 내기
    def attract(self):
        """이미 있는 길이 지나는 칸은 싸게: 새 길이 나란히 가지 않고 합류한다"""
        c = self.att
        for k, p in self.todo:
            if k == 3: continue
            for a, b in zip(p[:-1], p[1:]):
                n = max(1, int(hyp(b[0] - a[0], b[1] - a[1]) / (self.res * 0.5)))
                for j in range(n + 1):
                    r_, c_ = self.rt.cell(a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n)
                    if self.rt.m[r_, c_]: c[r_, c_] = min(c[r_, c_], self.base[r_, c_] * 0.45)
        self.todo = []; return c
    def raw(self, pts, free=False):
        """free: 옛길에 덜 끌리게 (돌아가지 않고 새 길을 낸다)"""
        self.rt.cost = np.maximum(self.attract(), self.base * 0.85) if free else self.attract(); out = [pts[0]]
        for a, b in zip(pts[:-1], pts[1:]): out += self.rt.route(a, b)[1:-1] + [b]
        self.rt.cost = self.base; return self.unback(clean(out), pts[1:-1])
    def unback(self, p, way):
        """경유지에 들렀다 온 길로 되돌아 나오는 데는 잘라 낸다 (마을은 나중에 길 위로 옮긴다)"""
        for w in way:
            i = next((k for k, q in enumerate(p) if q == w), None)
            if i is None: continue
            lim = self.res * 2.1; best = None
            for a in range(max(0, i - 9), i):
                for b in range(i + 1, min(len(p), i + 10)):
                    d = hyp(p[a][0] - p[b][0], p[a][1] - p[b][1]); via = sum(hyp(p[k + 1][0] - p[k][0], p[k + 1][1] - p[k][1]) for k in range(a, b))
                    if d < lim and via > 2.2 * d and via > self.res * 3 and (best is None or via - d > best[0]): best = (via - d, a, b)
            if best: p = p[:best[1] + 1] + p[best[2]:]
        return p
    def wet(self, p):
        n = w = 0
        for a, b in zip(p[:-1], p[1:]):
            k = max(1, int(hyp(b[0] - a[0], b[1] - a[1]) / (self.res * 0.4)))
            for j in range(k): r_, c_ = self.rt.cell(a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k); n += 1; w += not self.rt.m[r_, c_]
        return w * self.res * 0.4
    def smooth(self, p):
        """다듬기: 간추린 뒤 잔잔한 굽이를 얹고 모서리를 깎는다. 양 끝은 그대로 둔다"""
        co = list(LineString(p).simplify(self.res * 0.55).coords); ls = LineString(co); T = ls.length
        if T < 1.2: return co if len(co) < 3 else self.chaikin(co, 2)
        n = max(2, int(round(T / 1.5))); s = sorted({0.0, T} | {T * j / n for j in range(1, n)} | {ls.project(Point(q)) for q in co[1:-1]})
        q = []
        for t in s:
            if not q or t - q[-1] > 0.5 or t == T: q.append(t)
        out = []
        for t in q:
            a = ls.interpolate(t); amp = 0.34 * min(1, t / 2.5, (T - t) / 2.5)
            ry, rx = a.y / self.res - 0.5, a.x / self.res - 0.5
            dx, dy = (float(map_coordinates(f, [[ry], [rx]], order=1, mode='nearest')[0]) for f in (self.nx, self.ny))
            b = (a.x + amp * dx, a.y + amp * dy); r_, c_ = self.rt.cell(*b)
            out.append(b if amp > 0 and self.rt.m[r_, c_] else (a.x, a.y))
        out[0], out[-1] = p[0], p[-1]; return self.chaikin(out, 2)
    def lay(self, c, pts, hop=False):
        """경유지 pts 를 잇는 길을 내고, 이미 있는 길과 겹치는 데를 빼고 얹는다"""
        path = self.raw(pts, hop); tol = self.res * 0.95; ls = LineString(path)
        if ls.length < 0.05: return 0
        n = max(2, int(ls.length / 0.3)); S = [ls.interpolate(j / n, normalized=True) for j in range(n + 1)]
        cov = []
        for a in S: i, q, d = self.near((a.x, a.y)); cov.append((d < tol, q))
        # hop: 나란한 두 길 사이를 옮겨 타는 자리는 짧게 이어 준다
        if hop:
            for (a, p), (b, q) in zip(cov[:-1], cov[1:]):
                if a and b and hyp(p[0] - q[0], p[1] - q[1]) > 0.45: self.new.append((c, [p, q]))
        added = j = 0
        while j <= n:
            if cov[j][0]: j += 1; continue
            e = j
            while e + 1 <= n and not cov[e + 1][0]: e += 1
            a, b = max(0, j - 1), min(n, e + 1); seg = [(S[i].x, S[i].y) for i in range(a, b + 1)]
            if cov[a][0]: seg = [cov[a][1]] + seg[1:]
            if cov[b][0]: seg = seg[:-1] + [cov[b][1]]
            both = cov[a][0] and cov[b][0]
            if not (both and LineString(seg).length < 2.2 * tol and hyp(seg[0][0] - seg[-1][0], seg[0][1] - seg[-1][1]) < 2 * tol): self.new.append((c, self.smooth(seg)))
            j = e + 1
        # 통째로 덮였지만 두 끝이 다른 길 위라면 아래 bridge 가 잇는다
        for c, p in self.new: self.add(c, p); added += 1
        self.new = []; return added
    def link(self, c, a, b, limit=0.8):
        p = self.raw([a, b])
        if self.wet(p) > limit: return False
        self.add(c, self.smooth(p) if hyp(a[0] - b[0], a[1] - b[1]) > 1.2 else [a, b]); return True
    # ---- 정리
    def ends(self, cities, reach):
        """떠 있는 끝: 삐져나온 토막은 자르고, 아니면 가까운 길에 붙인다"""
        cut = tied = 0
        near_city = lambda q: min((hyp(x - q[0], y - q[1]) for x, y in cities), default=99)
        for i in range(len(self.L)):
            for side in (0, 1):
                c, p = self.L[i]
                if c == 3: continue
                e = p[-1] if side else p[0]; k, q, d = self.near(e, (i,))
                if k is None: continue
                if d < 1e-3: continue
                # 갈림길을 지나쳐 삐져나온 짧은 토막
                ls = LineString(p); others = [self.ls[j] for j in self.tree.query(ls) if j != i and self.L[j][0] != 3]
                hit = [ls.project(Point(g)) for o in others for g in _pts(ls.intersection(o))]
                if hit and near_city(e) > 1.5:
                    t = max(hit) if side else min(hit); over = ls.length - t if side else t
                    if over < 4.0 and over < ls.length - 0.3:
                        w = [(x, y) for x, y in p if (ls.project(Point(x, y)) < t if side else ls.project(Point(x, y)) > t)]; z = ls.interpolate(t); z = (z.x, z.y)
                        w = clean(w + [z] if side else [z] + w)
                        if len(w) > 1: self.L[i] = (c, w); self.tree = None; cut += 1; continue
                if d < (2.5 if near_city(e) < 1.5 else reach):
                    if d < 0.35: self.L[i] = (c, p + [q] if side else [q] + p); self.tree = None; tied += 1
                    elif self.link(1, e, q): tied += 1
        return cut, tied
    # ---- 그물
    def graph(self, g=0.02):
        """만나는 자리마다 끊은 토막들: [(등급, [(x,y)...])]"""
        out = []; src = [(c, LineString(p)) for c, p in self.L]; T = STRtree([l for _, l in src])
        # 뱃길은 땅길과 엇갈려도 만나지 않는다
        for sea in (False, True):
            G = [l for c, l in src if (c == 3) == sea]
            if not G: continue
            for ln in _lines(union_all(G, grid_size=g)):
                m = ln.interpolate(0.5, normalized=True); c = max((src[i][0] for i in T.query(m.buffer(0.1)) if (src[i][0] == 3) == sea and src[i][1].distance(m) < 0.06), default=3 if sea else 1)
                out.append((c, list(ln.coords)))
        return out

    def tight(self, r=0.6):
        """끊은 토막들. 다른 길에 r km 안까지 다가온 뜬 끝은 붙인다"""
        S = [(c, p) for c, p in self.graph() if len(p) > 1]; K = lambda q: (round(q[0], 2), round(q[1], 2)); deg = {}; ls = [LineString(p) for _, p in S]; T = STRtree(ls); more = []
        for c, p in S:
            for q in (p[0], p[-1]): deg[K(q)] = deg.get(K(q), 0) + 1
        for i, (c, p) in enumerate(S):
            for e in (p[0], p[-1]):
                if c == 3 or deg[K(e)] != 1: continue
                near = [(ls[j].distance(Point(e)), j) for j in T.query(Point(e).buffer(r)) if j != i and S[j][0] != 3]
                if near and min(near)[0] < r: j = min(near)[1]; q = ls[j].interpolate(ls[j].project(Point(e))); more.append((min(c, S[j][0]), [e, (q.x, q.y)]))
        if not more: return S
        self.L = S + more; self.tree = None; return [(c, p) for c, p in self.graph() if len(p) > 1]

def _pts(g):
    if g.is_empty: return []
    if g.geom_type == 'Point': return [(g.x, g.y)]
    if g.geom_type == 'LineString': return [g.coords[0], g.coords[-1]]
    return [q for h in g.geoms for q in _pts(h)]
def _lines(g): return [g] if g.geom_type == 'LineString' else [l for h in getattr(g, 'geoms', []) for l in _lines(h)]

def tidy(segs, cities, tri=16.0, stub=4.5, log=print):
    """작은 고리(길이 겹쳐 생긴 세모꼴)와 마을에 닿지 않는 짧은 토막을 없애고, 둘만 만나는 자리는 한 줄로 잇는다"""
    from collections import defaultdict
    from shapely.ops import polygonize
    K = lambda q: (round(q[0], 2), round(q[1], 2)); C = STRtree([Point(c) for c in cities]); n0 = n1 = 0
    has = lambda l, r=0.12: len(C.query(l, predicate='dwithin', distance=r)) > 0
    def merge(S):
        while True:
            at = defaultdict(list)
            for i, (c, p) in enumerate(S): at[K(p[0])].append(i); at[K(p[-1])].append(i)
            used, out = set(), []
            for q, L in at.items():
                if len(L) != 2 or L[0] == L[1] or L[0] in used or L[1] in used or S[L[0]][0] != S[L[1]][0]: continue
                a, b = S[L[0]][1], S[L[1]][1]; a = a if K(a[-1]) == q else a[::-1]; b = b if K(b[0]) == q else b[::-1]
                used |= {L[0], L[1]}; out.append((S[L[0]][0], a + b[1:]))
            if not used: return S
            S = [s for i, s in enumerate(S) if i not in used] + out
    def other(S, ls, i, drop):
        import heapq
        a, b = K(S[i][1][0]), K(S[i][1][-1]); D = {a: 0.0}; Q = [(0.0, a)]
        while Q:
            d, u = heapq.heappop(Q)
            if u == b: return d
            if d > D[u] or d > 40: continue
            for j in adj[u]:
                if j == i or j in drop or S[j][0] == 3: continue
                p = S[j][1]; w = K(p[-1]) if K(p[0]) == u else K(p[0]); e = d + ls[j].length
                if e < D.get(w, 1e9): D[w] = e; heapq.heappush(Q, (e, w))
        return 1e9
    S = merge(segs)
    for _ in range(12):
        adj = defaultdict(list)
        for i, (c, p) in enumerate(S): adj[K(p[0])].append(i); adj[K(p[-1])].append(i)
        ls = [LineString(p) for _, p in S]; T = STRtree(ls); drop = set(); hot = set()
        for f in polygonize([l for (c, _), l in zip(S, ls) if c != 3]):
            if f.area > tri: continue
            ed = [int(i) for i in T.query(f.exterior.buffer(0.02), predicate='contains') if S[i][0] != 3]
            if hot & set(ed): continue
            can = [i for i in ed if S[i][0] == 1 and not has(ls[i])] or [i for i in ed if S[i][0] == 1 and len(ed) > 1 and ls[i].length < 3]
            for i in sorted(can, key=lambda i: -ls[i].length):
                # 지워도 두 끝이 멀리 돌지 않고 이어질 때만
                if other(S, ls, i, drop) < max(14, 4 * ls[i].length): drop.add(i); hot |= set(ed); n0 += 1; break
        S = merge([s for i, s in enumerate(S) if i not in drop]); at = defaultdict(int)
        for c, p in S: at[K(p[0])] += 1; at[K(p[-1])] += 1
        keep = []
        for c, p in S:
            e = [q for q in (p[0], p[-1]) if at[K(q)] == 1]; l = LineString(p)
            if len(e) == 1 and c != 3 and l.length < (stub if c == 1 else 1.6):
                near = [float(l.project(C.geometries[i])) for i in C.query(l, predicate='dwithin', distance=0.12)]
                near = [t for t in near if min(t, l.length - t) > 0.12 or Point(e[0]).distance(l.interpolate(t)) < 0.13]
                if not near: n1 += 1; continue
            keep.append((c, p))
        done = len(keep) == len(S) and not drop; S = merge(keep)
        if done: break
    log('  작은 고리', n0, '짧은 토막', n1, '없앰', flush=True); return S

def dists(segs, pairs):
    """그물 위 거리 [(A점, B점)] → km (이어지지 않으면 inf). 점은 그물의 가장 가까운 꼭짓점"""
    from scipy.sparse import csr_matrix
    from scipy.sparse.csgraph import dijkstra
    from scipy.spatial import cKDTree
    id_, r, c, w = {}, [], [], []
    def nid(p): return id_.setdefault((round(p[0], 2), round(p[1], 2)), len(id_))
    for k, p in segs:
        for a, b in zip(p[:-1], p[1:]): r.append(nid(a)); c.append(nid(b)); w.append(max(1e-3, hyp(a[0] - b[0], a[1] - b[1])))
    n = len(id_); V = np.array(list(id_)); t = cKDTree(V); A = csr_matrix((w, (r, c)), shape=(n, n)); out = []; memo = {}
    for a, b in pairs:
        (da, ia), (db, ib) = t.query(a), t.query(b)
        if ia not in memo: memo[ia] = dijkstra(A, directed=False, indices=ia, limit=400)
        out.append(memo[ia][ib] + da + db)
    return out

def weave(base, ways, router, res, chaikin, trim, cities, move, land=None, rect=None, log=print):
    """base: CODH 노선, ways: [(등급, 경유지 km 좌표, 겹침 반경)], cities: [(x, y)] → (토막들, 옮긴 마을 좌표)"""
    N = Net(router, res, chaikin)
    for c, p in base:
        # 자료의 점이 성긴 데 (5km 넘는 곧은 선)는 지형을 따라 다시 잇는다
        if c == 3: N.add(c, p); continue
        q = [p[0]]
        for a, b in zip(p[:-1], p[1:]): q += (N.smooth(N.raw([a, b]))[1:] if hyp(a[0] - b[0], a[1] - b[1]) > 5 else [b])
        N.add(c, q)
    k0 = N.ends(cities, 3.0)
    for c, p, r in ways:
        N.lay(c, p)      # 경유지가 성기므로(30km 안팎) 곧은 선으로 겹침을 재지 않고, 길을 낸 뒤 겹친 데를 뺀다
    k1 = N.ends(cities, 9.0)
    # 경유지 사이가 그물로 이어지는가
    br = 0
    for _ in range(3):
        pr, cl = [], []
        for c, p, r in ways:
            for a, b in zip(p[:-1], p[1:]): pr.append((a, b)); cl.append(c)
        for (a, b), c, d in zip(pr, cl, dists(N.graph(), pr)):
            s = hyp(a[0] - b[0], a[1] - b[1])
            if s > 0.5 and d > 1.7 * s + 5:
                (_, qa, da), (_, qb, db) = N.near(a), N.near(b)
                if qa and qb and da < 6 and db < 6: n = len(N.L); N.lay(c, [qa, qb], True); br += len(N.L) > n
    # 마을: 가까우면 길 위로 옮기고, 멀면 샛길을 낸다
    pos, mv, sp = [], 0, 0
    for x, y in cities:
        k, q, d = N.near((x, y))
        if k is None or d > 9: pos.append((x, y)); continue
        if d <= move: pos.append(q); mv += d > 0.05; continue
        sp += N.link(1, (x, y), q); pos.append((x, y))
    k2 = N.ends(pos, 9.0)
    segs = tidy(N.tight(), pos, log=log)
    # 마을에 닿지 않는 끝: 마을 곁이면 마을까지, 아니면 돌아가야만 닿는 가까운 길까지 잇는다. 8km 가 안 되는 토막은 지운다
    tn = 0
    for it in range(2):
        N.L = [(c, p) for c, p in segs]; N.tree = None; deg = {}; K = lambda q: (round(q[0], 2), round(q[1], 2))
        for c, p in N.L:
            for q in (p[0], p[-1]): deg[K(q)] = deg.get(K(q), 0) + 1
        for i, (c, p) in enumerate(segs):
            for e in (p[0], p[-1]):
                if c == 3 or deg[K(e)] != 1: continue
                x = min(pos, key=lambda x: hyp(x[0] - e[0], x[1] - e[1])); d = hyp(x[0] - e[0], x[1] - e[1])
                if d < 0.13:      # 마을에서 끊긴 길: 곁에 다른 길이 있는데 멀리 돌아야 하면 잇는다
                    k, q, dd = N.near(e, (i,))
                    if k is not None and 0.3 < dd < 9 and dists(segs, [(e, q)])[0] > 3 * dd + 8 and N.link(1, e, q): tn += 1
                    continue
                k, q, dd = N.near(x); q = q if k is not None and dd < 0.13 else x
                if d < 1.2: N.add(c, [e, q]); continue
                if d < 3.5 and N.link(c, e, q, 1.6): continue
                k, q, dd = N.near(e, (i,)); T = LineString(p).length
                if k is None or T < 8 or dd > 16: continue
                if dists(segs, [(e, q)])[0] > 2.5 * dd + 4: ok = N.link(1, e, q); log('    끝 이음' if ok else '    끝 둠 (물)', [round(v) for v in e], round(dd, 1), flush=True)
        segs = tidy(N.tight(), pos, stub=8.0, log=log)
    if land is not None:
        N.L = ashore(segs, land, rect, chaikin, log); N.tree = None
        segs = tidy(N.tight(), pos, tri=4.0, stub=1.0, log=log)
    N.L = segs; N.tree = None
    for i, x in enumerate(pos):
        k, q, d = N.near(x)
        if k is not None and 0.05 < d < 3.2: pos[i] = q
    log('  마을 끝 이음', tn, flush=True)
    log('  길 정리: 자름', k0[0] + k1[0] + k2[0], '붙임', k0[1] + k1[1] + k2[1], '이음길', br, '마을 옮김', mv, '샛길', sp, '토막', len(segs), flush=True)
    return segs, pos

def ashore(segs, land, rect, chaikin, log=print, g=0.2):
    """물에 빠진 길을 뭍으로: 갈림목은 가까운 뭍으로 옮기고, 물 위 구간은 g km 격자에서 해안을 따라 다시 잇는다 (좁은 어귀는 건넌다)"""
    from shapely import contains_xy, prepare
    from shapely.geometry import box
    from shapely.ops import nearest_points, substring
    from scipy.ndimage import distance_transform_edt
    from skimage.graph import MCP_Geometric
    P = [p for p in getattr(land, 'geoms', [land]) if p.geom_type == 'Polygon']; T = STRtree(P); inn = [p.buffer(-0.3) for p in P]
    K = lambda q: (round(q[0], 2), round(q[1], 2)); mv = {}; n = 0; w0 = w1 = 0.0
    prepare(land)
    def near_land(b): return union_all([P[i].intersection(b) for i in T.query(b)])
    def shore(q):
        k = K(q)
        if k not in mv:
            p = Point(q); mv[k] = q
            if rect.contains(p) and not land.contains(p):
                c = [inn[i] for i in T.query(p.buffer(6)) if not inn[i].is_empty]
                if c: s = min((nearest_points(a, p)[0] for a in c), key=p.distance); mv[k] = (s.x, s.y) if p.distance(s) < 4 else q
        return mv[k]
    out = []
    for c, p in segs:
        if c == 3: out.append((c, [shore(p[0])] + p[1:-1] + [shore(p[-1])])); continue
        p = clean([shore(p[0])] + p[1:-1] + [shore(p[-1])])
        if len(p) < 2: continue
        for _ in range(2):
            ls = LineString(p); wet = ls.intersection(rect).difference(land)
            if wet.length < 0.05: break
            iv = []
            for h in _lines(wet):
                a, b = sorted((ls.project(Point(h.coords[0])), ls.project(Point(h.coords[-1])))); w0 += (b - a) * (_ == 0)
                a, b = max(0, a - 1.0), min(ls.length, b + 1.0)
                if iv and a <= iv[-1][1]: iv[-1][1] = max(b, iv[-1][1])
                else: iv.append([a, b])
            q, at = [], 0.0
            for a, b in iv:
                if a > at: q += list(substring(ls, at, a).coords)
                s = substring(ls, a, b); x0, y0, x1, y1 = s.buffer(5).bounds; W, H = int((x1 - x0) / g) + 1, int((y1 - y0) / g) + 1
                L = near_land(box(x0, y0, x1, y1)); prepare(L); xs, ys = np.meshgrid(x0 + (np.arange(W) + .5) * g, y0 + (np.arange(H) + .5) * g)
                m = contains_xy(L, xs, ys); d = distance_transform_edt(m) * g
                line = np.ones((H, W), bool)
                for t in np.arange(0, s.length + g, g * 0.5): z = s.interpolate(t); line[min(H - 1, int((z.y - y0) / g)), min(W - 1, int((z.x - x0) / g))] = False
                cost = np.where(m, 1 + 1.2 * np.clip(0.5 - d, 0, 0.5) / 0.5 + 0.25 * distance_transform_edt(line) * g, 14.0)
                ce = lambda z: (min(H - 1, int((z[1] - y0) / g)), min(W - 1, int((z[0] - x0) / g))); A, B = s.coords[0], s.coords[-1]
                M = MCP_Geometric(cost); M.find_costs([ce(A)], [ce(B)]); t = [(x0 + (u + .5) * g, y0 + (v + .5) * g) for v, u in M.traceback(ce(B))]
                t = [A] + t[1:-1] + [B]; t2 = list(LineString(t).simplify(g * 0.7).coords) if len(t) > 2 else t
                q += chaikin(t2, 2) if len(t2) > 2 else t2; at = b; n += 1
            if at < ls.length - 1e-6: q += list(substring(ls, at, ls.length).coords)
            q[0], q[-1] = p[0], p[-1]; p = clean(q)
        w1 += LineString(p).intersection(rect).difference(land).length; out.append((c, p))
    log('  해안길: 물 위', round(w0), 'km →', round(w1), 'km, 고친 곳', n, flush=True); return out

def to_graph(segs, height, step, links, far=6.0, weld=0.16):
    """토막 → 꼭짓점·변. 토막 끝은 그대로 쓰고 사이는 step km 마다 나눈다. height(x, y) → m"""
    V, id_, E = [], {}, {}
    from scipy.spatial import cKDTree
    pts = sorted({q for c, p in segs for q in (p[0], p[-1])}); t = cKDTree(np.array(pts)); par = list(range(len(pts)))
    def f(i):
        while par[i] != i: par[i] = par[par[i]]; i = par[i]
        return i
    for a, b in t.query_pairs(weld): par[f(a)] = f(b)
    ix = {q: i for i, q in enumerate(pts)}
    def vert(x, y): V.append((x, y, height(x, y))); return len(V) - 1
    def node(q):
        r = f(ix[q])
        if r not in id_: id_[r] = vert(*pts[r])
        return id_[r]
    def edge(a, b, c):
        if a != b: k = (min(a, b), max(a, b)); E[k] = max(E.get(k, 0), c) if c != 3 else E.get(k, 3)
    for c, p in segs:
        ls = LineString(p); n = max(1, int(round(ls.length / step))); a = node(p[0]); z = node(p[-1])
        if a == z and n == 1: continue
        for j in range(1, n): q = ls.interpolate(j / n, normalized=True); b = vert(q.x, q.y); edge(a, b, c); a = b
        edge(a, z, c)
    A = np.array([(x, y) for x, y, _ in V]); T = cKDTree(A)
    for x1, y1, x2, y2, c in links:
        (da, a), (db, b) = T.query((x1, y1)), T.query((x2, y2))
        if da <= far and db <= far: edge(int(a), int(b), c)
    par = list(range(len(V)))
    for a, b in E: par[f(a)] = f(b)
    from collections import Counter
    comp = Counter(f(i) for i in range(len(V)))
    return {'v': [int(round(t)) for x, y, el in V for t in (x * 10, y * 10, el)], 'e': [t for (a, b), c in E.items() for t in (a, b, c)]}, len(V), len(E), sorted(comp.values(), reverse=True)[:8]
