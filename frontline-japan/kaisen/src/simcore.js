/* ===== simcore.js : 전쟁·회전 시뮬레이션 (화면 없음) ===== */
/* ============================================================
   엔진(SIM)·전역 AI(AI)·회전(FL)을 그대로 불러 AI 대 AI 로 돌리고,
   결과를 자료와 기록문(전기)으로 돌려준다. 웹 워커와 node 에서 함께 쓴다.
   같은 조건과 같은 씨앗이면 언제나 같은 결과가 나온다.
   ============================================================ */
const SIMU = (() => {
  const MAPS = {}; const mapOf = id => MAPS[id] || (MAPS[id] = SIM.prepMap(MAPDATA[id])), mapSc = sc => { const k = SIM.mapKey(sc); return MAPS[k] || (MAPS[k] = SIM.mapFor(MAPDATA[sc.map], sc)); };
  const { clamp, hyp, menOf } = SIM;
  const jong = w => { const s = String(w).replace(/[)\]」』"'\s]+$/, ''), c = s.charCodeAt(s.length - 1); return c >= 0xAC00 && c <= 0xD7A3 ? (c - 0xAC00) % 28 : /[013678]$/.test(s) ? 1 : 0; };
  const jo = (w, a, b) => w + (jong(w) ? a : b);
  const euro = w => { const j = jong(w); return w + (j && j !== 8 ? '으로' : '로'); };
  const num = n => Math.round(n).toLocaleString('en-US');
  const r10 = n => num(Math.round(n / 10) * 10);
  const scOf = id => SCEN.find(s => s.id === id);

  /* ---------------- 화면에 넘길 세계 자료 ---------------- */
  function meta() {
    return SCEN.map(sc => ({
      id: sc.id, map: sc.map, era: sc.era, name: sc.name, op: sc.op, days: sc.days, yearTxt: sc.yearTxt || '', desc: sc.desc, note: sc.dateNote || '', events: (sc.events || []).length,
      sides: { 1: { nm: sc.sides[1].nm, c: sc.sides[1].c }, 2: { nm: sc.sides[2].nm, c: sc.sides[2].c } }, goal: sc.goal,
      armies: sc.armies.map((a, i) => ({ i, side: a.side, nm: a.nm, ldr: a.ldr || a.nm, men: a.men, mix: typeof a.mix === 'string' ? a.mix : '', q: a.q || 1, gar: !!a.gar, st: GEN.of(a.ldr || a.nm, a.sk || 3) })),
      houses: (sc.houses || []).map(h => ({ id: h.id, nm: h.nm, seki: h.seki, note: h.note, men: h.armies.reduce((t, a) => t + a.men, 0), armies: h.armies.map(a => ({ nm: a.nm, ldr: a.ldr, men: a.men, mix: a.mix, q: a.q || 1, st: GEN.of(a.ldr, a.sk || 3) })) })),
      places: sc.places.map(p => ({ key: p[0], nm: (p[6] && p[6].nm) || p[0], kind: p[1], side: p[2] })).concat(RFIELDS.filter(f => sc.map === 'kyushu' ? f.c[0] < 132.2 : f.c[0] > 132.2 && f.w.includes(sc.era === 'rt' ? 'r' : sc.era === 'sen' ? 's' : 'j') || f.w === 'jr' && f.c[0] > 132.2).map(f => ({ key: 'f:' + f.id, nm: f.nm, kind: 'real', side: 0 }))),
      cities: mapOf(sc.map).cities.filter(c => c.size >= 2).map(c => c.nm),
    }));
  }
  const kindsOf = era => Object.fromEntries(Object.entries(SIM.ERA[era]).map(([k, v]) => [k, v.nm]));
  function mixes() { const o = {}; for (const e in SIM.ERA) o[e] = { kinds: kindsOf(e), mix: {} }; for (const k in SIM.MIX) for (const e in SIM.ERA) if (Object.keys(SIM.MIX[k]).every(u => SIM.ERA[e][u])) o[e].mix[k] = SIM.MIX[k]; return o; }
  function geo(id) { const M = mapOf(id); const L = a => Array.from(a, v => Math.round(v * 10) / 10); return { id, W: M.W, H: M.H, land: M.land_.map(L), lakes: M.lakes_.map(L), roads: M.roads_.filter(r => r.c <= 2).map(r => L(r.p)), rivers: M.rivers_.map(r => L(r.p)) }; }

  /* ---------------- 회전 하나를 지켜보며 기록한다 ---------------- */
  const PL = () => FL.PLAN.K;
  function watch(Bt, lim, keep) {
    const G = Bt.G, S = { t0: G.t, story: [], curve: [], frames: [], plans: { 1: null, 2: null }, first: null, night: false };
    const nm = Bt.sideNm, f = Bt.ps === 1 ? 0 : 1, W = Bt.M.W, H = Bt.M.H; let evI = 0; const brk = { 1: 0, 2: 0 }, seen = {};
    const add = (t, s, side, k) => S.story.push({ t, s, side: side || 0, k: k || '' });
    const planTxt = s => { const p = Bt.plan && Bt.plan[s]; return p ? PL()[p.k] : null; };
    const un = u => `${u.cm && u.cm.ldr && u.cm.ldr !== u.ldr ? u.cm.ldr : u.ldr}의 ${{ i: '보병대', s: '사격대', c: '기마대', g: '포대' }[u.type]}`;
    FL.autoAll(Bt, true); G.aiSides = Bt.ps === 1 ? [1, 2] : [2, 1]; G.first = Bt.ps; // 먼저 판단하는 편을 씨앗마다 번갈아 (어느 편에도 유리하지 않게)
    S.units = {}; // 도중에 전장을 떠나 목록에서 빠지는 대도 있으니 장면마다 적어 둔다
    const frame = () => { for (const u of G.units) if (!S.units[u.id]) S.units[u.id] = { side: u.side, ty: u.type, men: Math.round(u.men0), ldr: u.cm ? u.cm.ldr : u.ldr, gen: u.gen ? 1 : 0 }; S.frames.push([G.t, G.units.filter(u => !u.dead).map(u => [u.id, Math.round((f ? W - u.x : u.x) * 10) / 10, Math.round((f ? H - u.y : u.y) * 10) / 10, Math.round(u.hp), Math.round(100 * u.org / FL.UT[u.type].org), u.st === 'ok' ? 0 : 1])]); };
    const point = () => { S.curve.push([G.t, ...[1, 2].map(s => Math.round(1000 * FL.menNow(Bt, s) / Math.max(1, Bt.men0[s])) / 10), ...[1, 2].map(s => Math.round(1000 * FL.strength(Bt, s) / Math.max(1, Bt.str0[s])) / 10)]); };
    point(); if (keep) frame();
    while (!Bt.over && G.t < lim) {
      FL.tick(Bt);
      if (!S.night && Bt.hour0 * 60 + G.t >= 18 * 60) { S.night = true; if (!Bt.over) add(G.t, '해가 졌다. 싸움은 그치지 않았다.', 0, 'night'); }
      if (S.first == null) { const u = G.units.find(u => !u.dead && u.blockBy); if (u) { S.first = G.t; const e = G.U.get(u.blockBy); add(G.t, `${un(u)}가 먼저 맞붙었다.` + (e ? ` 상대는 ${un(e)}였다.` : ''), u.side, 'first'); } }
      for (const s of [1, 2]) { const p = Bt.plan && Bt.plan[s]; if (p && S.plans[s] !== p.k) { if (S.plans[s]) add(G.t, p.k === 'pursue' ? `${jo(nm[s], '이', '가')} 총공격으로 넘어갔다.` : `${jo(nm[s], '이', '가')} 작전을 ${euro(PL()[p.k].nm)} 바꾸었다.`, s, 'plan'); S.plans[s] = p.k; } }
      for (; evI < Bt.events.length; evI++) {
        const e = Bt.events[evI], u = e.id != null ? G.U.get(e.id) : null;
        if (e.kind === 'gen' && u) add(e.t, `${u.ldr}의 본진이 무너졌다.`, u.side, 'gen');
        else if (e.kind === 'join') add(e.t, `${e.msg.replace(/!$/, '').replace(/들어옵니다/, '들어왔다')}.`, e.side, 'join');
        else if (e.kind === 'rally' && u) add(e.t, `${jo(u.ldr, '이', '가')} 몸소 깃발을 들어 병사를 붙들었다.`, u.side, 'rally');
        else if (e.kind === 'discord' && u) add(e.t, /붙잡/.test(e.msg) ? `${u.cm.ldr}에게 보낸 밀사가 붙잡혔다.` : /떠납/.test(e.msg) ? `${jo(u.cm.ldr, '이', '가')} 칼을 거두고 전장을 떠났다.` : `이간이 먹혔다. ${u.cm.ldr}의 부대가 한동안 움직이지 않았다.`, 3 - u.side, 'discord');
        else if (e.kind === 'amb' && u && !seen['a' + u.id]) { seen['a' + u.id] = 1; add(e.t, `숨어 있던 ${un(u)}가 모습을 드러냈다.`, u.side, 'amb'); }
        else if (e.kind === 'charge' && u) { const s = 3 - u.side; if (!seen['c' + s]) { seen['c' + s] = 1; add(e.t, `${nm[s]}의 기마대가 돌격했다. ${jo(un(u), '이', '가')} 흔들렸다.`, s, 'charge'); } }
        else if (e.kind === 'flank' && u && /배후/.test(e.msg)) { const s = 3 - u.side; if (!seen['f' + s]) { seen['f' + s] = 1; add(e.t, `${jo(nm[s], '이', '가')} 적의 뒤를 쳤다.`, s, 'flank'); } }
        else if (e.kind === 'surr' && u) add(e.t, `${jo(un(u), '이', '가')} 포위 속에서 칼을 내려놓았다.`, u.side, 'surr');
      }
      if (G.t % 10 === 0) {
        point();
        for (const s of [1, 2]) { const us = G.units.filter(u => u.side === s), bad = us.filter(u => u.dead || u.st === 'retreat').length / Math.max(1, us.length), lv = bad >= 0.6 ? 2 : bad >= 0.3 ? 1 : 0; if (lv > brk[s]) { brk[s] = lv; add(G.t, lv === 2 ? `${nm[s]}의 전열은 이미 전열이 아니었다.` : `${nm[s]}의 전열에 틈이 벌어졌다.`, s, 'break'); } }
      }
      if (keep && G.t % 3 === 0) frame();
    }
    if (!Bt.over) Bt.over = { w: 0, why: '' };
    if (S.curve[S.curve.length - 1][0] !== G.t) point(); if (keep) frame();
    const o = Bt.over, L = o.w ? 3 - o.w : 0;
    S.end = !o.w ? 'draw' : o.surr ? 'surrender' : o.wd ? 'withdraw' : 'rout';
    add(G.t, !o.w ? '어느 쪽도 끝을 내지 못했다. 양군이 물러났다.' : o.surr ? `${jo(nm[L], '은', '는')} 물러날 길이 없었다. 항복했다.` : o.wd ? `${jo(nm[L], '이', '가')} 군을 물렸다.` : `${jo(nm[L], '이', '가')} 무너져 달아났다.`, o.w, 'end');
    S.min = G.t; S.w = o.w;
    if (keep) {
      const g = Bt.M, N = g.N, gr = new Array(N), hg = new Array(N); let mn = 1e9, mx = -1e9; for (let i = 0; i < N; i++) { const h = G.hgt[i]; mn = Math.min(mn, h); mx = Math.max(mx, h); }
      for (let i = 0; i < N; i++) { const j = f ? N - 1 - i : i; gr[i] = g.grid[j]; hg[i] = Math.round(99 * (G.hgt[j] - mn) / Math.max(1, mx - mn)); }
      S.field = { W, H, gw: g.gw, gh: g.gh, cs: g.cs, grid: gr, hgt: hg, relief: Math.round(mx - mn), objs: Bt.objs.map(o => ({ nm: o.nm, x: f ? W - o.x : o.x, y: f ? H - o.y : o.y })) };
    }
    return S;
  }

  /* ---------------- 전쟁 ---------------- */
  // job: { id, seed, picks, k:{1,2} 병력 배율, q:{1,2} 질 배율, ov:{군세 번호: {men, off}}, days, detail, keep }
  function setup(job) {
    let sc = SIM.withHouses(scOf(job.id), job.picks || null);
    const k = job.k || {}, q = job.q || {}, ov = job.ov || {}, n0 = scOf(job.id).armies.length;
    const armies = sc.armies.map((a, i) => { const o = i < n0 ? ov[i] : null; if (o && o.off) return null; const m = (o && o.men != null ? o.men : a.men) * (k[a.side] || 1); return m < 100 ? null : Object.assign({}, a, { men: Math.round(m), q: (a.q || 1) * (q[a.side] || 1) }); }).filter(Boolean);
    return Object.assign({}, sc, { armies, days: job.days || sc.days });
  }
  function war(job, tick) {
    const sc = setup(job), G = SIM.newGame(sc, { [SIM.mapKey(sc)]: mapSc(sc) }, { seed: job.seed || 1, player: 0, diff: 2 });
    G.aiAdapt = { 1: true, 2: true };
    const R = { seed: job.seed, days: 0, falls: [], loss: [], fl: {}, frames: [], wx: [], sieges: [] }, own = new Map(G.places.map(p => [p.id, p.side])), sg = new Map(), dead = new Set();
    const snap = () => R.frames.push([Math.round(G.t / 24 * 100) / 100, G.armies.filter(a => !a.dead).map(a => [a.id, Math.round(a.x), Math.round(a.y), Math.round(menOf(a)), a.st === 'battle' ? 1 : a.st === 'siege' ? 2 : a.st === 'rout' ? 3 : a.inPl >= 0 ? 4 : 0, a.side])]);
    const men0 = [1, 2].map(s => SIM.sideMen(G, s)); if (job.keep) snap();
    const flDone = new Set(), minMen = job.detail || 0; let guard = 0;
    while (!G.over && guard++ < sc.days * 24 + 48) {
      SIM.step(G); AI.tick(G, 1); AI.tick(G, 2);
      if (minMen) for (const B of G.battles.slice()) {
        if (B.over || flDone.has(B.id) || B.assault >= 0) continue; const A = SIM.inBattle(G, B, 1), C = SIM.inBattle(G, B, 2), m1 = A.reduce((t, a) => t + menOf(a), 0), m2 = C.reduce((t, a) => t + menOf(a), 0);
        if (m1 + m2 < minMen || Math.min(m1, m2) < 800) continue; flDone.add(B.id);
        const Bt = FL.build(G, B, { player: 1 + (B.id + G.seed) % 2, both: true }), W = watch(Bt, 20 * 60, false); FL.apply(Bt);
        R.fl[B.id] = { min: W.min, w: W.w, end: W.end, story: W.story, plans: W.plans, first: W.first, site: Bt.site.nm };
      }
      for (const e of G.log) if (e.kind === 'loss') { const a = G.armies.find(a => a.dead && !dead.has(a.id) && e.msg.startsWith(`${a.nm} (${a.ldr}) `)); if (a) { dead.add(a.id); R.loss.push({ t: G.t, nm: a.nm, ldr: a.ldr, side: a.side, men0: Math.round(a.men0), why: e.msg.slice(`${a.nm} (${a.ldr}) `.length) }); } }
        else if (e.kind === 'place') { const p = G.places.find(p => own.get(p.id) !== p.side && e.msg.startsWith(p.nm)); if (p) { const m = /손에 \((.*)\)\s*$/.exec(e.msg); R.falls.push({ t: G.t, key: p.key, nm: p.nm, kind: p.kind, vp: p.vp, from: own.get(p.id), to: p.side, why: m ? m[1] : '' }); own.set(p.id, p.side); } }
        else if (e.kind === 'event') R.wx.push({ t: e.t, msg: e.msg });
      G.log.length = 0; G.toasts.length = 0;
      for (const p of G.places) { if (own.get(p.id) !== p.side) { R.falls.push({ t: G.t, key: p.key, nm: p.nm, kind: p.kind, vp: p.vp, from: own.get(p.id), to: p.side, why: '' }); own.set(p.id, p.side); } const on = !!p.sg; if (on && !sg.get(p.id) && p.kind === 'castle') R.sieges.push({ t: G.t, nm: p.nm, side: p.side, vp: p.vp }); sg.set(p.id, on); }
      if (job.keep && G.t % 12 === 0) snap();
      if (tick && G.t % 240 === 0) tick(G.t / 24 / sc.days);
    }
    if (job.keep) snap();
    R.raids = G.raids || [];
    const w = G.over ? G.over.side || 0 : 0;
    R.days = Math.round(G.t / 24 * 10) / 10; R.w = w; R.kind = G.over ? G.over.kind || '' : ''; R.why = G.over ? G.over.why : ''; R.aim = G.over ? G.over.aim || '' : '';
    R.men0 = men0.map(Math.round); R.end = [1, 2].map(s => Math.round(SIM.sideMen(G, s))); R.lost = [1, 2].map(s => Math.round(G.sides[s].lost)); R.will = [1, 2].map(s => Math.round(G.sides[s].will)); R.lossD = [1, 2].map(s => rd(G.sides[s].lossD));
    R.battles = G.done.map(B => ({ id: B.id, nm: B.nm, t0: B.t0, t1: B.t1, w: B.winner, as: B.assault >= 0, men: [1, 2].map(s => Math.round(B.s[s].men0)), lost: [1, 2].map(s => Math.round(Math.min(B.s[s].lost, B.s[s].men0))), ld: [1, 2].map(s => rd(B.s[s].lossD)), L: [1, 2].map(s => [...B.s[s].ids].map(i => { const a = G.A.get(i); return { ldr: a.ldr, nm: a.nm }; })), fl: R.fl[B.id] || null }));
    R.hold = Object.fromEntries(G.places.map(p => [p.key, p.side]));
    R.alive = G.armies.filter(a => !a.gar).map(a => [a.ldr, a.side, a.dead ? 0 : 1, Math.round(menOf(a)), Math.round(a.men0)]);
    if (job.keep) {
      R.names = Object.fromEntries(G.armies.map(a => [a.id, a.nm])); R.places = G.places.map(p => ({ key: p.key, nm: p.nm, x: p.x, y: p.y, kind: p.kind, vp: p.vp, side0: p.side0 }));
      R.chron = chronicle(sc, G, R); R.dates = Array.from({ length: Math.ceil(R.days) + 1 }, (_, d) => SIM.dayTxt(sc, d * 24));
    }
    delete R.fl; if (!job.keep) { delete R.frames; delete R.wx; }
    return R;
  }
  const rd = d => d ? { kia: Math.round(d.kia), wia: Math.round(d.wia), fled: Math.round(d.fled + d.strag), pow: Math.round(d.pow) } : { kia: 0, wia: 0, fled: 0, pow: 0 };

  /* ---------------- 전기: 사실을 짧은 평서문으로 ---------------- */
  const lossTxt = d => [['전사', d.kia], ['부상', d.wia], ['도주', d.fled], ['포로', d.pow]].filter(x => x[1] >= 10).map(x => `${x[0]} ${r10(x[1])}`).join(', ');
  function battleTxt(sc, B) {
    const nm = s => sc.sides[s].nm, who = s => B.L[s - 1].map(a => a.ldr), wh = s => { const L = [...new Set(who(s))]; return L.length > 3 ? `${L.slice(0, 3).join(', ')} 등` : L.join(', '); };
    const out = [], big = B.men[0] + B.men[1] >= 10000;
    const place = B.nm.replace(/ (전투|강습)$/, '');
    if (B.men[0] < 300 || B.men[1] < 300) return null;
    if (B.as) out.push(`${place}에서 성벽을 두고 싸웠다. ${nm(1)} ${r10(B.men[0])}, ${nm(2)} ${r10(B.men[1])}.`);
    else out.push(`${place}에서 회전이 벌어졌다. ${jo(nm(1), '은', '는')} ${wh(1)}의 ${r10(B.men[0])}, ${jo(nm(2), '은', '는')} ${wh(2)}의 ${r10(B.men[1])}이었다.`);
    if (B.fl) { const K = PL(), f = B.fl; for (const e of f.story.filter(e => ['gen', 'join', 'flank', 'break', 'surr', 'discord'].includes(e.k)).slice(0, big ? 5 : 3)) out.push(e.s); out.push(`싸움은 ${f.min >= 90 ? `${Math.floor(f.min / 60)}시간${f.min % 60 >= 30 ? ' 반' : ''}` : `${f.min}분`} 만에 끝났다.`); }
    out.push(B.w ? `${jo(nm(B.w), '이', '가')} 이겼다.` : '승부는 나지 않았다.');
    for (const s of B.w ? [3 - B.w, B.w] : [1, 2]) { const l = lossTxt(B.ld[s - 1]); if (l) out.push(`${nm(s)}의 손실은 ${r10(B.lost[s - 1])}이다 (${l}).`); }
    return out.join(' ');
  }
  function chronicle(sc, G, R) {
    const E = []; const nm = s => s ? sc.sides[s].nm : '주인 없는 땅', add = (t, w, s, side, k) => E.push({ t, w, s, side: side || 0, k });
    for (const B of R.battles) { const s = battleTxt(sc, B); if (s) add(B.t0, B.men[0] + B.men[1] >= 8000 ? 3 : Math.max(...B.lost) > 1000 ? 2 : 1, s, B.w, 'battle'); }
    const G1 = {}; for (const f of R.falls) { const k = Math.floor((f.t + sc.start[3]) / 24) + ':' + f.to; (G1[k] = G1[k] || []).push(f); }
    for (const k in G1) { const L = G1[k], big = L.filter(f => f.vp >= 4 || f.kind === 'castle'), sm = L.filter(f => !big.includes(f));
      for (const f of big) add(f.t, f.vp >= 5 ? 3 : 2, /귀순|성문을 열|응해/.test(f.why) ? `${f.nm} 성주가 성문을 열었다. 성은 ${nm(f.to)}의 것이 되었다.` : /강습/.test(f.why) ? `${jo(f.nm, '이', '가')} 강습으로 떨어졌다. ${jo(nm(f.to), '이', '가')} 성에 들었다.` : /빈 성/.test(f.why) ? `${jo(nm(f.to), '이', '가')} 비어 있던 ${f.nm}에 들었다.` : `${jo(f.nm, '이', '가')} ${nm(f.to)}의 손에 들어갔다.`, f.to, 'fall');
      if (sm.length) add(sm[0].t, 1, `${jo(nm(sm[0].to), '이', '가')} ${jo([...new Set(sm.map(f => f.nm))].join(', '), '을', '를')} 차지했다.`, sm[0].to, 'fall'); }
    const sgS = new Set(); for (const s of R.sieges) if (!sgS.has(s.nm)) { sgS.add(s.nm); add(s.t, s.vp >= 5 ? 2 : 1, `${jo(s.nm, '이', '가')} 에워싸였다.`, 3 - s.side, 'siege'); }
    for (const r of R.raids || []) add(r.t, r.ok === 2 ? 2 : 1, `밤에 ${r.ldr}의 군사 ${r10(r.n)}명이 ${jo(r.nm, '을', '를')} 나서 ${r.foe}의 진을 쳤다. ` + (r.ok === 2 ? `포위군 ${r10(r.hit)}명이 쓰러지고 짐바리가 흩어졌다.` : r.ok ? '포위군이 깨어 있어 곧 물러났다.' : `포위군에게 막혀 ${r10(r.own)}명을 잃었다.`), r.side, 'siege');
    for (const d of R.loss) add(d.t, d.men0 >= 4000 ? 3 : 1, `${d.ldr}의 ${jo(d.nm, '이', '가')} 사라졌다. 처음 병력은 ${r10(d.men0)}이었다.`, d.side, 'loss');
    for (const x of R.wx) if (/큰비|눈이/.test(x.msg)) add(x.t, 0, /눈/.test(x.msg) ? '눈이 내렸다. 높은 고개가 막혔다.' : '큰비가 이어졌다. 강물이 불어 나루가 막혔다.', 0, 'wx');
    E.sort((a, b) => a.t - b.t);
    { const dy = e => Math.floor((e.t + sc.start[3]) / 24), on = new Set(E.filter(e => e.k !== 'wx').map(dy)); for (let i = E.length - 1; i >= 0; i--) if (E[i].k === 'wx' && !on.has(dy(E[i]))) E.splice(i, 1); } // 날씨는 싸움이 있던 날만 적는다
    const days = []; for (const e of E) { const d = Math.floor((e.t + sc.start[3]) / 24); let D = days[days.length - 1]; if (!D || D.d !== d) days.push(D = { d, date: SIM.dayTxt(sc, e.t), L: [] }); D.L.push({ w: e.w, s: e.s, side: e.side, k: e.k }); }
    const w = R.w, sum = [`${SIM.eraOf(sc, 0) || sc.yearTxt || sc.name} ${SIM.dayTxt(sc, 0)}에 시작된 싸움은 ${Math.round(R.days)}일 이어졌다.`,
      w ? `${jo(nm(w), '이', '가')} 이겼다.` : '이긴 쪽은 없었다.', R.kind === 'will' ? `${jo(nm(3 - w), '은', '는')} 더 싸울 뜻을 잃었다.` : R.kind === 'time' ? '기한이 다하도록 끝은 나지 않았고, 형세가 승부를 갈랐다.' : '',
      ...[1, 2].map(s => `${jo(nm(s), '은', '는')} ${r10(R.men0[s - 1])}으로 나서 ${r10(R.lost[s - 1])}을 잃었다${R.lossD[s - 1].kia ? ` (${lossTxt(R.lossD[s - 1])})` : ''}.`)].filter(Boolean).join(' ');
    return { sum, days };
  }

  /* ---------------- 회전 하나 ---------------- */
  // job: { id(세계), seed, place, site, hour, wx, month, side:{1:{ldr,st:{t,w,i,per,tr}|null,men,mix,q,mor,ent,trap,aid:{ldr,men,at,dir}}, 2:…}, att, keep }
  let cusN = 0;
  function battle(job) {
    const base = scOf(job.id), M = mapSc(base), sd = job.side;
    const rf = String(job.place).slice(0, 2) === 'f:' ? RFIELDS.find(f => f.id === job.place.slice(2)) : null; if (rf) job = Object.assign({}, job, { place: rf.nm, site: '' }); // 실측 전장을 바로 고름
    const c = M.CITY[job.place] || M.cities[0], bp = (base.places || []).find(p => p[0] === job.place), at = rf ? rf.c : bp && bp[6] && bp[6].at, [x0, y0] = at ? M.P(at[0], at[1]) : [c.x, c.y];
    const v = M.nearV(x0, y0, 40), x = v >= 0 && !rf ? M.vx[v] : x0, y = v >= 0 && !rf ? M.vy[v] : y0;
    const sc = { id: 'sim', map: base.map, era: base.era, cal: base.cal, lunar: base.lunar, nengo: base.nengo, name: '', year: base.year, start: [base.start[0], base.start[1], base.start[2], job.hour == null ? 8 : job.hour], days: 9, cmb: 1, sgK: 1, sides: base.sides, places: [], armies: [], ai: {} };
    const G = SIM.newGame(sc, { [base.map]: M }, { seed: (job.seed || 1) * 7919 + 13, player: 0, diff: 2 });
    G.wxFix = G.wx = SIM.wxPreset(job.wx || 'clear');
    const mk = (s, d, ax, ay) => {
      let sk = d.sk || 3; if (d.st) { sk = 3 + (++cusN % 900000) * 1e-6; const nm0 = d.ldr, old = GEN.DB[nm0]; GEN.DB[nm0] = [d.st.t, d.st.w, d.st.i, d.st.p || 50, d.st.per, d.st.loy == null ? 90 : d.st.loy, d.st.tr || '']; GEN.of(nm0, sk); if (old) GEN.DB[nm0] = old; else delete GEN.DB[nm0]; }
      const a = SIM.addArmy(G, { side: s, nm: d.nm || d.ldr + ' 군', ldr: d.ldr, sk, men: d.men, mix: d.mix, q: d.q || 1, mor: d.mor || 80, ent: d.ent || 0, at: M.LL(ax, ay), hq: !!d.hq }); a.x = ax; a.y = ay; if (d.st) a.gens[0].sk = sk; return a;
    };
    const an = job.dir == null ? Math.PI : job.dir, dx = Math.cos(an), dy = Math.sin(an);
    const A = mk(1, Object.assign({ hq: true }, sd[1]), x + dx * 0.9, y + dy * 0.9), C = mk(2, Object.assign({ hq: true }, sd[2]), x - dx * 0.9, y - dy * 0.9);
    const att = job.att || 0, B = SIM.startBattle(G, { x, y, v: A.v }, att, [A, C], job.place + ' 전투');
    const late = []; for (const s of [1, 2]) { const h = sd[s].aid; if (!h || !(h.men >= 250)) continue; const sg = s === 1 ? 1 : -1, ang = Math.atan2(dy * sg, dx * sg) + ({ back: 0, left: 1.45, right: -1.45, rear: Math.PI }[h.dir] || 0); const a = mk(s, { ldr: h.ldr, nm: '원군', sk: h.sk || 3, men: h.men, mix: h.mix || sd[s].mix, q: h.q || sd[s].q }, x + Math.cos(ang) * 8, y + Math.sin(ang) * 8); late.push({ a, t: Math.max(1, h.at || 60) }); }
    const ps = 1 + (job.seed || 1) % 2, Bt = FL.build(G, B, { player: ps, both: true, site: job.site || (bp && ((bp[6] && bp[6].site) || (bp[1] === 'pass' ? 'pass' : ''))) || undefined, real: !job.site });
    Bt.sched = late.map(l => ({ id: l.a.id, t: l.t, side: l.a.side, nm: l.a.ldr }));
    for (const s of [1, 2]) { Bt.trap[s] = !!sd[s].trap; }
    const pl0 = [1, 2].map(s => Bt.plan && Bt.plan[s] ? Bt.plan[s].k : 'hold');
    const S = watch(Bt, 20 * 60, !!job.keep); const w = S.w, men = [1, 2].map(s => sd[s].men + (B.s[s].ids.size > 1 ? sd[s].aid.men : 0)); FL.apply(Bt);
    const R = { seed: job.seed, w, min: S.min, end: S.end, plan: pl0, plan1: [S.plans[1], S.plans[2]], men, lost: [1, 2].map(s => Math.round(Math.min(men[s - 1], B.s[s].lost))), ld: [1, 2].map(s => rd(B.s[s].lossD)), curve: S.curve, first: S.first, gen: [1, 2].map(s => S.story.some(e => e.k === 'gen' && e.side === s) ? 1 : 0), site: Bt.site.nm, siteD: Bt.site.d };
    if (job.keep) {
      const K = PL(), nm = s => base.sides[s].nm, head = [];
      head.push(`${job.place}. ${jo(Bt.site.nm, '이', '가')} 전장이었다. ${{ clear: '날은 맑았다', rain: '비가 내렸다', storm: '큰비가 쏟아졌다', snow: '눈이 내렸다', fog: '새벽 안개가 짙었다', wind: '바람이 거셌다' }[G.wx.pre] || G.wx.nm}.`);
      for (const s of [1, 2]) head.push(`${jo(nm(s), '은', '는')} ${sd[s].ldr}의 ${num(sd[s].men)}이었다. ${jo(K[pl0[s - 1]].nm, '을', '를')} 골랐다.` + (sd[s].ent >= 0.3 ? ` ${jo(SIM.ENT[SIM.entStage(sd[s].ent)].nm, '을', '를')} 두르고 기다렸다.` : ''));
      R.story = { head, L: S.story, tail: [1, 2].map(s => `${nm(s)}의 손실은 ${r10(R.lost[s - 1])}이다 (${lossTxt(R.ld[s - 1]) || '거의 없음'}).`), hour0: Bt.hour0 };
      R.field = S.field; R.units = S.units; R.frames = S.frames;
    }
    return R;
  }
  return { meta, mixes, geo, war, battle, SITE: () => FL.SITE, PLANS: () => PL(), TR: () => GEN.TR, PER: () => GEN.PER, HAB: () => GEN.HAB, ENT: () => SIM.ENT };
})();
