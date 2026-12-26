// 수운망 (보급용) 만들기: node build/build_water.js <mapdata.js> kaisen/src/water.js
// 강은 지도의 강줄기를, 바다·호수는 뭍을 피한 물길을 따라 잇고 실제 거리를 잰다. 노선은 근세 수운의 통설을 따른 간추림이다.
const fs = require('fs'), vm = require('vm'), path = require('path');
const [,, mapf, outf] = process.argv;
const ctx = { console, Buffer }; vm.createContext(ctx);
vm.runInContext(['gens.js', 'engine.js'].map(f => fs.readFileSync(path.join(__dirname, '../kaisen/src', f), 'utf8')).join('\n') + '\n' + fs.readFileSync(mapf, 'utf8') + '\nglobalThis.X={SIM,MAPDATA};', ctx);
const { SIM, MAPDATA } = ctx.X;
// 지도의 도시 목록에 없는 나루·포구 (경도, 위도: 근사)
const XY = {
  사카모토: [135.88, 35.07], 야바세: [135.92, 35.01], 하치만포: [136.09, 35.14], 나가하마: [136.26, 35.38], 시오쓰: [136.16, 35.52], 마이바라: [136.29, 35.32],
  스노마타: [136.69, 35.37], 가사마쓰: [136.76, 35.36], 오코시: [136.74, 35.31], 사야: [136.73, 35.13], 한다: [136.93, 34.89], 오미나토: [136.74, 34.52], 도바항: [136.84, 34.48], 시로코: [136.59, 34.83],
  오와세: [136.20, 34.07], 가케즈카: [137.79, 34.66], 사가라: [138.20, 34.68], 시미즈: [138.49, 35.02], 시모다: [138.94, 34.68], 미사키: [139.62, 35.14], 야이즈: [138.32, 34.87],
  무로쓰: [134.50, 34.77], 우시마도: [134.16, 34.62], 도모: [133.38, 34.38], 시모쓰이: [133.80, 34.43], 가미노세키: [132.11, 33.83], 미쓰하마: [132.71, 33.86], 기시와다: [135.37, 34.46],
  사카이미나토: [133.23, 35.54], 미쿠니: [136.15, 36.21], 데라도마리: [138.76, 37.64], 나오에쓰: [138.25, 37.18], 후시키: [137.06, 36.79], 미야노코시: [136.61, 36.61],
  세키야도: [139.78, 36.10], 구라가노: [139.05, 36.29], 노다: [139.87, 35.95], 아쿠쓰: [140.02, 36.72], 유이와이: [139.80, 36.30], 오이시다: [140.37, 38.59], 구로사와지리: [141.12, 39.29], 이시마키: [141.30, 38.43],
  아라하마: [140.87, 38.04], 미나토: [140.06, 39.76], 우라도: [133.57, 33.50], 사쓰마센다이: [130.30, 31.82], 와카쓰: [130.37, 33.21], 오카가키: [130.66, 33.89], 가리와노: [140.37, 39.53],
};
// k: r 강 (하구 → 상류), c 바다, l 호수(모든 포구 사이). cap: 하루에 지나가는 병량(명분), n: 북쪽 바다(겨울에 거의 닫힘), y: 이 해부터
const CH = [
  { k: 'r', nm: '요도가와', cap: 60000, p: ['오사카', '히라카타', '요도', '후시미'] },
  { k: 'r', nm: '다카세가와', cap: 20000, y: 1614, p: ['후시미', '교토'] },
  { k: 'r', nm: '기노카와', cap: 20000, p: ['와카야마', '하시모토', '고조'] },
  { k: 'r', nm: '기소가와', cap: 40000, p: ['구와나', '오코시', '가사마쓰', '이누야마'] },
  { k: 'r', nm: '나가라가와', cap: 30000, p: ['구와나', '스노마타', '기후', '세키'] },
  { k: 'r', nm: '이비가와', cap: 26000, p: ['구와나', '오가키'] },
  { k: 'r', nm: '야하기가와', cap: 18000, p: ['한다', '오카자키', '고로모'], loose: 1 },
  { k: 'r', nm: '도요가와', cap: 12000, p: ['요시다', '신시로'] },
  { k: 'r', nm: '덴류가와', cap: 10000, p: ['가케즈카', '후타마타'] },
  { k: 'r', nm: '후지카와', cap: 12000, y: 1612, p: ['이와부치', '미노부', '가지카자와'] },
  { k: 'r', nm: '도네가와', cap: 50000, y: 1654, p: ['조시', '사와라', '세키야도', '구라가노'] },
  { k: 'r', nm: '에도가와', cap: 50000, y: 1641, p: ['에도', '세키야도'] },
  { k: 'r', nm: '옛 도네가와', cap: 26000, u: 1654, p: ['에도', '세키야도', '구라가노'], loose: 1 },
  { k: 'r', nm: '아라카와', cap: 26000, p: ['에도', '센주', '가와고에'], loose: 1 },
  { k: 'r', nm: '기누가와', cap: 18000, p: ['세키야도', '유키', '아쿠쓰'], loose: 1 },
  { k: 'r', nm: '나카가와', cap: 14000, p: ['나카미나토', '미토', '히타치 오미야', '가라스야마'] },
  { k: 'r', nm: '아부쿠마가와', cap: 14000, y: 1664, p: ['아라하마', '후쿠시마'] },
  { k: 'r', nm: '기타카미가와', cap: 34000, p: ['이시노마키', '이치노세키', '미즈사와', '기타카미', '하나마키', '모리오카'] },
  { k: 'r', nm: '모가미가와', cap: 34000, p: ['사카타', '기요카와', '후루쿠치', '오이시다', '사가에', '아테라자와'] },
  { k: 'r', nm: '오모노가와', cap: 18000, p: ['미나토', '구보타', '가리와노', '오마가리'] },
  { k: 'r', nm: '요네시로가와', cap: 12000, p: ['노시로', '오다테'] },
  { k: 'r', nm: '아가노가와', cap: 24000, p: ['니가타', '니쓰', '쓰가와'] },
  { k: 'r', nm: '시나노가와', cap: 34000, p: ['니가타', '산조', '나가오카', '오지야'] },
  { k: 'r', nm: '구즈류가와', cap: 14000, p: ['미쿠니', '후쿠이'] },
  { k: 'r', nm: '유라가와', cap: 12000, p: ['미야즈', '후쿠치야마'], loose: 1 },
  { k: 'r', nm: '요시이가와', cap: 16000, p: ['오카야마', '쓰야마'], loose: 1 },
  { k: 'r', nm: '아사히가와', cap: 16000, p: ['오카야마', '미마사카 가쓰야마'] },
  { k: 'r', nm: '요시노가와', cap: 22000, p: ['도쿠시마', '와키마치', '이케다'] },
  { k: 'r', nm: '지쿠고가와', cap: 26000, p: ['와카쓰', '구루메', '히타'] },
  { k: 'r', nm: '온가가와', cap: 18000, p: ['오카가키', '노가타', '이즈카'] },
  { k: 'r', nm: '구마가와', cap: 10000, y: 1665, p: ['야쓰시로', '히토요시'] },
  { k: 'r', nm: '오요도가와', cap: 12000, p: ['미야자키', '미야코노조'], y: 1800 },
  { k: 'r', nm: '기쿠치가와', cap: 14000, p: ['다카세', '야마가'] },
  { k: 'l', nm: '비와호', cap: 60000, p: ['오쓰', '사카모토', '야바세', '하치만포', '히코네', '마이바라', '나가하마', '시오쓰', '이마즈'] },
  { k: 'c', nm: '세토 안바다', p: ['오사카', '니시노미야', '효고', '아카시', '무로쓰', '오카야마', '후쿠야마', '오노미치', '다케하라', '히로시마', '이와쿠니', '도쿠야마', '미타지리', '시모노세키'] },
  { k: 'c', nm: '이즈미·기이 앞바다', p: ['오사카', '사카이', '기시와다', '와카야마', '다나베', '신구', '오와세', '도바항'] },
  { k: 'c', nm: '아와·사누키 앞바다', p: ['효고', '무야', '다카마쓰', '마루가메', '이마바리', '미쓰하마', '미타지리'] },
  { k: 'c', nm: '아와 뱃길', p: ['와카야마', '도쿠시마', '무야'] },
  { k: 'c', nm: '이세만', p: ['도바항', '오미나토', '쓰', '시로코', '욧카이치', '구와나', '아쓰타', '도코나메', '한다', '요시다'] },
  { k: 'c', nm: '이세만 건너기', p: ['오미나토', '도코나메', '욧카이치'] },
  { k: 'c', nm: '엔슈나다', p: ['도바항', '요시다', '아라이', '가케즈카', '야이즈', '시미즈', '누마즈', '오다와라', '우라가', '에도'] },
  { k: 'c', nm: '보소 앞바다', p: ['우라가', '다테야마', '가쓰우라', '조시', '나카미나토', '다이라', '소마', '아라하마', '이시노마키', '게센누마', '가마이시', '미야코', '하치노헤'], },
  { k: 'c', nm: '에도만', p: ['에도', '기사라즈', '우라가'] },
  { k: 'c', nm: '북쪽 뱃길', n: 1, p: ['시모노세키', '하기', '하마다', '이즈모', '돗토리', '도요오카', '미야즈', '오바마', '쓰루가', '미쿠니', '미야노코시', '하쿠이', '와지마', '나나오', '후시키', '이토이가와', '나오에쓰', '가시와자키', '데라도마리', '니가타', '쓰루오카', '사카타', '혼조', '미나토', '노시로', '후카우라', '아오모리'] },
  { k: 'c', nm: '도사 앞바다', p: ['도쿠시마', '우라도', '스사키', '나카무라', '우와지마', '미쓰하마'] },
  { k: 'c', nm: '겐카이나다', p: ['시모노세키', '고쿠라', '후쿠오카', '가라쓰', '히라도', '사세보', '나가사키'] },
  { k: 'c', nm: '아리아케 바다', p: ['나가사키', '구치노쓰', '시마바라', '와카쓰', '다카세', '가와시리', '야쓰시로', '미나마타', '아쿠네', '사쓰마센다이', '구시키노', '마쿠라자키', '이부스키', '가고시마', '가지키'] },
  { k: 'c', nm: '시마바라 뱃길', p: ['시마바라', '가와시리'] },
  { k: 'c', nm: '휴가 앞바다', p: ['고쿠라', '나카쓰', '벳푸', '우스키', '사이키', '노베오카', '호소시마', '미미쓰', '미야자키', '아부라쓰', '시부시', '다루미즈', '가고시마'] },
];
const hyp = Math.hypot;
function rdp(P, e) { if (P.length < 3) return P; let m = 0, mi = 0; const [a, b] = [P[0], P[P.length - 1]], L = hyp(b[0] - a[0], b[1] - a[1]) || 1e-9; for (let i = 1; i < P.length - 1; i++) { const d = L < 1e-6 ? hyp(P[i][0] - a[0], P[i][1] - a[1]) : Math.abs((b[0] - a[0]) * (a[1] - P[i][1]) - (a[0] - P[i][0]) * (b[1] - a[1])) / L; if (d > m) { m = d; mi = i; } } return m <= e ? [a, b] : [...rdp(P.slice(0, mi + 1), e).slice(0, -1), ...rdp(P.slice(mi), e)]; }
const pts = f => { const o = []; for (let i = 0; i < f.length; i += 2) o.push([f[i], f[i + 1]]); return o; };
const lenOf = P => { let l = 0; for (let i = 1; i < P.length; i++) l += hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return l; };
class Heap { constructor() { this.a = []; } push(k, v) { const a = this.a; let i = a.length; a.push([k, v]); while (i) { const p = (i - 1) >> 1; if (a[p][0] <= k) break; a[i] = a[p]; i = p; } a[i] = [k, v]; } pop() { const a = this.a, t = a[0], l = a.pop(); if (a.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= a.length) break; if (c + 1 < a.length && a[c + 1][0] < a[c][0]) c++; if (a[c][0] >= l[0]) break; a[i] = a[c]; i = c; } a[i] = l; } return t; } }
const out = {}, bad = [];
for (const mk of ['japan', 'kyushu']) {
  const M = SIM.prepMap(MAPDATA[mk]), cs = mk === 'japan' ? 1.5 : 0.75, gw = Math.ceil(M.W / cs), gh = Math.ceil(M.H / cs);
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
    const N = C.p.map(n => { const o = node(n); if (!o && mk === 'japan') bad.push(mk + ' ' + C.nm + ' 꼭짓점 없음: ' + n); return o; }).filter(Boolean); if (N.length < 2) continue;
    if (mk === 'kyushu' && C.k === 'c' && !['아리아케 바다', '휴가 앞바다', '겐카이나다', '시마바라 뱃길'].includes(C.nm)) continue;
    const pairs = C.k === 'l' ? N.flatMap((a, i) => N.slice(i + 1).map((b, j) => [i, i + 1 + j])) : N.slice(1).map((_, i) => [i, i + 1]);
    const legs = []; for (const [i, j] of pairs) { const a = N[i].p, b = N[j].p; let P = C.k === 'r' ? riverPath(a, b, C.loose ? 12 : 8) : C.k === 'l' ? waterPath(a, b, v => lake[v]) : waterPath(a, b, v => sea[v]); if (!P) { bad.push(`${mk} ${C.nm} ${N[i].nm}–${N[j].nm}: 물길을 못 찾아 곧게`); P = [a, b]; } const L = Math.max(lenOf(P), hyp(a[0] - b[0], a[1] - b[1])) * (P.length === 2 ? 1.3 : 1); /* 곧게 이은 강은 굽이를 셈해 1.3배 */ legs.push([i, j, Math.round(L), P.slice(1, -1).flatMap(p => p.map(x => Math.round(x * 10)))]); }
    out[mk].push({ k: C.k, nm: C.nm, cap: C.cap || 0, n: C.n || 0, y: C.y || 0, u: C.u || 0, p: N.map(o => [o.nm, Math.round(o.p[0] * 10), Math.round(o.p[1] * 10)]), e: legs });
    if (process.env.V) console.log(mk, C.nm, N.map(o => o.nm + (o.d > 3 ? `(${o.d.toFixed(1)}km)` : '')).join('–'), legs.map(l => l[2]).join());
  }
}
fs.writeFileSync(outf, '/* 수운망 (보급용): build/build_water.js 가 만든다. k: r 강(하구→상류) c 바다 l 호수, p 포구 [이름, x, y (0.1km)], e 구간 [i, j, km, 물길 꺾임] */\nconst WATER = ' + JSON.stringify(out) + ';\n');
console.log(bad.join('\n')); console.log(fs.statSync(outf).size);
