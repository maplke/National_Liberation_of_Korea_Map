/* ============================================================
   포진과 편제
   - 자리: 이름난 싸움이면 두 편이 실제로 선 산과 마을 (POSTS), 아니면 전열의 몫과 가까운 요지
   - 편제: 싸우는 동안에도 부대를 떼어 새 진을 만들고, 합치고, 지휘를 바꾼다. 총대장 본진에서 전령이 명을 가져간다
   ============================================================ */
const POST = (() => {
  const ROLE = { hq: '본진', van: '선봉', mid: '중군', left: '좌익', right: '우익', res: '예비', watch: '견제' };
  const ORDER = ['van', 'left', 'right', 'mid', 'hq', 'res', 'watch'];
  const bare = s => String(s || '').replace(/ (가신단|가신|근번)$/, '');
  const namesOf = L => { const o = new Set(); for (const a of L) { o.add(a.ldr); for (const g of a.gens || []) o.add(g.ldr); } return o; };
  /* ---------------- 이 싸움에 맞는 사적 ---------------- */
  // 이름이 맞는 장수가 많은 쪽으로 두 편을 짝짓고, 아무도 없으면 군세가 온 방향으로 짝짓는다
  function histOf(CG, B, ps) {
    if (typeof POSTS === 'undefined') return null; const hit = REAL.find(CG, B.x, B.y); if (!hit) return null; const P = POSTS[hit.f.id]; if (!P) return null;
    const A = { 1: CSIM.inBattle(CG, B, 1), 2: CSIM.inBattle(CG, B, 2) }, es = 3 - ps, nm = { 1: namesOf(A[1]), 2: namesOf(A[2]) };
    const hitN = (s, c) => P.c[c].p.reduce((t, p) => t + p[0].filter(n => nm[s].has(n)).length, 0);
    const m0 = hitN(ps, 0) + hitN(es, 1), m1 = hitN(ps, 1) + hitN(es, 0);
    let ci = m0 > m1 ? 0 : 1;
    if (m0 === m1) {
      const cen = L => { let x = 0, y = 0, n = 0; for (const a of L) { const m = CSIM.menOf(a); x += a.x * m; y += a.y * m; n += m; } return n ? [x / n, y / n] : [B.x, B.y]; };
      const [px, py] = cen(A[ps]), [ex, ey] = cen(A[es]), th = Math.atan2(ey - py, ex - px), cs = c => Math.cos((P.c[c].ax - 90) * Math.PI / 180 - th); ci = cs(0) >= cs(1) ? 0 : 1;
    }
    return { P, f: hit.f, ci, camp: { [ps]: P.c[ci], [es]: P.c[1 - ci] }, n: Math.max(m0, m1), nm: P.nm };
  }
  // 사적의 자리가 모두 들어오게 전장의 가운데와 크기를 정한다
  function frame(H, ps, W0, H0) {
    const f = H.f, th = (H.camp[ps].ax - 90) * Math.PI / 180, ca = Math.cos(th), sa = Math.sin(th), HALF = 5000; // 귀퉁이가 자료 밖으로 조금 나가는 것은 가장자리 표고로 메운다
    const E = lo => (lo - f.c[0]) * 111320 * Math.cos(f.c[1] * Math.PI / 180), N = la => (la - f.c[1]) * 110950;
    let u0 = 1e9, u1 = -1e9, l0 = 1e9, l1 = -1e9;
    for (const c of H.P.c) for (const p of c.p) { const e = E(p[2]), n = N(p[3]), u = e * ca - n * sa, l = -e * sa - n * ca; u0 = Math.min(u0, u); u1 = Math.max(u1, u); l0 = Math.min(l0, l); l1 = Math.max(l1, l); }
    const uc = (u0 + u1) / 2, lc = (l0 + l1) / 2, cE = uc * ca - lc * sa, cN = -uc * sa - lc * ca;
    let W = clamp((l1 - l0) / FL_M + 60, W0, 300), Hh = clamp((u1 - u0) / FL_M + 56, H0, 300);
    // 실측 자료 (9.5km 네모) 밖으로 나가면 줄인다
    for (let k = 0; k < 60; k++) { let mx = 0; for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const u = a * Hh / 2 * FL_M, l = b * W / 2 * FL_M; mx = Math.max(mx, Math.abs(cE + u * ca - l * sa), Math.abs(cN - u * sa - l * ca)); } if (mx <= HALF) break; W = Math.max(150, W * 0.98); Hh *= 0.98; }
    return { theta: th, E: cE, N: cN, W, H: Hh, pt: p => [E(p[2]), N(p[3])] };
  }
  /* ---------------- 자리 ---------------- */
  function slots(Bt, s) {
    const C = Bt.slotC || (Bt.slotC = {}); if (C[s]) return C[s];
    const M = Bt.M, T = Bt.T, out = [], up = s === Bt.ps ? -1 : 1;
    const put = (o, x, y) => { x = clamp(x, 5, M.W - 5); y = clamp(y, 5, M.H - 5); let c = M.cell(x, y); if (!M.pass[c] || (Bt.bigC != null && M.comp[c] !== Bt.bigC)) { let b = -1, bd = 34; for (let k = 0; k < M.N; k++) if (M.pass[k] && (Bt.bigC == null || M.comp[k] === Bt.bigC)) { const d = hyp(M.cx(k) - x, M.cy(k) - y); if (d < bd) { bd = d; b = k; } } if (b < 0) return; x = M.cx(b); y = M.cy(b); } out.push(Object.assign(o, { i: out.length, x, y })); };
    if (Bt.hist) { for (const p of Bt.hist.camp[s].p) { const [x, y] = T.toL(Bt.histF.pt(p)); put({ who: p[0], nm: p[1], role: p[4], hist: 1 }, x, y); } return (C[s] = out); }
    const [z0, z1] = Bt.zone[s], ya = Math.min(z0, z1), yb = Math.max(z0, z1), yf = up < 0 ? ya + 3 : yb - 3, d = Math.min(yb - ya - 6, 46), us = Bt.G.units.filter(u => u.side === s && !u.dead);
    const half = clamp(us.length * 5.5, 24, M.W * 0.38), nar = Bt.site.narrow, cx = y => nar && T.cxAt ? T.cxAt(y) : M.W / 2, w = nar ? 14 : half;
    const y1 = yf - up * 2, y2 = yf - up * d * 0.4, y3 = yf - up * d * 0.85;
    put({ nm: '선봉', role: 'van' }, cx(y1), y1); put({ nm: '좌익', role: 'left' }, cx(y2) + up * w * 0.85, y1 - up * 5); put({ nm: '우익', role: 'right' }, cx(y2) - up * w * 0.85, y1 - up * 5);
    put({ nm: '중군', role: 'mid' }, cx(y2), y2); put({ nm: '본진', role: 'hq' }, cx(y3), y3); put({ nm: '예비', role: 'res' }, cx(y3) - up * w * 0.5, y3);
    // 구역 안의 이름난 고지와 마을
    const far = (x, y) => y >= ya && y <= yb && x > 5 && x < M.W - 5 && !out.some(o => hyp(o.x - x, o.y - y) < 11);
    let n = 0; const add = (nm, x, y, role) => { if (n < 5 && nm && far(x, y)) { n++; put({ nm, role, land: 1 }, x, y); } };
    for (const h of T.hills || []) add(h[2], h[0], h[1], 'watch'); for (const ob of Bt.objs || []) add(ob.nm, ob.x, ob.y, 'watch');
    return (C[s] = out);
  }
  // 부대를 한 자리에 모아 세운다: 앞줄 사격, 둘째 줄 창, 양옆 기마, 뒤에 포와 본진
  function stand(Bt, us, x, y) {
    const M = Bt.M; us = us.filter(u => !u.dead); if (!us.length) return 0; const up = us[0].side === Bt.ps ? -1 : 1, by = (t, g) => us.filter(u => u.type === t && !!u.gen === !!g);
    const line = [...by('s'), ...by('i')], cap = Math.max(3, Math.ceil(Math.sqrt(line.length * 2.4))), rows = []; for (let i = 0; i < line.length; i += cap) rows.push(line.slice(i, i + cap));
    const G = us.filter(u => u.gen), art = by('g'), cav = by('c'), wd = Math.max(1, ...rows.map(r => r.length)) * 9; if (art.length) rows.push(art); if (G.length) { if (rows.length) rows[rows.length - 1].splice(Math.floor(rows[rows.length - 1].length / 2), 0, ...G); else rows.push(G); }
    const d0 = (rows.length - 1) * 4, P = []; rows.forEach((r, j) => r.forEach((u, i) => P.push([u, x + (i - (r.length - 1) / 2) * 9, y + up * d0 - up * j * 8])));
    cav.forEach((u, i) => P.push([u, x + (rows.length ? (i % 2 ? 1 : -1) * (wd / 2 + 5 + (i >> 1) * 7) : (i - (cav.length - 1) / 2) * 9), y]));
    const taken = Bt.G.units.filter(u => !u.dead && !us.includes(u)); let n = 0;
    for (const [u, px, py] of P) {
      let b = null, bd = 1e9; // 막힌 땅과 겹친 자리를 피해 가장 가까운 곳에
      for (let r = 0; r <= 26 && !b; r += 2.5) for (let k = 0; k < (r ? 12 : 1); k++) { const an = k / 12 * 6.2832, nx = clamp(px + Math.cos(an) * r, 3, M.W - 3), ny = clamp(py + Math.sin(an) * r, 3, M.H - 3), c = M.cell(nx, ny); if (!M.pass[c] || taken.some(v => hyp(v.x - nx, v.y - ny) < 5)) continue; const d = hyp(nx - px, ny - py) + (Bt.bigC != null && M.comp[c] !== Bt.bigC ? 20 : 0); if (d < bd) { bd = d; b = [nx, ny]; } }
      if (b) { u.x = u.px = u.hx = b[0]; u.y = u.py = u.hy = b[1]; n++; } u.path = null; u.ord = { ty: 'hold' }; u.bx = null; u.fm = 'yoko'; u.fmPos = ''; if (u.hid && !TAC.coverOK(Bt, u)) u.hid = false; taken.push(u);
    }
    return n;
  }
  const units = (Bt, f) => SIM.formUnits(Bt.G, f).filter(u => !u.dead);
  // 자리마다 누가 서 있나: 가운데가 가까운 진·군
  function holder(Bt, s, sl) {
    let best = null, bd = 15; for (const f of Bt.G.forms) { if (f.gone || f.side !== s) continue; const us = units(Bt, f); if (!us.length) continue; const x = us.reduce((t, u) => t + u.x, 0) / us.length, y = us.reduce((t, u) => t + u.y, 0) / us.length, d = hyp(x - sl.x, y - sl.y) + (f.kind === 'corps' ? 4 : 0); if (d < bd) { bd = d; best = f; } } return best;
  }
  // 이름이 맞는 장수는 제자리에, 나머지는 큰 군세부터 남은 자리에
  function standAll(Bt, s, only) {
    const S = slots(Bt, s), G = Bt.G, used = new Set(), done = new Set(); let named = 0;
    const F = k => G.forms.filter(f => !f.gone && f.side === s && f.kind === k && (!only || only(f))), at = n => S.find(o => o.who && o.who.some(w => w === n || bare(w) === bare(n)));
    const armies = F('army'), go = (f, us, sl, nm) => { const k = [...used].filter(i => i === sl.i).length, up = s === Bt.ps ? -1 : 1, q = Bt.load = Bt.load || {}; const j = q[s + ':' + sl.i] || 0; stand(Bt, us, sl.x + (j % 2 ? 1 : -1) * Math.ceil(j / 2) * 16, sl.y - up * (j > 2 ? 10 : 0)); q[s + ':' + sl.i] = j + 1; used.add(sl.i); for (const u of us) done.add(u.id); if (nm) named++; void k; };
    Bt.load = {};
    for (const a of armies) for (const cid of a.kids) { const c = G.F.get(cid); if (!c || c.gone || c.cmdr === a.cmdr) continue; const sl = at(c.cmdr); if (sl && sl !== at(a.cmdr)) go(c, units(Bt, c), sl, 1); }
    const rest = []; for (const a of armies) { const us = units(Bt, a).filter(u => !done.has(u.id)); if (!us.length) continue; const sl = at(a.cmdr); if (sl) go(a, us, sl, 1); else rest.push([a, us]); }
    for (const c of F('corps')) if (!c.par) { const us = units(Bt, c).filter(u => !done.has(u.id)); if (us.length) rest.push([c, us]); }
    const men = us => us.reduce((t, u) => t + u.men0, 0), hq = Bt.hq && Bt.hq[s]; rest.sort((p, q) => men(q[1]) - men(p[1]));
    // 총대장은 본진 자리로
    rest.sort((p, q) => (q[0].aid === hq && hq != null ? 1 : 0) - (p[0].aid === hq && hq != null ? 1 : 0));
    // 군세가 적으면 진 단위로 나눠 여러 자리를 채운다
    const free = () => S.filter(o => !used.has(o.i) && !o.land).sort((p, q) => ORDER.indexOf(p.role) - ORDER.indexOf(q.role));
    for (const [f, us] of rest) {
      const ks = f.kind === 'army' ? f.kids.map(k => G.F.get(k)).filter(c => c && !c.gone) : [f];
      if (rest.length <= 2 && ks.length > 1 && free().length > 2) { for (const c of ks) { const cu = us.filter(u => u.f === c.id); if (!cu.length) continue; const isHQ = cu.some(u => u.gen), fr = free(), sl = (isHQ && fr.find(o => o.role === 'hq')) || fr.find(o => o.role !== 'hq') || fr[0] || S[0]; go(c, cu, sl); } continue; }
      const fr = free(), isHQ = f.aid === hq && hq != null, sl = (isHQ && fr.find(o => o.role === 'hq')) || fr.find(o => o.role !== 'hq') || fr[0] || S.slice().sort((p, q) => ((Bt.load[s + ':' + p.i] || 0) - (Bt.load[s + ':' + q.i] || 0)))[0]; go(f, us, sl);
    }
    return named;
  }
  /* ---------------- 놓을 수 있는 땅 ---------------- */
  function mask(Bt) {
    if (Bt.putM) return Bt.putM; const M = Bt.M, m = new Uint8Array(M.N), [y0, y1] = Bt.zone[Bt.ps]; Bt.putM = m;
    if (!Bt.hist) { for (let i = 0; i < M.N; i++) if (M.pass[i] && M.cy(i) >= y0 && M.cy(i) <= y1) m[i] = 1; return m; }
    const S = slots(Bt, Bt.ps), E = slots(Bt, Bt.es);
    for (let i = 0; i < M.N; i++) { if (!M.pass[i]) continue; const x = M.cx(i), y = M.cy(i); let a = 1e9, b = 1e9; for (const o of S) a = Math.min(a, hyp(o.x - x, o.y - y)); for (const o of E) b = Math.min(b, hyp(o.x - x, o.y - y)); if (a < 34 && b > 18 && a < b * 1.1) m[i] = 1; }
    return m;
  }
  const canPut = (Bt, x, y) => x >= 2 && y >= 2 && x <= Bt.M.W - 2 && y <= Bt.M.H - 2 && !!mask(Bt)[Bt.M.cell(x, y)];
  /* ---------------- 장수 ---------------- */
  // 이 회전에 있는 아군 장수들과 지금 맡은 자리
  function gens(Bt, s) {
    const out = [], seen = new Set(), G = Bt.G;
    const add = (ldr, sk, a) => { if (!ldr || seen.has(ldr)) return; seen.add(ldr); const F = G.forms.filter(f => !f.gone && f.side === s && f.cmdr === ldr); const g = { ldr, ...TAC.OF(ldr, sk) }; out.push({ g, a, posts: F.map(f => f), top: F.find(f => f.kind === 'army') || null, corps: F.find(f => f.kind === 'corps') || null }); };
    for (const a of Bt.CG.armies) if (!a.dead && a.side === s && G.units.some(u => u.aid === a.id)) { add(a.ldr, a.sk, a); for (const g of a.gens || []) add(g.ldr, g.sk, a); }
    return out;
  }
  // 지휘가 바뀌면 부대의 힘도 새 장수에 맞춰 바뀐다
  function retune(u, gs, cm) {
    const L = o => TAC.LEAD(o);
    if (gs && gs !== u.gs) { const k = (1 + 0.05 * L(gs)) / (1 + 0.05 * L(u.gs)); u.q = clamp(u.q * k, 0.5, 1.9); if (u.fire) u.fire *= k; u.gs = gs; u.tr = gs.tr || u.tr; }
    if (cm && cm !== u.cm) { u.meleeK *= (1 + 0.1 * (cm.w - 60) / 40) / (1 + 0.1 * ((u.cm || cm).w - 60) / 40); u.cm = cm; if (u.wait === 'loy' && cm.loy >= 35) u.wait = 0; }
  }
  const topOf = (Bt, f) => f.kind === 'army' ? f : Bt.G.F.get(f.par) || null;
  function cmOf(Bt, f) { if (f.cm) return f.cm; const u = units(Bt, f)[0]; return u ? u.cm : null; }
  function setCmdr(Bt, f, ldr) {
    const L = gens(Bt, f.side), it = L.find(o => o.g.ldr === ldr); if (!it || f.cmdr === ldr) return '';
    const old = f.cmdr, oc = cmOf(Bt, f), was = f.kind === 'army' ? it.top : it.corps; let sw = null;
    const give = (F, nm, cm) => { F.cmdr = nm; F.cm = cm; const us = units(Bt, F); if (F.kind === 'army') { for (const u of us) retune(u, cm, null); for (const k of F.kids) { const c = Bt.G.F.get(k); if (c && !c.cmdr) give(c, nm, cm); } } else for (const u of us) retune(u, null, cm); };
    // 이미 다른 진을 맡고 있으면 두 장수가 자리를 맞바꾼다
    if (was && was !== f && old) { sw = was; give(was, old, oc || it.g); }
    give(f, ldr, it.g); if (f.anon) f.nm = `${ldr.split(/[ ·]/)[0]} 진`; return sw ? sw.nm : '';
  }
  /* ---------------- 편제 바꾸기 ---------------- */
  // 고친 뒤: 떼어 낸 부대는 새 지휘를 따른다
  function follow(Bt, us, f) { const a = f && topOf(Bt, f), cm = f && cmOf(Bt, f), gs = a && cmOf(Bt, a), on = !!(f && (f.auto || (a && a.auto))); for (const u of us) { if (u.dead) continue; retune(u, gs, cm); if (f) u.ai = on; } }
  // 싸우는 동안에는 전령이 닿아야 바뀌고, 대오를 다시 짜느라 기세가 조금 떨어진다. 맞붙은 부대는 더 크게 흔들린다
  function apply(Bt, us, fn) {
    us = us.filter(u => !u.dead); if (!us.length) return 0; if (Bt.phase === 'deploy') { fn(); return 0; }
    let d = 0; for (const u of us) d = Math.max(d, TAC.delay(Bt, u));
    const run = () => { fn(); for (const u of us) if (!u.dead) u.org = Math.max(0, u.org - UT[u.type].org * (u.combat ? 0.1 : 0.03)); if (d) Bt.events.push({ t: Bt.G.t, kind: 'org', side: us[0].side, msg: '편제를 바꾸라는 명이 닿았습니다' }); };
    if (!d) { run(); return 0; } (Bt.orgQ = Bt.orgQ || []).push({ t1: Bt.G.t + d, fn: run }); return d;
  }
  function tick(Bt) { const Q = Bt.orgQ; if (!Q || !Q.length) return; const go = Q.filter(q => q.t1 <= Bt.G.t); Bt.orgQ = Q.filter(q => q.t1 > Bt.G.t); for (const q of go) q.fn(); }
  const live = (Bt, f) => f && !f.gone && Bt.G.F.get(f.id) === f;
  const okU = us => us.filter(u => !u.dead);
  const org = {
    transfer: (Bt, us, c) => apply(Bt, us, () => { us = okU(us); if (!live(Bt, c) || !us.length) return; cmdTransferUnits(Bt.G, us, c); follow(Bt, us, c); }),
    newCorps: (Bt, us, a, ldr, cb) => apply(Bt, us, () => { us = okU(us); if (!us.length) return; const o = us[0].cm, was = Bt.G.F.get(us[0].f), top = live(Bt, a) ? a : was && topOf(Bt, was) && topOf(Bt, was).kind === 'army' ? topOf(Bt, was) : null, f = cmdNewCorps(Bt.G, us, top); if (!f) return; f.nm = `새 진 ${Bt.newN = (Bt.newN || 0) + 1}`; f.anon = 1; f.cmdr = o ? o.ldr : ''; f.cm = o; f.auto = !!(top && top.auto); if (ldr) setCmdr(Bt, f, ldr); follow(Bt, us, f); if (cb) cb(f); }),
    newArmy: (Bt, cs, cb) => apply(Bt, cs.flatMap(c => units(Bt, c)), () => { cs = cs.filter(c => live(Bt, c)); if (!cs.length) return; const f = cmdNewArmy(Bt.G, cs); if (!f) return; f.nm = `${String(cs[0].cmdr || '새').split(/[ ·]/)[0]} 군`; f.cmdr = cs[0].cmdr; f.cm = cmOf(Bt, cs[0]); f.mon = [...(f.cmdr || '軍')][0]; for (const c of cs) follow(Bt, units(Bt, c), c); if (cb) cb(f); }),
    moveCorps: (Bt, c, a) => apply(Bt, units(Bt, c), () => { if (!live(Bt, c) || (a && !live(Bt, a))) return; cmdMoveCorps(Bt.G, c, a); follow(Bt, units(Bt, c), c); }),
    mergeArmy: (Bt, a, b) => apply(Bt, units(Bt, a), () => { if (!live(Bt, a) || !live(Bt, b)) return; for (const k of a.kids.slice()) { const c = Bt.G.F.get(k); if (c) { cmdMoveCorps(Bt.G, c, b); follow(Bt, units(Bt, c), c); } } }),
    detach: (Bt, us) => apply(Bt, us, () => cmdDetachUnits(Bt.G, okU(us))),
    dissolve: (Bt, f) => apply(Bt, units(Bt, f), () => { if (live(Bt, f)) cmdDissolve(Bt.G, f); }),
    cmdr: (Bt, f, ldr, cb) => apply(Bt, units(Bt, f), () => { if (live(Bt, f)) { const sw = setCmdr(Bt, f, ldr); if (cb) cb(sw); } }),
  };
  return { ROLE, histOf, frame, slots, stand, standAll, holder, mask, canPut, gens, cmOf, setCmdr, org, tick, units };
})();
