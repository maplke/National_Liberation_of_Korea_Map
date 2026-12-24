/* ===== house.js ===== */
/* 봉신의 결당과 반란, 모략, 결재 문서(결정을 기다리는 일) */
(R => {
  'use strict';
  const { clamp, rnd, pick, mood } = R, A = R.act, nmF = R.nmF, W = () => R.W;
  /* ---- 결재 문서: PK[k] = { view, go } ---- */
  R.PK = {};
  R.ask = (S, k, days, o) => { const p = { id: S.nd++, k, t0: S.t, t1: S.t + days, ...o }; S.pend.push(p); return p; };
  R.pendOf = (S, p) => R.PK[p.k].view(S, p);
  R.decide = (S, id, i) => { const p = S.pend.find(z => z.id === id); if (!p) return null; S.pend = S.pend.filter(z => z !== p); return R.PK[p.k].go(S, p, i); };

  /* ---- 봉신의 요구와 반란 ---- */
  const strOf = (S, ps) => ps.reduce((s, p) => s + R.fiefsOf(S, p.id).reduce((q, f) => q + f.gar, 0), 0);
  function demandOf(S, ps) { // 가장 큰 불만을 고칠 요구를 고른다
    let bw = 0, k = 'tax'; for (const p of ps) for (const [t, v] of R.loyCalc(S, p).why) if (v < bw) { if (t.startsWith('세공')) { bw = v; k = 'tax'; } else if (t.includes('군역')) { bw = v; k = 'lev'; } else if (t.startsWith('세습')) { bw = v; k = 'her'; } }
    if (k === 'tax' && ps.every(p => p.c.tax <= 0.15)) k = ps.some(p => !p.c.her) ? 'her' : 'gift'; if (k === 'lev' && ps.every(p => p.c.lev === 0)) k = 'gift'; if (k === 'her' && ps.every(p => p.c.her)) k = 'tax'; return k;
  }
  const DN = { tax: '세공을 10%p 낮출 것', lev: '군역을 한 단계 덜어 줄 것', her: '영지의 세습을 약속할 것', gift: '밀린 공을 돈으로 갚을 것' };
  function grant(S, ps, k) { for (const p of ps) { if (k === 'tax') p.c.tax = Math.max(0.1, Math.round((p.c.tax - 0.1) * 100) / 100); if (k === 'lev') p.c.lev = Math.max(0, p.c.lev - 1); if (k === 'her') p.c.her = true; if (k === 'gift') S.H[p.h].gold -= 60; p.ct = S.t; mood(p, '요구를 들어줌', 16, 0.7); } }
  R.PK.demand = {
    view: (S, d) => { const ps = d.ps.map(i => S.P[i]).filter(p => p && !p.dead && p.h === d.h), L = ps.length ? R.loyCalc(S, ps[0]).why.filter(z => z[1] < 0).sort((a, b) => a[1] - b[1]).slice(0, 4) : []; const ho = R.power(S, d.h) || 1, st = strOf(S, ps);
      return { t: `봉신 ${ps.length}명이 연명한 요구`, d: `${ps.map(p => `${p.nm}(${R.fiefsOf(S, p.id).map(f => nmF(f.id)).join('·')})`).join(', ')}이(가) 요구합니다: ${DN[d.ask]}. 이들의 병력은 ${Math.round(st).toLocaleString()}명으로 가문의 ${Math.round(st / ho * 100)}%입니다.`, why: L, opts: [{ nm: '들어준다', eff: '충성 +16, 가문의 명망 -3' }, { nm: '달래 보낸다', eff: `돈 ${ps.length * 50}냥, 충성 +6. 반년 안에 다시 올 수 있음` }, { nm: '물리친다', eff: `충성 -12. 반란 위험 ${riskTxt(S, d.h, ps)}` }], def: 1 }; },
    go: (S, d, i) => { const ps = d.ps.map(z => S.P[z]).filter(p => p && !p.dead && p.h === d.h && R.fiefsOf(S, p.id).length), h = S.H[d.h]; if (!ps.length) return; h.dem = S.t; if (i === 0) { grant(S, ps, d.ask); h.pre = Math.max(0, h.pre - 3); } else if (i === 1) { h.gold -= ps.length * 50; for (const p of ps) { mood(p, '달램을 받음', 6, 1); p.loy += 3; } } else { for (const p of ps) { mood(p, '요구가 물리쳐짐', -12, 0.5); p.loy -= 6; } if (rnd(S) < risk(S, d.h, ps)) R.revolt(S, d.h, ps, '요구가 물리쳐짐'); } },
  };
  const risk = (S, h, ps) => { const r = strOf(S, ps) / Math.max(1, R.power(S, h)), l = ps.reduce((s, p) => s + p.loy, 0) / ps.length, amb = ps.reduce((s, p) => s + p.amb, 0) / ps.length; return clamp((40 - l) / 55 + r * 0.8 + (amb - 50) / 220 - (R.postP(S, h, 'ins') ? 0.1 : 0) - (S.H[h].laws.includes('str') ? 0.1 : 0), 0.02, 0.9); };
  const riskTxt = (S, h, ps) => ps.length ? Math.round(risk(S, h, ps) * 100) + '%' : '없음';
  const RC = ['#7d5a8a', '#4a7a6a', '#a0653a', '#5a6a9a', '#8a4a4a', '#6a7a3a', '#3a7a8a', '#94703a'];
  R.revolt = (S, hid, ps, why) => {
    ps = ps.filter(p => R.fiefsOf(S, p.id).some(f => f.h === hid)); if (!ps.length) return null; const old = S.H[hid], L = ps.slice().sort((a, b) => b.amb + strOf(S, [b]) / 100 - a.amb - strOf(S, [a]) / 100)[0], F = ps.flatMap(p => R.fiefsOf(S, p.id).filter(f => f.h === hid)), seat = R.fiefsOf(S, L.id).filter(f => f.h === hid).sort((a, b) => R.fval(b) - R.fval(a))[0].id, id = 'r' + S.nw + '_' + L.id;
    S.H[id] = { id, nm: `${nmF(seat)} ${L.kin ? old.nm : L.nm[0] + '씨'}`, kj: W().F[seat].kj[0] || '叛', c: RC[S.nw % RC.length], minor: true, reb: hid, tr: {}, seat, home: seat, gold: 200, food: F.length * 2500, pre: 40, inf: 5, wear: 0, over: null, laws: [], sat: { mu: 55, mun: 50, jong: 50 }, claims: [], head: L.id, heir: null, dead: false, lw: S.t, lawT: -999, d: `${old.nm}에서 갈라져 나온 가문` };
    for (const f of F) { f.h = id; f.occ = null; f.sg = null; if (f.gov != null) { S.P[f.gov].gov = null; f.gov = null; } if (f.hold === L.id) f.hold = null; }
    for (const p of ps) { p.h = id; delete p.post; if (p.off) R.offDeath(S, p, true); p.loy = 70; p.m = []; if (p.army) { const a = S.A.find(z => z.id === p.army); if (a) { a.h = id; a.vas = null; } } } L.kin = true; L.c = null; S.F[seat].gov = L.id; for (const a of S.A) if (a.vas && ps.some(p => p.id === a.vas)) a.h = id;
    const k = R.mkP(S, { sur: L.nm[0], h: id, kin: true, lv: 0, age: 20 }); S.H[id].heir = k.id; R.mkP(S, { sur: pick(S, W().D.sur), h: id, lv: 2 }); old.claims.push(...F.map(f => f.id)); old.pre = Math.max(0, old.pre - 8);
    for (const f of S.F) if (f.h === id && f.gar < 300) f.gar = 300;
    R.log(S, 'big', `${ps.map(p => p.nm).join('·')}, ${old.nm}에 맞서 일어남 (${F.map(f => nmF(f.id)).join('·')})`, { h: [hid, id], f: seat, big: R.mine(S, hid) || !old.minor, chain: [why].concat(R.loyCalc(S, L).why.filter(z => z[1] < 0).map(z => z[0]).slice(0, 2)) });
    R.startWar(S, id, hid, { k: 'indep' }, '독립'); return id;
  };
  R.houseMonthly = S => {
    for (const h of R.houses(S)) {
      if (h.crown || h.minor) continue; const vs = R.vassals(S, h.id).filter(p => !p.cap); if (!vs.length) continue; const mine = h.id === S.pl, ins = R.postV(S, h.id, 'ins');
      const low = vs.filter(p => p.loy < 38); if (mine && ins >= 50) for (const p of vs) if (p.loy < 44 && !(p.wt > S.t)) { p.wt = S.t + 240; const w = R.loyCalc(S, p).why.filter(z => z[1] < 0).sort((a, b) => a[1] - b[1]).slice(0, 3); R.log(S, 'house', `감찰: ${p.nm}의 마음이 흔들립니다`, { h: [h.id], big: true, chain: w.map(z => `${z[0]} ${z[1]}`) }); }
      if (low.length && S.t - (h.dem || -999) > 200 && rnd(S) < 0.3) { h.dem = S.t; const ask = demandOf(S, low); if (mine) R.ask(S, 'demand', 30, { h: h.id, ps: low.map(p => p.id), ask }); else { const r = strOf(S, low) / Math.max(1, R.power(S, h.id)); if (r > 0.18 || R.head(S, h.id).per === 'cautious' || rnd(S) < 0.4) grant(S, low, ask); else { for (const p of low) mood(p, '요구가 물리쳐짐', -10, 0.5); if (rnd(S) < risk(S, h.id, low) * 0.7) R.revolt(S, h.id, low, '요구가 물리쳐짐'); } } continue; }
      const des = vs.filter(p => p.loy < 16 && p.amb > 35); if (des.length && rnd(S) < 0.22) R.revolt(S, h.id, low.length ? low : des, '충성이 바닥남');
    }
    // 떠돌이가 된 가신
    for (const p of Object.values(S.P)) if (p.h && !p.dead && !p.cap && p.loy < 14 && !p.kin && !R.fiefsOf(S, p.id).length && p.id !== S.H[p.h].head && !p.army && rnd(S) < 0.2) { const h = p.h; if (p.off) R.offDeath(S, p, true); if (p.gov != null) { S.F[p.gov].gov = null; p.gov = null; } delete p.post; p.h = null; p.at = S.H[h].seat; p.m = []; if (R.mine(S, h)) R.log(S, 'house', `${p.nm}이(가) 가문을 떠남`, { h: [h], big: true }); }
  };

  /* ---- 모략 ---- */
  R.PLOT = {
    stir: { nm: '이간', d: '상대 봉신 한 사람의 충성을 18 깎는다', g: 90, t: 25, at: 'pid' }, lure: { nm: '회유', d: '충성 35 아래인 봉신을 영지째 데려온다. 상대에게 싸울 명분을 준다', g: 220, t: 35, at: 'pid' },
    rumor: { nm: '유언비어', d: '영지 한 곳의 민심을 14, 치안을 10 깎는다', g: 70, t: 20, at: 'fid' }, claim: { nm: '구실 만들기', d: '영지 한 곳에 옛 권리를 지어낸다. 영향력 20', g: 120, t: 60, at: 'fid' }, burn: { nm: '창고 방화', d: '성안 군량을 30일 줄이고 가문 군량의 6%를 태운다', g: 110, t: 25, at: 'fid' },
  };
  R.plotP = (S, h, k, to, tg, pid) => { const p = S.P[pid], L = [], add = (t, v) => { v = Math.round(v); if (v) L.push([t, v]); }; add('바탕', k === 'claim' ? 60 : k === 'lure' ? 22 : 42); add(`${p.nm}의 지략`, (p.st.i - 50) / 1.6); add('가풍', (S.H[h].tr.plot || 0) * 60); add('외교', (R.postV(S, h, 'dip') - 40) / 8); const e = R.postV(S, to, 'stg'), n = R.postV(S, to, 'ins'); add('상대 군사의 눈', -e / 9); add('상대 감찰', -n / 7); if (R.PLOT[k].at === 'pid') { const v = S.P[tg]; add('봉신의 충성', (45 - v.loy) * (k === 'lure' ? 1.1 : 0.4)); } else add('치안', (50 - S.F[tg].ord) / 3); return { v: clamp(L.reduce((s, z) => s + z[1], 0), 3, 92), why: L }; };
  R.plotWhy = (S, h, k, to, tg, pid) => { const H = S.H[h], p = S.P[pid]; if (!p) return '맡길 사람을 고르십시오'; const b = R.busy(S, p); if (b) return `${p.nm}: ${b}`; if (H.gold < R.PLOT[k].g) return `돈이 모자랍니다 (${R.PLOT[k].g}냥)`; if (k === 'claim' && H.inf < 20) return '영향력이 모자랍니다 (20)'; if (k === 'lure' && S.P[tg].loy >= 35) return '충성이 35 아래인 봉신만 넘어옵니다'; if (k === 'claim' && H.claims.includes(tg)) return '이미 권리를 내세우는 땅입니다'; if (R.friend(S, h, to) && k !== 'claim') return '한편인 가문입니다'; return ''; };
  A.plot = (S, h, k, to, tg, pid) => { const w = R.plotWhy(S, h, k, to, tg, pid); if (w) return w; const d = R.PLOT[k]; S.H[h].gold -= d.g; if (k === 'claim') S.H[h].inf -= 20; S.P[pid].task = S.t + d.t; S.env.push({ k: 'plot', p: k, a: h, b: to, tg, pid, t1: S.t + d.t }); return null; };
  R.plotEnd = (S, e) => {
    const p = S.P[e.pid], a = S.H[e.a], b = S.H[e.b], mine = R.mine(S, e.a), D = R.PLOT[e.p]; if (!p || p.dead || p.h !== e.a || b.dead || a.dead) return; const tn = D.at === 'pid' ? S.P[e.tg] : S.F[e.tg]; if (!tn || tn.dead || tn.h !== e.b) return; const nm = D.at === 'pid' ? tn.nm : nmF(e.tg), ok = rnd(S) * 100 < R.plotP(S, e.a, e.p, e.b, e.tg, e.pid).v; p.mer += ok ? 8 : 2;
    if (!ok) { const seen = rnd(S) < 0.6; if (seen) R.relAdd(S, e.a, e.b, '모략이 드러남', -16, 0.8); if (mine || (seen && R.mine(S, e.b))) R.log(S, 'plot', `${a.nm}의 ${D.nm} (${nm}) 실패${seen ? ', 꼬리가 밟힘' : ''}`, { h: [e.a, e.b], big: !mine }); if (seen && rnd(S) < 0.18) { p.cap = { by: e.b, t: S.t }; if (mine) R.log(S, 'plot', `${p.nm}이(가) 붙잡힘`, { h: [e.a], big: true }); } return; }
    if (e.p === 'stir') mood(tn, '떠도는 이간질', -18, 0.7); if (e.p === 'rumor') { tn.min = Math.max(0, tn.min - 14); tn.ord = Math.max(0, tn.ord - 10); } if (e.p === 'claim') a.claims.push(e.tg); if (e.p === 'burn') { b.food *= 0.94; tn.burn = 30; if (tn.sg) tn.sg.fd = Math.max(0, tn.sg.fd - 30); }
    if (e.p === 'lure') { const F = R.fiefsOf(S, tn.id).filter(f => f.h === e.b); for (const f of F) { f.h = e.a; f.un = true; } tn.h = e.a; delete tn.post; tn.m = []; tn.loy = 55; for (const x of S.A) if (x.vas === tn.id) x.h = e.a; b.claims.push(...F.map(f => f.id)); R.relAdd(S, e.a, e.b, '봉신을 빼앗음', -45, 0.4); a.pre = Math.max(0, a.pre - 5); R.fixHeld(S); R.log(S, 'big', `${tn.nm}, ${b.nm}을 떠나 ${a.nm}에 붙음 (${F.map(f => nmF(f.id)).join('·')})`, { h: [e.a, e.b], big: true }); return; }
    if (mine) R.log(S, 'plot', `${D.nm} 성공: ${nm}`, { h: [e.a, e.b], big: true }); else if (R.mine(S, e.b) && R.postP(S, e.b, 'ins')) R.log(S, 'plot', `감찰: 누군가 ${nm}에 손을 썼습니다 (${D.nm})`, { h: [e.b], big: true });
  };
  // 봉토와 가문이 어긋난 자리를 바로잡는다
  R.fixHeld = S => { for (const f of S.F) { if (f.hold != null) { const p = S.P[f.hold]; if (!p || p.dead || p.h !== f.h) f.hold = null; } if (f.gov != null) { const p = S.P[f.gov]; if (!p || p.dead || p.h !== f.h || p.gov !== f.id) { if (!(p && p.id === S.H[f.h].head && !p.dead)) f.gov = null; } } } for (const p of Object.values(S.P)) { if (p.gov != null && S.F[p.gov].gov !== p.id) p.gov = null; if (p.c && !R.fiefsOf(S, p.id).length) p.c = null; if (!p.c && p.h && R.fiefsOf(S, p.id).length) p.c = { tax: 0.3, lev: 1, her: false }; } };
  R.houseDaily = S => { const L = S.env.filter(e => e.k === 'plot' && e.t1 <= S.t); if (L.length) { S.env = S.env.filter(e => !L.includes(e)); L.forEach(e => R.plotEnd(S, e)); } for (const r of S.ret.filter(r => r.t1 <= S.t)) { const f = S.F[r.f]; if (R.ctrl(f) === r.h) f.gar += r.n; } S.ret = S.ret.filter(r => r.t1 > S.t); };
  // 가문이 끊어짐
  R.extinct = (S, hid, by) => { const h = S.H[hid]; if (h.dead) return; h.dead = true; h.over = null; for (const a of S.A.filter(a => a.h === hid)) R.dropArmy(S, a); S.T = S.T.filter(t => t.a !== hid && t.b !== hid); for (const o of R.houses(S)) if (o.over === hid) o.over = null; for (const p of R.people(S, hid)) { if (p.off) R.offDeath(S, p, true); p.cap = null; delete p.post; p.gov = null; p.c = null; p.m = []; const j = by && !p.kin && rnd(S) < 0.45; p.h = j ? by : null; p.loy = 48; if (!j) p.at = h.seat; if (p.id === h.head && rnd(S) < 0.5) { p.h = null; p.dead = true; } } for (const w of S.wars) { w.A = w.A.filter(x => x !== hid); w.D = w.D.filter(x => x !== hid); } R.log(S, 'big', `${h.nm} 가문이 끊어짐`, { h: [hid, by].filter(Boolean), big: true }); R.fixHeld(S); R.touch(); };
})(RM);
