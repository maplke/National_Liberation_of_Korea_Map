/* ===== bridge.js ===== */
/* 영지전의 회전을 회전 엔진(FL)의 전장으로 옮긴다. 넣는 값은 자동 판정(R.sideIn)과 같다 */
const BR = (() => {
  'use strict';
  let un = 0;
  function reg(p, tr) { const sk = 3 + (++un % 900000) * 1e-6, old = GEN.DB[p.nm]; GEN.DB[p.nm] = [p.st.t, p.st.w, p.st.i, p.st.p, p.per, Math.max(40, Math.round(p.loy)), tr]; GEN.of(p.nm, sk); if (old) GEN.DB[p.nm] = old; else delete GEN.DB[p.nm]; return sk; }
  const TRS = p => (p.st.w >= 78 ? '騎' : '') + (p.st.i >= 78 ? '謀' : '') + (p.st.t >= 82 ? '鼓' : '') + (p.per === 'cautious' ? '築' : p.per === 'rash' ? '追' : '');
  function make(S, B) {
    const M = GEO_W.M, d = RM.date(S.t), wA = RM.inB(S, B, 'A'), wD = RM.inB(S, B, 'D'), hA = S.H[wA[0].h], hD = S.H[wD[0].h];
    const sc = { id: 'yj', map: 'korea', era: 'rt', cal: 'lunar', name: '', year: 1200, start: [1200, d.m, Math.min(28, d.d), 8], days: 9, cmb: 1, sgK: 1, sides: { 1: { nm: hA.nm, kj: hA.kj, c: hA.c, ink: '#f4ecd8' }, 2: { nm: hD.nm, kj: hD.kj, c: hD.c, ink: '#f4ecd8' } }, places: [], armies: [], ai: {} };
    const G = SIM.newGame(sc, { korea: M }, { seed: (S.rs ^ B.id * 7919) >>> 0, player: 0, diff: 1 });
    const r = RM.rnd(S), wx = d.m === 12 || d.m <= 2 ? (r < 0.3 ? 'snow' : 'clear') : d.m === 6 || d.m === 7 ? (r < 0.35 ? 'rain' : 'clear') : r < 0.12 ? 'rain' : r < 0.2 ? 'fog' : 'clear'; G.wxFix = G.wx = SIM.wxPreset(wx);
    const v = M.nearV(B.x, B.y, 40), x = M.vx[v], y = M.vy[v]; let an = Math.PI * 0.5; { const a = wA[0]; if (a.fr != null) { const f = GEO_W.F[a.fr]; if (Math.hypot(f.x - x, f.y - y) > 2) an = Math.atan2(f.y - y, f.x - x); } } // 공격하는 쪽은 온 길 쪽에 선다
    const map = new Map(), all = []; const put = (a, s, i, n, hq) => { const g = a.g.map(k => S.P[k]).filter(Boolean), ld = g[0] || { nm: '이끄는 이 없음', st: { t: 35, w: 40, i: 35, p: 35 }, per: 'cautious', loy: 60 }, sg = s === 1 ? 1 : -1, off = (i - (n - 1) / 2) * 0.55, ax = x + Math.cos(an) * 0.9 * sg - Math.sin(an) * off, ay = y + Math.sin(an) * 0.9 * sg + Math.cos(an) * off; const h = RM.sideIn(S, B, s === 1 ? 'A' : 'D');
      const e = SIM.addArmy(G, { side: s, nm: ld.nm + ' 군', ldr: ld.nm, sk: reg(ld, TRS(ld)), men: Math.round(a.men), mix: Object.fromEntries(RM.KS.map(k => [k, Math.round(a.u[k] * a.men)])), q: 0.95 + (a.sup <= 0 ? -0.15 : 0) + (h.why.some(z => z[0] === '산간에 익은 가풍') ? 0.05 : 0), mor: Math.round(Math.max(25, a.mor)), ent: s === 2 && B.t0 - (a.arr || 0) > 6 ? 0.35 : 0, at: M.LL(ax, ay), hq, mon: S.H[a.h].kj }); e.x = ax; e.y = ay; for (const q of g.slice(1)) e.gens.push({ ldr: q.nm, sk: reg(q, TRS(q)), mon: S.H[a.h].kj, nm: q.nm + ' 군', hq: false, tag: '' }); GEN.autoRoles(e, 'rt'); map.set(e.id, a); all.push(e); };
    const o = RM.sideIn(S, B, 'A').ld, o2 = RM.sideIn(S, B, 'D').ld; const bl = L => L.slice().sort((p, q) => q.men - p.men); bl(wA).forEach((a, i, L) => put(a, 1, i, L.length, i === 0)); bl(wD).forEach((a, i, L) => put(a, 2, i, L.length, i === 0));
    const nf = GEO_W.F.slice().sort((p, q) => Math.hypot(p.x - x, p.y - y) - Math.hypot(q.x - x, q.y - y))[0]; const b = SIM.startBattle(G, { x, y, v }, 1, all, nf.nm + ' 어귀');
    return { G, b, map, ps: wA.some(a => a.h === S.pl) ? 1 : 2 };
  }
  // 전장에서 끝난 결과 → settle 이 받는 모양
  function result(S, B, J, res) {
    const per = {}, lo = { 1: [0, 0], 2: [0, 0] }; for (const r of res.armies) { const a = J.map.get(r.a.id); if (!a) continue; per[a.id] = RM.clamp(r.lost / Math.max(1, r.m0), 0, 0.95); lo[r.side][0] += r.lost; lo[r.side][1] += r.m0; }
    const w = res.w === 1 ? 'A' : 'D', lA = lo[1][0] / Math.max(1, lo[1][1]), lD = lo[2][0] / Math.max(1, lo[2][1]), a = w === 'A' ? lA : lD, l = w === 'A' ? lD : lA; return { w, lA, lD, per, calm: l < 0.02 && a < 0.02, k: RM.clamp(l / Math.max(0.03, a), 1, 4) };
  }
  return { make, result };
})();
