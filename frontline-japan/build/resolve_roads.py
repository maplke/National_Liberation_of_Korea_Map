# -*- coding: utf-8 -*-
"""roads_jp2.txt 의 지명을 좌표로 바꾼다 (geolonia/japanese-addresses 대자 좌표)
  python3 resolve_roads.py <gaz.json> roads_jp2.txt roads_jp2.json
같은 이름이 여러 곳이면 길 전체 길이가 가장 짧아지는 조합을 고른다 (비터비)."""
import json, math, re, sys
GZ, SRC, OUT = sys.argv[1:4]
G = json.load(open(GZ, encoding='utf-8'))
def base_city(c):
    c = re.sub(r'^.*?郡', '', c); c = re.sub(r'^(.+?市).+区$', r'\1', c)
    return re.sub(r'(市|町|村)$', '', c)
IDX = {}
def add(k, v): IDX.setdefault(k, []).append(v)
for p, c, lo, la in G['cities']:
    v = (lo, la, p, c, 'city'); add(c, v); add(base_city(c), v); c2 = re.sub(r'^.*?郡', '', c); add(c2, v)
    m = re.match(r'^(.+?市)(.+)区$', c2)
    if m: add(m.group(1), v); add(m.group(2), v)
for p, c, t, lo, la in G['towns']:
    v = (lo, la, p, c + '/' + t, 'town'); add(t, v)
    m = re.sub(r'(町|村|宿|新田)$', '', t)
    if m != t and len(m) >= 2: add(m, v)
    # 합병 뒤의 대자: 「大東町摺沢」「千厩町千厩」처럼 옛 정·촌 이름이 앞에 붙는다
    mm = re.match(r'^(.+?[町村])(.+)$', t)
    if mm and len(mm.group(1)) >= 2:
        pre, rest = mm.group(1), mm.group(2)
        add(pre, v); add(pre[:-1], v)
        rest = re.sub(r'^(大字|字)', '', rest)
        if len(rest) >= 2: add(rest, v); add(re.sub(r'(町|村|宿)$', '', rest), v)
    # 「南信濃和田」「御津金川」처럼 옛 마을 이름이 붙은 대자: 앞 2~3자로도 찾는다 (벌점)
    if len(t) >= 4 and re.match(r'^[\u4e00-\u9fff々ヶ]+$', t):
        for n in (2, 3):
            if len(t) - n >= 2: add('~' + t[:n], (lo, la, p, c + '/' + t, 'pre'))
def km(a, b): return math.hypot((a[0] - b[0]) * 111.32 * math.cos(math.radians(a[1])), (a[1] - b[1]) * 110.57)
def cands(n):
    L = IDX.get(n) or IDX.get(n + '町') or IDX.get(n + '村') or IDX.get(n + '市') or IDX.get('~' + n) or []
    out, seen = [], set()
    for v in L:
        k = (round(v[0], 2), round(v[1], 2))
        if k in seen: continue
        seen.add(k); out.append(v)
    return out
roads, towns, miss, warn = [], {}, [], []
for ln in open(SRC, encoding='utf-8'):
    ln = ln.strip()
    if not ln or ln.startswith('#'): continue
    m = re.match(r'^(\d)\s+(.+?):\s*(.+)$', ln)
    if not m: warn.append('형식 ' + ln); continue
    cls, nm, toks = int(m.group(1)), m.group(2), m.group(3).split()
    items = []
    for tk in toks:
        lab = None; mark = ''
        if '|' in tk: tk, lab = tk.split('|', 1); mark = ''.join(ch for ch in lab if ch in '*+'); lab = lab.strip('*+')
        C = cands(tk)
        if not C: miss.append(f'{nm}: {tk}'); continue
        items.append((tk, lab, mark, C))
    if len(items) < 2: continue
    # 비터비: 시 단위 후보는 4km 벌점 (대자가 있으면 대자를 쓴다). 어느 경유지든 건너뛸 수 있다 (벌점 SKIP):
    # 맞는 후보가 사전에 없으면 엉뚱한 동명이소 대신 건너뛴다
    SKIP = 400.0
    pen = lambda v: 4.0 if v[4] == 'city' else 2.0 if v[4] == 'pre' else 0.0
    cost = lambda u, v: km(u, v) ** 1.15 if km(u, v) < 85 else 1e6
    # 상태: (i, j) = i 번째 경유지의 j 번째 후보를 골랐고 그것이 마지막으로 고른 점
    best = {}; back = {}
    for i, it in enumerate(items):
        prev = list(best.items())
        for j, v in enumerate(it[3]):
            b0 = SKIP * i + pen(v); bk = None
            for (pi, pj), val in prev:
                x = val + SKIP * (i - pi - 1) + cost(items[pi][3][pj], v) + pen(v)
                if x < b0: b0, bk = x, (pi, pj)
            best[(i, j)] = b0; back[(i, j)] = bk
        # 오래된 상태는 버린다 (4개 앞까지만 잇는다)
        for k in [k for k in best if k[0] < i - 4]: del best[k]
    n = len(items)
    end = min(best, key=lambda k: best[k] + SKIP * (n - 1 - k[0]))
    chosen = {}; k = end
    while k: chosen[k[0]] = items[k[0]][3][k[1]]; k = back[k]
    skipped = [items[i][0] for i in range(n) if i not in chosen]
    if skipped: miss.extend(f'{nm}: {t} (건너뜀)' for t in skipped)
    idx = sorted(chosen); items = [items[i] for i in idx]; pick = [chosen[i] for i in idx]
    if len(items) < 2: continue
    pts = [(round(v[0], 4), round(v[1], 4)) for v in pick]
    for i in range(1, len(pts)):
        d = km(pts[i - 1], pts[i])
        if d > 50: warn.append(f'{nm}: {items[i-1][0]}({pick[i-1][3]}) → {items[i][0]}({pick[i][3]}) {d:.0f}km')
    roads.append({'c': cls, 'nm': nm, 'pts': pts, 'via': [it[0] for it in items]})
    for (tk, lab, mark, _), v in zip(items, pick):
        if lab and tk not in towns: towns[tk] = {'ko': lab, 'kj': tk, 'lon': round(v[0], 4), 'lat': round(v[1], 4), 'c': '*' in mark, 'port': '+' in mark, 'at': v[3]}
json.dump({'roads': roads, 'towns': list(towns.values())}, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print('길', len(roads), '마을', len(towns), '못 찾음', len(miss), '경고', len(warn))
for x in miss: print('  없음', x)
for x in warn: print('  ', x)
