// 수운망 (보급용) 만들기: node build/build_water.js <mapdata.js> src/water.js
// 강은 지도의 강줄기를, 바다·호수는 뭍을 피한 물길을 따라 잇고 실제 거리를 잰다. 노선은 조선 후기 수운·조운의 통설을 따른 간추림이다.
const fs = require('fs'), vm = require('vm'), path = require('path');
const [,, mapf, outf] = process.argv;
const ctx = { console, Buffer }; vm.createContext(ctx);
vm.runInContext(['gens.js', 'engine.js'].map(f => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8')).join('\n') + '\n' + fs.readFileSync(mapf, 'utf8') + '\nglobalThis.X={SIM,MAPDATA};', ctx);
const { SIM, MAPDATA } = ctx.X;
// 지도의 도시 목록에 없는 나루·포구 (경도, 위도: 근사)
const XY = {
  마포: [126.94, 37.54], 노량진: [126.945, 37.513], 송파나루: [127.105, 37.505], 이포: [127.53, 37.40], 목계: [127.89, 37.07], 조강: [126.60, 37.75], 고랑포: [126.85, 37.99], 벽란도: [126.45, 37.97],
  웅포: [126.88, 36.07], 강경: [127.01, 36.155], 곰나루: [127.10, 36.465], 부강: [127.36, 36.53], 영산포: [126.72, 34.99], 법성포: [126.44, 35.36], 줄포: [126.67, 35.60], 안흥: [126.16, 36.68], 원산도: [126.45, 36.38],
  삼랑진: [128.84, 35.39], 창암진: [128.48, 35.38], 왜관: [128.40, 35.99], 낙동나루: [128.29, 36.36], 다대포: [128.97, 35.06], 한산도: [128.48, 34.79], 견내량: [128.47, 34.88], 벽파진: [126.34, 34.54], 고금도: [126.80, 34.39], 사량도: [128.20, 34.84], 회령포: [126.93, 34.45],
  남포: [125.40, 38.72], 보산: [125.60, 38.93], 대동강어귀: [125.10, 38.68], 청천강어귀: [125.30, 39.58], 압록강어귀: [124.35, 39.95], 장산곶: [124.68, 38.13], 염포: [129.38, 35.51], 포항: [129.40, 36.04], 죽변: [129.42, 37.05], 흥남: [127.63, 39.82], 신포: [128.20, 40.02],
};
// k: r 강 (하구 → 상류), c 바다, l 호수(모든 포구 사이). cap: 하루에 지나가는 군량(명분), n: 북쪽 바다(겨울에 거의 닫힘), y: 이 해부터
const CH = [
  { k: 'r', nm: '한강', cap: 60000, p: ['조강', '행주', '마포', '송파나루', '이포', '여주', '충주'] },
  { k: 'r', nm: '남한강 윗물', cap: 14000, p: ['충주', '청풍', '단양', '영월'] },
  { k: 'r', nm: '북한강', cap: 18000, p: ['송파나루', '가평', '춘천'], loose: 1 },
  { k: 'r', nm: '임진강', cap: 26000, p: ['조강', '임진나루', '고랑포'] },
  { k: 'r', nm: '예성강', cap: 20000, p: ['벽란도', '금천'], loose: 1 },
  { k: 'r', nm: '금강', cap: 36000, p: ['군산', '웅포', '강경', '부여', '공주', '부강'] },
  { k: 'r', nm: '영산강', cap: 26000, p: ['목포', '영산포', '나주'], loose: 1 },
  { k: 'r', nm: '낙동강', cap: 50000, p: ['부산', '김해', '삼랑진', '창녕', '현풍', '왜관', '낙동나루', '예천', '안동'], loose: 1 },
  { k: 'r', nm: '남강', cap: 18000, p: ['창녕', '의령', '진주'], loose: 1 },
  { k: 'r', nm: '섬진강', cap: 12000, p: ['광양', '하동', '구례'], loose: 1 },
  { k: 'r', nm: '대동강', cap: 40000, p: ['용강', '평양', '강동', '성천'], loose: 1 },
  { k: 'r', nm: '재령강', cap: 18000, p: ['용강', '재령'], loose: 1 },
  { k: 'r', nm: '청천강', cap: 20000, p: ['청천강어귀', '안주', '개천'], loose: 1 },
  { k: 'r', nm: '압록강', cap: 20000, p: ['용천', '의주', '창성', '벽동', '초산', '위원', '만포'], loose: 1 },
  { k: 'c', nm: '남해 뱃길', p: ['울산', '서생포', '부산', '김해', '웅천', '견내량', '고성', '사천', '남해', '광양', '왜교성', '여수', '고흥', '장흥', '강진', '해남', '벽파진', '우수영', '목포'] },
  { k: 'c', nm: '경상 앞바다', p: ['마산포', '웅천', '거제', '통영', '고성'] },
  { k: 'c', nm: '전라 조운로', p: ['목포', '영광', '부안', '군산'] },
  { k: 'c', nm: '충청 조운로', p: ['군산', '서천', '보령', '태안', '제물포', '강화', '조강'] },
  { k: 'c', nm: '아산만', p: ['태안', '아산', '수원', '제물포'] },
  { k: 'c', nm: '황해 뱃길', n: 1, p: ['강화', '벽란도', '연안', '해주', '옹진', '장연', '용강'] },
  { k: 'c', nm: '평안 뱃길', n: 1, p: ['용강', '청천강어귀', '정주', '선천', '용천'] },
  { k: 'c', nm: '동해 뱃길', p: ['울산', '염포', '포항', '영덕', '죽변', '삼척', '강릉', '양양', '간성', '통천', '원산'] },
  { k: 'c', nm: '함경 뱃길', n: 1, p: ['원산', '함흥', '홍원', '이원', '단천', '성진', '명천', '경성'] },
  { k: 'c', nm: '제주 뱃길', p: ['제주', '진도', '벽파진'] },
];
const hyp = Math.hypot;
function rdp(P, e) { if (P.length < 3) return P; let m = 0, mi = 0; const [a, b] = [P[0], P[P.length - 1]], L = hyp(b[0] - a[0], b[1] - a[1]) || 1e-9; for (let i = 1; i < P.length - 1; i++) { const d = L < 1e-6 ? hyp(P[i][0] - a[0], P[i][1] - a[1]) : Math.abs((b[0] - a[0]) * (a[1] - P[i][1]) - (a[0] - P[i][0]) * (b[1] - a[1])) / L; if (d > m) { m = d; mi = i; } } return m <= e ? [a, b] : [...rdp(P.slice(0, mi + 1), e).slice(0, -1), ...rdp(P.slice(mi), e)]; }
const pts = f => { const o = []; for (let i = 0; i < f.length; i += 2) o.push([f[i], f[i + 1]]); return o; };
const lenOf = P => { let l = 0; for (let i = 1; i < P.length; i++) l += hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return l; };
class Heap { constructor() { this.a = []; } push(k, v) { const a = this.a; let i = a.length; a.push([k, v]); while (i) { const p = (i - 1) >> 1; if (a[p][0] <= k) break; a[i] = a[p]; i = p; } a[i] = [k, v]; } pop() { const a = this.a, t = a[0], l = a.pop(); if (a.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= a.length) break; if (c + 1 < a.length && a[c + 1][0] < a[c][0]) c++; if (a[c][0] >= l[0]) break; a[i] = a[c]; i = c; } a[i] = l; } return t; } }
const out = {}, bad = [];
for (const mk of ['korea']) {
  const M = SIM.prepMap(MAPDATA[mk]), cs = 1, gw = Math.ceil(M.W / cs), gh = Math.ceil(M.H / cs);
  const ras = rings => { const g = new Uint8Array(gw * gh); for (let y = 0; y < gh; y++) { const Y = (y + 0.5) * cs, xs = []; for (const R of rings) for (let i = 0, j = R.length - 1; i < R.length; j = i++) { const [x1, y1] = R[i], [x2, y2] = R[j]; if ((y1 > Y) !== (y2 > Y)) xs.push(x1 + (Y - y1) / (y2 - y1) * (x2 - x1)); } xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.max(0, Math.ceil(xs[i] / cs - 0.5)); x < gw && (x + 0.5) * cs < xs[i + 1]; x++) g[y * gw + x] = 1; } return g; };
  // 겹치는 고리(섬)는 짝수·홀수로 뒤집히지 않게 고리마다 따로 칠한다
  const land = new Uint8Array(gw * gh); for (const R of [...M.land_, ...M.neutral_]) { const g = ras([pts(R)]); for (let i = 0; i < g.length; i++) land[i] |= g[i]; }
  // 바다: 가장 크게 이어진 물만 (안쪽 늪·막힌 만은 뺀다)
  const sea = new Uint8Array(gw * gh); { const lab = new Int32Array(gw * gh); let c = 0, bestC = 0, bn = 0; for (let i = 0; i < lab.length; i++) if (!land[i] && !lab[i]) { c++; let n = 0; const st = [i]; lab[i] = c; while (st.length) { const u = st.pop(); n++; const x = u % gw; for (const v of [x ? u - 1 : -1, x < gw - 1 ? u + 1 : -1, u - gw, u + gw]) if (v >= 0 && v < lab.length && !land[v] && !lab[v]) { lab[v] = c; st.push(v); } } if (n > bn) { bn = n; bestC = c; } } for (let i = 0; i < lab.length; i++) sea[i] = lab[i] === bestC ? 1 : 0; }
  const lake = ras(M.lakes_.map(pts));
  // 물길: 뭍에 가까우면 조금 비싸게
  const waterPath = (a, b, ok) => {
    const near = p => { let best = -1, bd = 1e9; const cx = Math.floor(p[0] / cs), cy = Math.floor(p[1] / cs), R = 12; for (let y = cy - R; y <= cy + R; y++) for (let x = cx - R; x <= cx + R; x++) { if (x < 0 || y < 0 || x >= gw || y >= gh || !ok(y * gw + x)) continue; const d = hyp((x + 0.5) * cs - p[0], (y + 0.5) * cs - p[1]); if (d < bd) { bd = d; best = y * gw + x; } } return best; };
    const s = near(a), t = near(b); if (s < 0 || t < 0) return null;
    const D = new Map([[s, 0]]), pv = new Map(), h = new Heap(); h.push(0, s); const tx = t % gw, ty = (t / gw) | 0; let n = 0;
    while (h.a.length && n++ < 900000) { const [, u] = h.pop(); if (u === t) break; const ux = u % gw, uy = (u / gw) | 0, du = D.get(u);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const x = ux + dx, y = uy + dy; if (x < 0 || y < 0 || x >= gw || y >= gh) continue; const v = y * gw + x; if (!ok(v)) continue; let sh = 0; for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const w = (y + ey) * gw + x + ex; if (w >= 0 && w < gw * gh && !ok(w)) sh = 1; } const nd = du + hyp(dx, dy) * (sh ? 1.35 : 1); if (nd < (D.get(v) ?? 1e9)) { D.set(v, nd); pv.set(v, u); h.push(nd + hyp(x - tx, y - ty), v); } } }
    if (!D.has(t)) return null; const P = []; for (let c = t; c != null; c = pv.get(c)) P.push([(c % gw + 0.5) * cs, (((c / gw) | 0) + 0.5) * cs]); P.reverse(); return [a, ...rdp(P, cs * 0.9), b];
  };
  // 강줄기 그래프: 꺾은선의 점을 잇고, 2km 안에서 끊긴 끝은 이어 준다
  const RP = [], RA = [], g2 = new Map(), key = (x, y) => Math.floor(x / 2) * 9999 + Math.floor(y / 2);
  for (const r of M.rivers_) { const P = pts(r.p); P.forEach((p, i) => { const id = RP.length; RP.push(p); RA.push([]); if (i) { const d = hyp(p[0] - RP[id - 1][0], p[1] - RP[id - 1][1]); RA[id].push([id - 1, d]); RA[id - 1].push([id, d]); } const k = key(...p); (g2.get(k) || g2.set(k, []).get(k)).push(id); }); }
  // 끊긴 강줄기의 끝(차수 1)은 5km 안의 가장 가까운 다른 줄기 몇 곳과 잇는다
  const comp = new Int32Array(RP.length).fill(-1); for (let i = 0, c = 0; i < RP.length; i++) if (comp[i] < 0) { const st = [i]; comp[i] = c; while (st.length) { const u = st.pop(); for (const [v] of RA[u]) if (comp[v] < 0) { comp[v] = c; st.push(v); } } c++; }
  const addR = []; RP.forEach((p, i) => { if (RA[i].length > 1) return; const by = new Map(), X = Math.floor(p[0] / 2), Y = Math.floor(p[1] / 2); for (let dx = -3; dx <= 3; dx++) for (let dy = -3; dy <= 3; dy++) for (const j of g2.get((X + dx) * 9999 + Y + dy) || []) { if (comp[j] === comp[i]) continue; const d = hyp(RP[j][0] - p[0], RP[j][1] - p[1]); if (d < 5 && d < (by.get(comp[j]) || [0, 9])[1]) by.set(comp[j], [j, d]); } for (const [j, d] of by.values()) addR.push([i, j, d * 1.5 + 0.2]); });
  for (const [i, j, d] of addR) { RA[i].push([j, d]); RA[j].push([i, d]); }
  const riverPath = (a, b, tol) => { const D = new Map(), pv = new Map(), h = new Heap(); RP.forEach((p, i) => { const d = hyp(p[0] - a[0], p[1] - a[1]); if (d < tol) { D.set(i, d * 3); h.push(d * 3, i); } }); let best = -1, bc = 1e9; while (h.a.length) { const [du, u] = h.pop(); if (du > D.get(u)) continue; if (du > bc) break; const e = hyp(RP[u][0] - b[0], RP[u][1] - b[1]); if (e < tol && du + e * 3 < bc) { bc = du + e * 3; best = u; } for (const [v, w] of RA[u]) if (du + w < (D.get(v) ?? 1e9)) { D.set(v, du + w); pv.set(v, u); h.push(du + w, v); } } if (best < 0) return null; const P = []; for (let c = best; c != null; c = pv.get(c)) P.push(RP[c]); P.reverse(); const o = [a, ...rdp(P, 0.7), b]; return lenOf(o) < 3 * hyp(a[0] - b[0], a[1] - b[1]) + 10 ? o : null; };
  const node = nm => { const c = M.CITY[nm]; const p = c ? [c.x, c.y] : XY[nm] ? M.P(...XY[nm]) : null; if (!p || p[0] < 0 || p[1] < 0 || p[0] > M.W || p[1] > M.H) return null; const v = M.nearV(p[0], p[1], 8); if (v < 0) return null; const d = hyp(M.vx[v] - p[0], M.vy[v] - p[1]); return { nm, v, d, p: [M.vx[v], M.vy[v]] }; };
  out[mk] = [];
  for (const C of CH) {
    const N = C.p.map(n => { const o = node(n); if (!o && true) bad.push(mk + ' ' + C.nm + ' 꼭짓점 없음: ' + n); return o; }).filter(Boolean); if (N.length < 2) continue;
    const pairs = C.k === 'l' ? N.flatMap((a, i) => N.slice(i + 1).map((b, j) => [i, i + 1 + j])) : N.slice(1).map((_, i) => [i, i + 1]);
    const legs = []; for (const [i, j] of pairs) { const a = N[i].p, b = N[j].p; let P = C.k === 'r' ? riverPath(a, b, C.loose ? 12 : 8) : C.k === 'l' ? waterPath(a, b, v => lake[v]) : waterPath(a, b, v => sea[v]); if (!P) { bad.push(`${mk} ${C.nm} ${N[i].nm}–${N[j].nm}: 물길을 못 찾아 곧게`); P = [a, b]; } const L = Math.max(lenOf(P), hyp(a[0] - b[0], a[1] - b[1])) * (P.length === 2 ? 1.3 : 1); /* 곧게 이은 강은 굽이를 셈해 1.3배 */ legs.push([i, j, Math.round(L), P.slice(1, -1).flatMap(p => p.map(x => Math.round(x * 10)))]); }
    out[mk].push({ k: C.k, nm: C.nm, cap: C.cap || 0, n: C.n || 0, y: C.y || 0, u: C.u || 0, p: N.map(o => [o.nm, Math.round(o.p[0] * 10), Math.round(o.p[1] * 10)]), e: legs });
    if (process.env.V) console.log(mk, C.nm, N.map(o => o.nm + (o.d > 3 ? `(${o.d.toFixed(1)}km)` : '')).join('–'), legs.map(l => l[2]).join());
  }
}
fs.writeFileSync(outf, '/* 수운망 (보급용): build/build_water.js 가 만든다. k: r 강(하구→상류) c 바다 l 호수, p 포구 [이름, x, y (0.1km)], e 구간 [i, j, km, 물길 꺾임] */\nconst WATER = ' + JSON.stringify(out) + ';\n');
console.log(bad.join('\n')); console.log(fs.statSync(outf).size);
