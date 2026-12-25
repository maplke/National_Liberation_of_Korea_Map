/* ===== kin.js ===== */
/* 집안과 봉신: 가계(부모·배우자·자녀), 혼인, 상속과 후계 다툼, 봉신 사이의 앙금, 참소, 결당과 역모 */
(R => {
  'use strict';
  const { clamp, rnd, pick, gau, mood } = R, A = R.act, nmF = R.nmF, W = () => R.W;
  const surOf = R.surOf = (S, p) => p.sur || (p.kin && p.h && S.H[p.h] && p.nm.startsWith(S.H[p.h].nm) ? S.H[p.h].nm : p.nm[0]);
  const all = S => Object.values(S.P);
  const alive = (S, id) => id != null && S.P[id] && !S.P[id].dead ? S.P[id] : null;
  R.kidsOf = (S, p) => all(S).filter(q => q.fa === p.id || q.mo === p.id).sort((a, b) => b.age - a.age);
  // 한집안 모두 (아이와 배우자까지)
  R.clan = (S, hid) => all(S).filter(p => p.h === hid && !p.dead && (p.kin || p.wed));

  /* ---- 태어남과 혼인 ---- */
  function birth(S, fa, mo, age, fem) {
    const p = R.mkP(S, { sur: surOf(S, fa), h: fa.h, kin: fa.kin, lv: 0, age: Math.max(age, 1) }); p.age = age; p.fa = fa.id; p.mo = mo ? mo.id : null; p.f = fem ? 1 : 0; p.hid = age < 16 || !!fem; p.sur = surOf(S, fa); p.loy = Math.max(p.loy, 60);
    for (const k of ['t', 'w', 'i', 'p']) { const m = mo ? (fa.st[k] * 0.6 + mo.st[k] * 0.4) : fa.st[k]; p.st[k] = Math.round(clamp(p.st[k] * 0.5 + m * 0.5 + gau(S) * 6, 20, 97)); }
    if (age < 18) { p.pt = p.st; R.grow(p); } return p;
  }
  const wife = (S, p, age, o = {}) => { const q = R.mkP(S, { sur: o.sur || pick(S, W().D.sur), h: p.h, lv: 2, age }); q.f = p.f ? 0 : 1; q.hid = true; q.wed = p.id; q.sp = p.id; p.sp = q.id; return q; };
  R.wedIn = wife;
  // 새 판과 옛 저장본에 가계를 세운다
  R.kinInit = S => {
    if (S.kv) return; S.kv = 1;
    for (const h of R.houses(S)) {
      const hd = R.head(S, h.id), K = R.people(S, h.id).filter(p => p.kin && p !== hd), sur = surOf(S, hd); hd.sur = sur;
      const fa = R.mkP(S, { sur, h: h.id, kin: true, lv: 8, age: hd.age + 26 }); fa.dead = true; fa.dt = -720 - Math.round(rnd(S) * 3000); fa.age = hd.age + 22; hd.fa = fa.id; const mo = R.mkP(S, { sur: pick(S, W().D.sur), h: h.id, lv: 2, age: hd.age + 22 }); mo.f = 1; mo.hid = true; mo.wed = fa.id; mo.sp = fa.id; fa.sp = mo.id; mo.dead = rnd(S) < 0.6; if (mo.dead) mo.dt = fa.dt + 300; hd.mo = mo.id;
      const w = wife(S, hd, Math.max(18, hd.age - 2 - Math.round(rnd(S) * 5)));
      for (const p of K) { p.sur = sur; if (hd.age - p.age >= 16) { p.fa = hd.id; p.mo = w.id; } else { p.fa = fa.id; p.mo = mo.id; } }
      const n = h.minor ? 1 + Math.floor(rnd(S) * 2) : 2 + Math.floor(rnd(S) * 3), top = Math.min(15, hd.age - 19); for (let i = 0; i < n && top > 1; i++) birth(S, hd, w, 1 + Math.floor(rnd(S) * top), rnd(S) < 0.5);
      for (const p of K) if (p.age >= 24 && rnd(S) < 0.7) { const s = wife(S, p, p.age - 2); if (rnd(S) < 0.6) birth(S, p, s, 1 + Math.floor(rnd(S) * Math.min(14, p.age - 20)), rnd(S) < 0.5); }
      const s = R.succOrder(S, h.id)[0]; if (s && !(h.heir != null && alive(S, h.heir))) h.heir = s.id;
    }
  };
  // 자라는 동안에는 제 능력을 다 내지 못한다
  R.grow = p => { if (p.age >= 18) { p.st = p.pt; delete p.pt; return; } const k = 0.35 + 0.65 * p.age / 18; p.st = {}; for (const x in p.pt) p.st[x] = Math.round(p.pt[x] * k); };
  // 두 가문의 혼인: 짝이 맞는 사람을 찾아 맺는다
  R.wedTreaty = (S, a, b) => {
    const gr = h => all(S).filter(p => p.h === h && p.kin && !p.f && !p.dead && !p.cap && !alive(S, p.sp) && p.age >= 15 && p.age < 48).sort((x, y) => (y.id === S.H[h].heir) - (x.id === S.H[h].heir) || (y.id === S.H[h].head) - (x.id === S.H[h].head) || x.age - y.age)[0], br = h => all(S).filter(p => p.h === h && p.kin && p.f && !p.dead && p.sp == null && p.age >= 15 && p.age < 40 && p.id !== S.H[h].head).sort((x, y) => x.age - y.age)[0];
    let g = gr(a), w = br(b), wh = b; if (!g || !w) { const g2 = gr(b), w2 = br(a); if (g2 && (w2 || !g)) { g = g2; w = w2; wh = a; } } if (!g) return null; if (!w) { w = R.mkP(S, { sur: surOf(S, R.head(S, wh)), h: wh, lv: 3, age: Math.max(16, g.age - 2) }); w.f = 1; } const gh = g.h; if (S.H[wh].heir === w.id) S.H[wh].heir = null; w.h = gh; w.hid = true; w.kin = false; w.bh = wh; w.wed = g.id; w.sp = g.id; g.sp = w.id; delete w.post;
    R.log(S, 'house', `${S.H[gh].nm}의 ${g.nm}와(과) ${S.H[wh].nm}의 ${w.nm}, 혼인함`, { h: [a, b], big: R.mine(S, a, b) || !S.H[a].minor }); return [g, w];
  };
  /* ---- 상속의 차례 ---- */
  // 가주와의 가까움: 아들 1, 손자 2, 형제 3, 딸 4, 조카 5, 그 밖의 한집안 6
  R.kinRank = (S, q, p) => { if (!q || !p) return 9; if (q.fa === p.id || q.mo === p.id) return q.f ? 4 : 1; const f = q.fa != null && S.P[q.fa]; if (f && (f.fa === p.id || f.mo === p.id)) return q.f ? 5 : 2; if (q.fa != null && q.fa === p.fa) return q.f ? 5 : 3; if (f && f.fa != null && f.fa === p.fa) return 5; return 6; };
  R.kinNm = (S, q, p) => { const r = R.kinRank(S, q, p); if (q.wed === p.id || q.sp === p.id) return q.f ? '부인' : '남편'; if (p.fa === q.id) return '아버지'; if (p.mo === q.id) return '어머니'; return r === 1 ? '아들' : r === 4 ? '딸' : r === 2 ? '손자' : r === 3 ? (q.age > p.age ? '형' : '아우') : r === 5 ? (q.fa === p.fa ? '누이' : '조카') : q.wed != null ? '집안에 들어온 이' : '먼 집안'; };
  R.succOrder = (S, hid, dead) => { const h = S.H[hid], p = dead || R.head(S, hid); return all(S).filter(q => q.kin && q.h === hid && !q.dead && q !== p && !q.cap && q.wed == null).map(q => ({ q, k: R.kinRank(S, q, p) * 100 - Math.min(q.age, 60) + (q.age < 16 ? 45 : 0) + (q.id === h.heir ? -1000 : 0) })).sort((a, b) => a.k - b.k).map(z => z.q); };
  R.setHead = (S, hid, n) => { // 가주 자리에 앉힌다
    const h = S.H[hid]; h.head = n.id; n.h = hid; n.kin = true; n.hid = false; n.loy = 100; n.wt = 0; delete n.post; if (n.off) R.offDeath(S, n, true); if (n.gov != null) { S.F[n.gov].gov = null; n.gov = null; } for (const f of R.fiefsOf(S, n.id)) f.hold = null; n.c = null; const s = S.F[h.seat]; if (s.h === hid) { if (s.hold != null) s.hold = null; if (s.gov != null && s.gov !== n.id && S.P[s.gov]) S.P[s.gov].gov = null; s.gov = n.id; } const o = R.succOrder(S, hid); h.heir = null; const x = R.succOrder(S, hid)[0] || o[0]; h.heir = x ? x.id : null;
  };
  // 가주가 죽었을 때. 자리를 두고 다툴 사람이 있으면 집안이 갈라진다
  R.succeed = (S, h, p, how) => {
    const cn = R.succOrder(S, h.id, p); let n = cn[0], out = false; const F = R.fiefsOf(S, p.id); for (const f of F) f.hold = null;
    if (!n) { // 대가 끊김: 가신 가운데 으뜸이 잇고, 혼인한 집안이 권리를 내세운다
      n = R.people(S, h.id).filter(q => !q.cap && q !== p).sort((x, y) => R.score(y) - R.score(x))[0] || R.mkP(S, { sur: surOf(S, p), h: h.id, kin: true, lv: 2, age: 18 }); out = true;
      for (const o of R.houses(S)) if (o.id !== h.id && all(S).some(q => q.h === o.id && !q.dead && q.mo != null && S.P[q.mo] && S.P[q.mo].bh === h.id)) { if (!o.claims.includes(h.seat)) o.claims.push(h.seat); R.log(S, 'house', `${o.nm}, 외가의 핏줄을 내세워 ${nmF(h.seat)}의 권리를 주장함`, { h: [o.id, h.id], f: h.seat, big: true }); }
    }
    const kid = n.age < 16, weak = kid || R.score(n) < R.score(p) - 30; R.setHead(S, h.id, n);
    for (const q of R.people(S, h.id)) if (q !== n) mood(q, kid ? '어린 가주가 들어섬' : weak ? '새 가주를 미더워하지 않음' : '새 가주가 들어섬', weak ? -14 : -5, 0.8); h.pre = Math.max(0, h.pre - (out ? 14 : weak ? 10 : 4));
    R.log(S, 'house', `${h.nm} 가주 ${p.nm}, ${how} 세상을 떠남. ${out ? '대가 끊겨 ' : ''}${kid ? `${n.age}살 난 ` : ''}${n.nm}이(가) 뒤를 이음`, { h: [h.id], big: R.mine(S, h.id) || !h.minor });
    // 후계 다툼
    if (h.minor || h.crown) return; const lost = cn.slice(1).concat(out ? R.vassals(S, h.id) : []).filter(q => q !== n && q.age >= 17 && !q.f && !q.cap && !q.off).map(q => ({ q, v: q.amb * 0.55 + (R.score(q) - R.score(n)) * 0.22 + (R.kinRank(S, q, p) <= R.kinRank(S, n, p) ? 14 : 0) + (q.age > n.age ? 8 : 0) + (kid ? 22 : 0) })).sort((a, b) => b.v - a.v)[0];
    if (!lost || lost.v < 42) return; const q = lost.q, back = R.vassals(S, h.id).filter(v => v !== q && !v.cap && (v.loy < 40 || (v.fac === q.fac && v.loy < 58) || (R.feudOf(S, h.id, v.id, n.id) > 40))), F2 = back.concat(R.fiefsOf(S, q.id).length ? [q] : []), sh = R.strOf(S, F2) / Math.max(1, R.power(S, h.id));
    if (F2.length && sh > 0.16 && lost.v > 56) R.revolt(S, h.id, [q].concat(back), '후계 다툼', { k: 'civil', ld: q.id });
    else if (!h.cab) { h.cab = { ps: [q.id].concat(back.slice(0, 3).map(v => v.id)), ld: q.id, k: 'head', pr: 24, t0: S.t }; mood(q, '가주 자리를 놓침', -20, 0.3); }
  };
  /* ---- 가주 자리를 빼앗김 (후계 다툼에서 짐) ---- */
  R.usurp = (S, rid, oid) => {
    const r = S.H[rid], o = S.H[oid], L = R.head(S, rid), old = R.head(S, oid), sup = R.people(S, rid);
    for (const f of S.F) { if (f.h === rid) { f.h = oid; f.occ = f.occ === oid ? null : f.occ; } if (f.occ === rid) f.occ = f.h === oid ? null : oid; if (f.sg && f.sg.h === rid) f.sg = null; }
    for (const p of all(S)) if (p.h === rid) p.h = oid; for (const a of S.A) if (a.h === rid) a.h = oid; for (const p of all(S)) if (p.cap && p.cap.by === rid) p.cap.by = oid; for (const p of all(S)) if (p.cap && p.h === oid && p.cap.by === oid) p.cap = null;
    r.dead = true; r.over = null; S.T = S.T.filter(t => t.a !== rid && t.b !== rid); S.wars = S.wars.filter(w => w.a !== rid && w.b !== rid); for (const w of S.wars) { w.A = w.A.filter(x => x !== rid); w.D = w.D.filter(x => x !== rid); }
    o.gold += Math.max(0, r.gold); o.food += r.food; R.setHead(S, oid, L); for (const p of sup) if (p !== L) mood(p, '함께 가주를 세움', 16, 0.4); for (const p of R.vassals(S, oid)) if (!sup.includes(p)) mood(p, '빼앗긴 가주 자리', -10, 0.6);
    if (old && !old.dead && old !== L) { for (const f of R.fiefsOf(S, old.id)) f.hold = null; if (rnd(S) < 0.5) { old.dead = true; old.dt = S.t; R.offDeath(S, old); } else { old.h = null; old.kin = false; old.at = o.seat; } if (old.gov != null) { S.F[old.gov].gov = null; old.gov = null; } const a = old.army && S.A.find(z => z.id === old.army); if (a) { a.g = a.g.filter(x => x !== old.id); if (!a.g.length) { const n = R.freeLdr(S, a.h); if (n) R.setLdr(S, a, n); else { const f = S.F[a.home]; f.gar += Math.round(a.men); R.dropArmy(S, a); } } } old.army = 0; }
    o.pre = Math.max(0, o.pre - 10); R.fixHeld(S); R.touch(); R.log(S, 'big', `${L.nm}, ${o.nm} 가주 자리를 빼앗음${old ? `. ${old.nm}${old.dead ? '은(는) 죽임을 당함' : '은(는) 쫓겨남'}` : ''}`, { h: [oid], f: o.seat, big: true });
  };

  /* ---- 봉신 사이의 앙금 ---- */
  const key = (a, b) => a < b ? a + '|' + b : b + '|' + a;
  R.feudOf = (S, h, a, b) => { const d = S.H[h].fd; const z = d && d[key(a, b)]; return z ? z.v : 0; };
  R.feuds = (S, h) => Object.entries(S.H[h].fd || {}).map(([k, z]) => { const [a, b] = k.split('|').map(Number); return { a: S.P[a], b: S.P[b], v: z.v, k, t: z.t }; }).filter(z => z.a && z.b && !z.a.dead && !z.b.dead).sort((a, b) => b.v - a.v);
  R.feudAdd = (S, h, a, b, v) => { const H = S.H[h], d = H.fd || (H.fd = {}), k = key(a, b), z = d[k] || (d[k] = { v: 0 }); z.v = clamp(z.v + v, 0, 100); };
  // 두 봉신이 틀어지는 까닭
  R.feudWhy = (S, h, a, b) => {
    const L = [], add = (t, v) => { v = Math.round(v * 10) / 10; if (v) L.push([t, v]); }, F = R.fiefsOf(S, a.id), G = R.fiefsOf(S, b.id), bd = F.some(f => G.some(g => W().F[f.id].nb.some(n => n[0] === g.id)));
    add('세월', -0.6); if (a.fac !== b.fac && (a.fac !== 'jong' || b.fac !== 'jong')) add(`${R.FAC[a.fac].nm}와(과) ${R.FAC[b.fac].nm}`, 1); if (bd) add('맞닿은 봉토의 물과 산', 1.1); if (a.amb > 60 && b.amb > 60) add('둘 다 큰 야심', 1.1); if (a.per === 'rash' || b.per === 'rash') add('저돌한 성미', 0.6);
    const d = Math.abs(F.reduce((s, f) => s + R.fval(f), 0) - G.reduce((s, f) => s + R.fval(f), 0)); if (d > 8) add('봉토의 크기 차이', Math.min(1.4, d / 14)); if (a.sp != null && S.P[a.sp] && S.P[a.sp].kin && b.kin) add('사돈 사이', -2); if (R.warsOf(S, h).length) add('바깥의 적', -1.2); const pv = R.postV(S, h, 'adm'); if (pv > 55) add('가로의 중재', -(pv - 45) / 30); if (S.H[h].laws.includes('str')) add('법도: 엄벌', -0.7); return L;
  };
  A.mend = (S, h, a, b) => { const H = S.H[h], p = S.P[a], q = S.P[b], k = key(a, b); if (H.gold < 80) return '돈이 모자랍니다 (80냥)'; if (H.md > S.t) return `중재는 두 달에 한 번입니다 (${Math.ceil(H.md - S.t)}일 뒤)`; if (!H.fd || !H.fd[k]) return '틀어진 사이가 아닙니다'; H.gold -= 80; H.md = S.t + 60; const v = R.mendV(S, h); R.feudAdd(S, h, a, b, -v); R.log(S, 'house', `${H.nm}: ${p.nm}와(과) ${q.nm}을(를) 불러 화해시킴 (앙금 -${Math.round(v)})`, { h: [h] }); return null; };
  R.mendV = (S, h) => 16 + R.head(S, h).st.p / 3;
  // 한쪽 편을 든다
  A.sideWith = (S, h, a, b) => { const H = S.H[h], p = S.P[a], q = S.P[b]; mood(p, '가주가 편을 들어줌', 12, 0.7); mood(q, '가주가 남의 편을 듦', -18, 0.5); R.feudAdd(S, h, a, b, -30); return null; };
  R.PK.feud = { view: (S, d) => { const p = S.P[d.p], q = S.P[d.q]; return { t: `${p.nm}와(과) ${q.nm}의 다툼`, d: `${R.fiefsOf(S, p.id).map(f => nmF(f.id)).join('·')}의 ${p.nm}와(과) ${R.fiefsOf(S, q.id).map(f => nmF(f.id)).join('·')}의 ${q.nm}이(가) 군사를 움직여 맞섭니다. 판가름을 청합니다.`, why: R.feudWhy(S, d.h, p, q).filter(z => z[1] > 0), opts: [{ nm: `${p.nm}의 편을 든다`, eff: `${p.nm} 충성 +12, ${q.nm} 충성 -18` }, { nm: `${q.nm}의 편을 든다`, eff: `${q.nm} 충성 +12, ${p.nm} 충성 -18` }, { nm: '불러 화해시킨다', eff: `돈 80냥, 앙금 -${Math.round(R.mendV(S, d.h))}` }, { nm: '내버려 둔다', eff: '두 영지의 병력과 논밭이 상한다' }], def: 3 }; },
    go: (S, d, i) => { const p = S.P[d.p], q = S.P[d.q]; if (!p || !q || p.dead || q.dead || p.h !== d.h || q.h !== d.h) return; if (i === 0) A.sideWith(S, d.h, p.id, q.id); else if (i === 1) A.sideWith(S, d.h, q.id, p.id); else if (i === 2) { const H = S.H[d.h]; H.gold -= 80; R.feudAdd(S, d.h, p.id, q.id, -R.mendV(S, d.h)); } else clash(S, d.h, p, q); } };
  // 사사로운 싸움
  function clash(S, h, p, q) {
    const F = R.fiefsOf(S, p.id).filter(f => f.h === h && !f.occ && !f.sg)[0], G = R.fiefsOf(S, q.id).filter(f => f.h === h && !f.occ && !f.sg)[0]; if (!F || !G) return; const x = F.gar * (0.6 + p.st.t / 150) * (0.8 + rnd(S) * 0.4), y = G.gar * (0.6 + q.st.t / 150) * (0.8 + rnd(S) * 0.4), w = x >= y ? p : q, l = x >= y ? q : p; F.gar = Math.round(F.gar * (x >= y ? 0.93 : 0.82)); G.gar = Math.round(G.gar * (x >= y ? 0.82 : 0.93)); const g = x >= y ? G : F; g.dev = Math.min(0.8, g.dev + 0.1); g.min = Math.max(0, g.min - 6);
    mood(l, '가주가 다툼을 내버려 둠', -12, 0.6); mood(w, '가주가 다툼을 내버려 둠', -5, 0.6); R.feudAdd(S, h, p.id, q.id, -22); S.H[h].pre = Math.max(0, S.H[h].pre - 3); R.log(S, 'house', `${S.H[h].nm} 안에서 ${p.nm}와(과) ${q.nm}이(가) 사사로이 싸움. ${w.nm}이(가) 이김`, { h: [h], f: g.id, big: true, chain: R.feudWhy(S, h, p, q).filter(z => z[1] > 0).map(z => z[0]).slice(0, 3) });
  }
  function feudMonth(S, h) {
    const V = R.vassals(S, h.id).filter(p => !p.cap); h.fd = h.fd || {}; for (const k in h.fd) { const [a, b] = k.split('|').map(Number); if (!V.some(p => p.id === a) || !V.some(p => p.id === b)) { h.fd[k].v -= 8; if (h.fd[k].v <= 0) delete h.fd[k]; } }
    for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) { const p = V[i], q = V[j], d = R.feudWhy(S, h.id, p, q).reduce((s, z) => s + z[1], 0), k = key(p.id, q.id); if (d > 0 || h.fd[k]) { R.feudAdd(S, h.id, p.id, q.id, d); if (h.fd[k].v <= 0) delete h.fd[k]; } }
    const top = R.feuds(S, h.id)[0]; if (!top || !V.includes(top.a) || !V.includes(top.b)) return;
    if (top.v > 72 && !(h.fdT > S.t) && rnd(S) < 0.3) { h.fdT = S.t + 300; if (h.id === S.pl) R.ask(S, 'feud', 20, { h: h.id, p: top.a.id, q: top.b.id }); else { const pv = R.head(S, h.id).st.p; if (h.gold > 200 && rnd(S) * 100 < pv) { h.gold -= 80; R.feudAdd(S, h.id, top.a.id, top.b.id, -R.mendV(S, h.id)); } else if (rnd(S) < 0.45) { const [x, y] = top.a.loy > top.b.loy ? [top.a, top.b] : [top.b, top.a]; A.sideWith(S, h.id, x.id, y.id); } else clash(S, h.id, top.a, top.b); } }
    // 참소: 꾀 많고 야심 큰 이가 앙금 진 이를 가주에게 헐뜯는다
    if (top.v > 34 && rnd(S) < 0.14) { const [x, y] = top.a.amb + top.a.st.i > top.b.amb + top.b.st.i ? [top.a, top.b] : [top.b, top.a]; if (x.amb > 52 && x.st.i > 50) { const ins = R.postV(S, h.id, 'ins'), seen = rnd(S) * 110 < ins; if (seen) { mood(x, '참소가 드러남', -8, 1); R.feudAdd(S, h.id, x.id, y.id, 6); } else mood(y, '가주 앞에서 헐뜯김', -11, 0.6); if (h.id === S.pl && (seen || ins)) R.log(S, 'house', seen ? `감찰: ${x.nm}이(가) ${y.nm}을(를) 헐뜯은 말이 거짓으로 드러남` : `${x.nm}이(가) 가주 앞에서 ${y.nm}을(를) 헐뜯음`, { h: [h.id], big: true }); } }
  }

  /* ---- 불만과 결당, 역모 ---- */
  R.CAB = { indep: '갈라져 나감', head: '가주를 갈아 치움', join: '다른 가문에 붙음' };
  R.cabStage = c => c.pr < 30 ? '불평' : c.pr < 65 ? '결당' : '역모';
  // 역모가 한 달에 얼마나 무르익는지
  R.cabWhy = (S, hid) => { const h = S.H[hid], c = h.cab, ps = c.ps.map(i => S.P[i]).filter(p => p && !p.dead && p.h === hid), L = [], add = (t, v) => { v = Math.round(v * 10) / 10; if (v) L.push([t, v]); }; const sh = R.strOf(S, ps) / Math.max(1, R.power(S, hid)), lo = ps.reduce((s, p) => s + p.loy, 0) / Math.max(1, ps.length); add('바탕', 2); add(`쥔 병력 ${Math.round(sh * 100)}%`, sh * 14); add('낮은 충성', (44 - lo) / 5); if (c.by && !S.H[c.by].dead) add(`${S.H[c.by].nm}의 부추김`, 5); if (R.warsOf(S, hid).length) add('싸움으로 비운 틈', 3); if (h.wear > 40) add('지친 가문', (h.wear - 40) / 12); const ins = R.postV(S, hid, 'ins'); if (ins) add('감찰의 눈', -ins / 16); if (h.laws.includes('str')) add('법도: 엄벌', -2.5); if (R.head(S, hid).age < 16) add('어린 가주', 4); return L; };
  const cabPs = (S, hid) => { const c = S.H[hid].cab; return c ? c.ps.map(i => S.P[i]).filter(p => p && !p.dead && p.h === hid && !p.cap) : []; }; R.cabPs = cabPs;
  function cabMonth(S, h) {
    const V = R.vassals(S, h.id).filter(p => !p.cap); for (const p of V) p.gr = clamp((p.gr || 0) + (p.loy < 50 ? (50 - p.loy) / 4 + (p.amb - 50) / 25 : -4), 0, 100);
    let c = h.cab; if (c) { c.ps = cabPs(S, h.id).filter(p => p.loy < 62 || p.id === c.ld).map(p => p.id); const ps = cabPs(S, h.id); if (!ps.length || !ps.some(p => R.fiefsOf(S, p.id).length) || ps.reduce((s, p) => s + p.loy, 0) / ps.length > 54) { if (h.id === S.pl && c.kn) R.log(S, 'house', '결당이 흩어짐', { h: [h.id], big: true }); h.cab = null; return; } if (!c.ps.includes(c.ld)) c.ld = ps.slice().sort((a, b) => b.amb - a.amb)[0].id; }
    else { const L = V.filter(p => p.loy < 48 && p.gr > 20 && p.amb > 36).sort((a, b) => b.amb + (b.gr || 0) - a.amb - (a.gr || 0))[0]; if (!L || rnd(S) > 0.35) return; const o = R.houses(S).filter(o => o.id !== h.id && !o.minor && !o.crown && !o.over && R.fiefsOf(S, L.id).some(f => W().F[f.id].nb.some(n => S.F[n[0]].h === o.id)) && R.power(S, o.id) > R.power(S, h.id) * 0.8 && (R.relOf(S, h.id, o.id).v < 15)).sort((a, b) => b.pre - a.pre)[0]; h.cab = c = { ps: [L.id], ld: L.id, k: L.kin && L.amb > 50 ? 'head' : o && L.amb < 66 ? 'join' : 'indep', to: o ? o.id : null, pr: 8, t0: S.t }; }
    for (const p of V) if (!c.ps.includes(p.id) && p.loy < 49 && !c.ps.some(i => R.feudOf(S, h.id, i, p.id) > 40) && rnd(S) < 0.2 + (49 - p.loy) / 90 && c.ps.length < 6) c.ps.push(p.id);
    c.pr = clamp(c.pr + R.cabWhy(S, h.id).reduce((s, z) => s + z[1], 0), 0, 100); const ins = R.postV(S, h.id, 'ins'), ps = cabPs(S, h.id);
    if (!c.kn && c.pr > 20 && rnd(S) < 0.05 + ins / 260 + c.pr / 700) { c.kn = true; if (h.id === S.pl) R.ask(S, 'cab', 25, { h: h.id }); }
    if (h.id !== S.pl && c.kn && !(c.ac > S.t)) { c.ac = S.t + 150; const sh = R.strOf(S, ps) / Math.max(1, R.power(S, h.id)), per = R.head(S, h.id).per; if (c.pr < 60 && (sh > 0.22 || per === 'cautious' || per === 'calm') && h.gold > 150) R.appease(S, h.id); else if (rnd(S) < 0.6) R.purge(S, h.id); }
    if (h.cab === c && c.pr >= 100) rise(S, h.id);
  }
  R.appease = (S, hid) => { const h = S.H[hid], ps = cabPs(S, hid); h.gold -= ps.length * 50; for (const p of ps) { mood(p, '불만을 들어줌', 16, 0.6); p.loy += 5; p.gr = Math.max(0, (p.gr || 0) - 40); } if (h.cab) h.cab.pr = Math.max(0, h.cab.pr - 35); h.pre = Math.max(0, h.pre - 2); };
  A.appease = (S, hid) => { if (!S.H[hid].cab) return '드러난 결당이 없습니다'; const n = cabPs(S, hid).length * 50; if (S.H[hid].gold < n) return `돈이 모자랍니다 (${n}냥)`; R.appease(S, hid); return null; };
  // 주모자를 잡아들인다. 무르익었으면 그 자리에서 일어난다
  R.purge = (S, hid) => { const h = S.H[hid], c = h.cab; if (!c) return null; const L = S.P[c.ld], ps = cabPs(S, hid); if (rnd(S) * 100 < c.pr * 0.75 + L.st.i / 5 - R.postV(S, hid, 'ins') / 3) { rise(S, hid, '잡으러 온 군사에 맞섬'); return 'rise'; } h.cab = null; L.guilt = S.t + 720; for (const f of R.fiefsOf(S, L.id)) f.hold = null; L.c = null; for (const p of ps) if (p !== L) { mood(p, '주모자가 잡힘', -8, 1); p.gr = 0; } if (L.kin) { mood(L, '역모로 봉토를 빼앗김', -30, 0.2); } else { const x = L.army && S.A.find(z => z.id === L.army); if (x) { x.g = x.g.filter(i => i !== L.id); x.vas = null; if (!x.g.length) { const n = R.freeLdr(S, hid); if (n) R.setLdr(S, x, n); else R.dropArmy(S, x); } } L.army = 0; L.dead = true; L.dt = S.t; R.offDeath(S, L); } R.fixHeld(S); R.log(S, 'house', `${h.nm}: ${L.nm}의 역모가 드러나 ${L.dead ? '처형당함' : '봉토를 빼앗김'}`, { h: [hid], f: h.seat, big: true }); if (c.by && !S.H[c.by].dead) R.relAdd(S, c.by, hid, '역모를 부추김', -30, 0.4); return 'ok'; };
  function rise(S, hid, how) {
    const h = S.H[hid], c = h.cab, ps = cabPs(S, hid); h.cab = null; if (!ps.length) return; const why = [how || '무르익은 역모'].concat(R.loyCalc(S, S.P[c.ld]).why.filter(z => z[1] < 0).sort((a, b) => a[1] - b[1]).slice(0, 2).map(z => z[0]));
    if (c.k === 'join' && c.to && !S.H[c.to].dead && !R.friend(S, hid, c.to)) { R.defect(S, ps, hid, c.to, why); return; }
    const id = R.revolt(S, hid, ps, why[0], { k: c.k === 'head' ? 'civil' : 'indep', ld: c.ld }); if (id && c.by && !S.H[c.by].dead && !S.H[c.by].over) { S.H[id].gold += 250; const w = S.wars.find(z => z.a === id); if (w && c.by !== S.pl && !R.hostile(S, c.by, hid) && R.warsOf(S, c.by).length < 1 && !w.A.includes(c.by) && !R.treaty(S, c.by, hid, 'ally')) { w.A.push(c.by); R.touch(); R.log(S, 'big', `${S.H[c.by].nm}이(가) 반란을 도와 나섬`, { h: [c.by, hid], big: true }); } }
  }
  // 성을 들어 다른 가문에 붙는다
  R.defect = (S, ps, from, to, chain) => { const F = ps.flatMap(p => R.fiefsOf(S, p.id).filter(f => f.h === from)); if (!F.length) return; for (const f of F) { f.h = to; f.un = true; if (f.occ === to) f.occ = null; if (f.sg && R.friend(S, f.sg.h, to)) f.sg = null; } for (const p of ps) { const h = p.h; p.h = to; delete p.post; if (p.off) R.offDeath(S, p, true); if (p.gov != null) { S.F[p.gov].gov = null; p.gov = null; } p.kin = false; p.m = []; p.loy = 56; p.gr = 0; mood(p, '받아 준 은혜', 10, 0.4); for (const a of S.A) if (a.vas === p.id || (a.g[0] === p.id && a.h === h)) a.h = to; } S.H[from].claims.push(...F.map(f => f.id).filter(x => !S.H[from].claims.includes(x))); R.relAdd(S, to, from, '봉신을 받아들임', -40, 0.4); S.H[from].pre = Math.max(0, S.H[from].pre - 6); R.armyFix(S); R.fixHeld(S); R.touch(); R.log(S, 'big', `${ps.map(p => p.nm).join('·')}, ${S.H[from].nm}을(를) 버리고 ${F.map(f => nmF(f.id)).join('·')}을(를) 들어 ${S.H[to].nm}에 붙음`, { h: [from, to], f: F[0].id, big: true, chain }); };
  // 군세의 장수와 가문이 어긋난 자리를 바로잡는다
  R.armyFix = S => { for (const a of S.A.slice()) { const bad = a.g.filter(i => !S.P[i] || S.P[i].dead || S.P[i].h !== a.h); if (!bad.length) continue; for (const i of bad) if (S.P[i] && S.P[i].army === a.id) S.P[i].army = 0; a.g = a.g.filter(i => !bad.includes(i)); if (a.vas != null && bad.includes(a.vas)) a.vas = null; if (!a.g.length) { const n = R.freeLdr(S, a.h); if (n) R.setLdr(S, a, n); else { if (a.at != null && R.ctrl(S.F[a.at]) === a.h) S.F[a.at].gar += Math.round(a.men); R.dropArmy(S, a); } } } };
  R.PK.cab = { view: (S, d) => { const c = S.H[d.h].cab; if (!c) return { t: '흩어진 결당', d: '모임이 이미 흩어졌습니다.', why: [], opts: [{ nm: '알았다', eff: '' }], def: 0 }; const ps = cabPs(S, d.h), L = S.P[c.ld], sh = Math.round(R.strOf(S, ps) / Math.max(1, R.power(S, d.h)) * 100); return { t: `드러난 결당: ${L.nm}`, d: `${ps.map(p => p.nm).join(', ')}이(가) 몰래 만납니다. 뜻은 「${R.CAB[c.k]}${c.k === 'join' && c.to ? ' (' + S.H[c.to].nm + ')' : ''}」이고, 쥔 병력은 가문의 ${sh}%입니다. 무르익은 정도 ${Math.round(c.pr)}%.${c.by ? ` 뒤에 ${S.H[c.by].nm}이(가) 있습니다.` : ''}`, why: R.cabWhy(S, d.h), opts: [{ nm: '주모자를 잡아들인다', eff: `영지를 거둡니다. 맞서 일어날 위험 ${Math.round(clamp(c.pr * 0.75 + L.st.i / 5 - R.postV(S, d.h, 'ins') / 3, 0, 100))}%` }, { nm: '불만을 들어준다', eff: `돈 ${ps.length * 50}냥, 충성 +16, 무르익음 -35` }, { nm: '모르는 척 지켜본다', eff: '사람 화면에서 언제든 손쓸 수 있습니다' }], def: 2 }; }, go: (S, d, i) => { if (!S.H[d.h].cab) return; if (i === 0) R.purge(S, d.h); if (i === 1) R.appease(S, d.h); } };
  // 안에서 갈라놓기: 한 사람을 결당에서 떼어 낸다
  R.splitP = (S, hid, pid) => { const p = S.P[pid], L = [['바탕', 30], ['가주의 지략', (R.head(S, hid).st.i - 50) / 2], ['감찰', R.postV(S, hid, 'ins') / 4], ['그 사람의 충성', (p.loy - 30) * 0.8]].map(z => [z[0], Math.round(z[1])]); return { v: clamp(L.reduce((s, z) => s + z[1], 0), 5, 90), why: L }; };
  A.splitCab = (S, hid, pid) => { const h = S.H[hid], c = h.cab; if (!c || !c.kn) return '드러난 결당이 없습니다'; if (h.gold < 70) return '돈이 모자랍니다 (70냥)'; if (c.sp > S.t) return `조금 기다려야 합니다 (${Math.ceil(c.sp - S.t)}일 뒤)`; h.gold -= 70; c.sp = S.t + 30; if (rnd(S) * 100 < R.splitP(S, hid, pid).v) { c.ps = c.ps.filter(x => x !== pid); c.pr = Math.max(0, c.pr - 18); mood(S.P[pid], '가주에게 돌아섬', 14, 0.6); for (const i of c.ps) R.feudAdd(S, hid, i, pid, 30); R.log(S, 'house', `${S.P[pid].nm}이(가) 결당에서 빠져나와 가주에게 알림`, { h: [hid], big: true }); return null; } c.pr = Math.min(99, c.pr + 6); return `${S.P[pid].nm}이(가) 넘어오지 않았습니다`; };

  /* ---- 달마다 ---- */
  function lifeMonth(S) {
    const Y = R.date(S.t).m === 1;
    for (const p of all(S)) { if (p.dead) continue;
      if (p.hid && !p.f && p.wed == null && p.age >= 16) { p.hid = false; if (p.h && (p.kin && (R.mine(S, p.h)))) R.log(S, 'house', `${p.nm}, 관례를 치르고 집안일에 나섬`, { h: [p.h], big: true }); }
      if (p.age >= 17 && p.kin && !p.f && p.h && p.sp == null && !p.cap && rnd(S) < 0.03) { const d = R.people(S, p.h).length; if (d) { const q = wife(S, p, Math.max(16, p.age - 1 - Math.round(rnd(S) * 4))); if (R.mine(S, p.h)) R.log(S, 'house', `${p.nm}, ${q.nm}와(과) 혼인함`, { h: [p.h] }); } }
      // 딸은 집안의 으뜸 봉신과 맺어진다
      if (p.f && p.kin && p.wed == null && p.sp == null && p.age >= 17 && p.h && p.id !== S.H[p.h].head && p.id !== S.H[p.h].heir && rnd(S) < 0.05) { const v = R.vassals(S, p.h).filter(q => !q.kin && !q.f && q.sp == null).sort((a, b) => R.strOf(S, [b]) - R.strOf(S, [a]))[0]; if (v) { p.sp = v.id; v.sp = p.id; p.son = v.id; if (R.mine(S, p.h)) R.log(S, 'house', `${p.nm}을(를) ${v.nm}에게 시집보냄`, { h: [p.h], big: true }); } }
      if (p.kin && !p.f && p.sp != null && p.h && !p.cap && p.age < 58) { const m = alive(S, p.sp); if (!m && S.P[p.sp] && p.age < 45 && rnd(S) < 0.02) p.sp = null; if (m && m.age < 44) { const n = all(S).filter(q => q.fa === p.id && !q.dead).length, hd = S.H[p.h].head === p.id; if (n < (hd ? 5 : 2) && rnd(S) < (hd ? 0.028 : 0.01)) { const c = birth(S, p, m, 0, rnd(S) < 0.5); if (hd && (R.mine(S, p.h) || (n === 0 && !S.H[p.h].minor))) R.log(S, 'house', `${S.H[p.h].nm} 가주 ${p.nm}에게 ${c.f ? '딸' : '아들'} ${c.nm}이(가) 태어남`, { h: [p.h], big: R.mine(S, p.h) }); const H = S.H[p.h]; if (hd && !c.f && R.kinRank(S, S.P[H.heir], p) > 1 && !H.hset) H.heir = c.id; } } }
    }
    for (const h of R.houses(S)) { const x = alive(S, h.heir); if (!x || x.h !== h.id || !x.kin) { h.hset = false; const n = R.succOrder(S, h.id)[0]; h.heir = n ? n.id : null; } }
    // 오래된 죽은 이는 가계에 필요한 사람만 남긴다
    if (Y) { const need = new Set(); for (const p of all(S)) if (p.kin || !p.dead) { need.add(p.fa); need.add(p.mo); need.add(p.sp); } for (const p of all(S)) if (p.dead && S.t - (p.dt || 0) > 1080 && !need.has(p.id) && !(p.kin && all(S).some(q => q.fa === p.id && !q.dead)) && !(p.kin && S.t - (p.dt || 0) < 9000)) { R.offDeath(S, p); delete S.P[p.id]; } }
  }
  R.kinMonthly = S => { lifeMonth(S); for (const h of R.houses(S)) { if (h.crown || h.minor) continue; feudMonth(S, h); cabMonth(S, h); } };
})(RM);
