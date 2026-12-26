/* ===== core.js ===== */
/* 전략층의 바탕: 상태, 사람, 영지 경영, 달력. S 는 그대로 JSON 으로 저장된다 */
const RM = {};
(R => {
  'use strict';
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v; R.clamp = clamp;
  let W = null; R.use = w => { W = R.W = w; };
  /* ---- 무작위: 상태에 씨앗을 둔다 ---- */
  const rnd = R.rnd = S => { S.rs = (S.rs + 0x6D2B79F5) | 0; let t = Math.imul(S.rs ^ (S.rs >>> 15), 1 | S.rs); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pick = R.pick = (S, L) => L[Math.floor(rnd(S) * L.length)];
  const gau = R.gau = S => (rnd(S) + rnd(S) + rnd(S) + rnd(S) - 2) / 1; // 대략 -1.2 ~ 1.2
  /* ---- 달력: 한 달 30일, 한 해 360일. 시작은 1년 3월 1일 ---- */
  R.date = t => { const d = Math.floor(t) + 60; return { y: Math.floor(d / 360) + 1, m: Math.floor(d % 360 / 30) + 1, d: d % 30 + 1 }; };
  R.season = t => ['겨울', '겨울', '봄', '봄', '봄', '여름', '여름', '여름', '가을', '가을', '가을', '겨울'][R.date(t).m - 1];
  R.fdate = t => { const d = R.date(t); return `${d.y}년 ${d.m}월 ${d.d}일`; };
  R.farming = t => { const m = R.date(t).m; return m >= 4 && m <= 8; };
  /* ---- 자료표 ---- */
  R.TAX = [{ nm: '가볍게', g: 0.7, m: 12 }, { nm: '보통', g: 1, m: 0 }, { nm: '무겁게', g: 1.3, m: -15 }];
  R.B = {
    irr: { nm: '저수지', c: 340, t: 80, d: '소출 한도 +12', x: '짓는 동안 장정이 묶여 민심 -3' },
    mkt: { nm: '장시', c: 380, t: 60, d: '장사 +12', x: '치안 -4' },
    wal: { nm: '성벽', c: 460, t: 100, d: '공성에 버티는 힘 +45%', x: '민심 -4 (부역)' },
    bar: { nm: '군영', c: 400, t: 60, d: '병력 한도 +20%, 보충이 빨라진다', x: '유지비 +10%' },
    gra: { nm: '창고', c: 220, t: 50, d: '성안 군량 +40일, 흉년 피해 절반', x: '매달 6냥' },
    sch: { nm: '서원', c: 340, t: 70, d: '민심 +4, 조정 영향력 +0.5/월', x: '소출의 3%를 떼어 간다' },
    sta: { nm: '역참', c: 200, t: 40, d: '이 영지를 지나는 아군 걸음 +12%', x: '매달 5냥' },
    prt: { nm: '포구', c: 440, t: 70, d: '장사 +18, 통상 수입 +', x: '바닷가 영지만' },
    spc: { nm: '특산', c: 520, t: 90, d: '특산에 따라 다르다', x: '특산이 나는 영지만' },
  };
  R.SP = { silver: ['은광', '매달 돈 +22'], horse: ['목장', '기마 비율 +12%p'], iron: ['철산', '도부수 비율 +12%p'], ginseng: ['인삼밭', '매달 돈 +16'], salt: ['염전', '매달 돈 +12, 군량 소모 -5%'], fish: ['어장', '매달 군량 +160'], trade: ['교역소', '매달 돈 +20'], cloth: ['길쌈', '매달 돈 +13'], paper: ['종이', '매달 돈 +8, 영향력 +0.6'] };
  R.POST = {
    adm: { nm: '가로', s: 'p', d: '직할 한도와 건설 속도' }, stg: { nm: '군사', s: 'i', d: '전투의 꾀, 적의 모략 막기' }, gen: { nm: '대장', s: 't', d: '군사의 사기와 병력 보충' },
    fin: { nm: '재무', s: 'p', d: '돈 수입' }, dip: { nm: '외교', s: 'i', d: '사신의 승낙과 모략' }, ins: { nm: '감찰', s: 'i', d: '봉신의 결당을 미리 안다. 충성 +3' },
  };
  R.FAC = { mu: { nm: '무단파', d: '싸움과 군영을 바란다' }, mun: { nm: '문치파', d: '가벼운 세금과 서원, 평화를 바란다' }, jong: { nm: '종친파', d: '한집안의 몫과 세습을 바란다' } };
  R.LAW = {
    cen: { nm: '직할 강화', d: '직할 한도 +2', x: '봉신 충성 -8', f: { jong: -8, mun: 6 } },
    her: { nm: '세습 보장', d: '봉신 충성 +8', x: '전봉·개역이 두 배로 미움받는다', f: { jong: 12 } },
    mer: { nm: '능력 등용', d: '새 인재의 능력 +6, 가신 충성 +4', x: '한집안 사람들이 등을 돌린다', f: { jong: -15, mun: 6, mu: 5 } },
    sol: { nm: '병농 분리', d: '농번기에도 소출이 줄지 않는다. 사기 +4', x: '병력 한도 -15%, 유지비 +25%', f: { mu: 10, mun: -4 } },
    col: { nm: '둔전', d: '주둔 병력의 군량 -40%', x: '병력 보충 -30%', f: { mu: -5, mun: 6 } },
    mar: { nm: '장시 장려', d: '장사 수입 +15%', x: '소출 -6%', f: { mun: 4, mu: -4 } },
    str: { nm: '엄벌', d: '치안 +12, 봉신이 무리 짓기 어려움', x: '민심 -7', f: { mu: 6, mun: -8 } },
    len: { nm: '진휼', d: '민심 +8', x: '군량 수입 -8%', f: { mun: 8 } },
  };
  R.PER = { bold: '용맹', calm: '침착', cautious: '신중', rash: '저돌' };
  R.LEV = [{ nm: '가벼운 군역', k: 0.6, l: 5 }, { nm: '보통 군역', k: 1, l: 0 }, { nm: '무거운 군역', k: 1.35, l: -9 }];
  R.DIFF = [{ nm: '느긋하게', ai: 0.85, inc: 1.15, gr: 720 }, { nm: '보통', ai: 1, inc: 1, gr: 420 }, { nm: '험난하게', ai: 1.15, inc: 0.9, gr: 0 }];

  /* ---- 찾기 ---- */
  const H = R.H = (S, id) => S.H[id], ctrl = R.ctrl = f => f.occ || f.h;
  R.houses = S => Object.values(S.H).filter(h => !h.dead);
  const lands = R.lands = (S, h) => S.F.filter(f => f.h === h);
  R.direct = (S, h) => S.F.filter(f => f.h === h && f.hold == null);
  const people = R.people = (S, h) => Object.values(S.P).filter(p => p.h === h && !p.dead && !p.hid);
  R.head = (S, h) => S.P[S.H[h].head];
  R.fiefsOf = (S, pid) => S.F.filter(f => f.hold === pid);
  R.vassals = (S, h) => people(S, h).filter(p => S.F.some(f => f.hold === p.id && f.h === h));
  R.armies = (S, h) => S.A.filter(a => a.h === h);
  const men = R.men = a => Math.round(a.men);
  R.nmF = id => W.F[id].nm;
  R.busy = (S, p) => p.cap ? '포로' : p.off ? '조정 출사' : p.army ? '출진 중' : p.task > S.t ? '맡은 일로 나가 있음' : '';
  R.role = (S, p) => p.id === S.H[p.h]?.head ? '가주' : p.cap ? '포로' : p.off ? R.offNm(p.off) : p.post ? R.POST[p.post].nm : R.fiefsOf(S, p.id).length ? '봉신' : p.gov != null ? W.F[p.gov].nm + ' 수령' : p.wed != null ? R.kinNm(S, p, S.P[p.wed] || p) : p.hid ? R.kinNm(S, p, R.head(S, p.h)) : p.kin ? '한집안' : '가신';
  // 받침에 맞는 토씨. 묶음표와 꺾쇠, 꼬리표는 건너뛰고 앞 글자를 본다
  const JO = { '을(를)': ['을', '를'], '이(가)': ['이', '가'], '은(는)': ['은', '는'], '와(과)': ['과', '와'], '(으)로': ['으로', '로'] };
  R.jo = s => typeof s !== 'string' || s.indexOf('(') < 0 ? s : s.replace(/([가-힣0-9A-Za-z%])((?:<[^>]*>|\([^()]*\)|[)」』"'\]])*)(을\(를\)|이\(가\)|은\(는\)|와\(과\)|\(으\)로)/g, (m, c, x, j) => { const k = c.charCodeAt(0); let b = 0; if (k >= 0xac00) b = (k - 0xac00) % 28; else b = '0136780'.includes(c) ? (c === '1' || c === '7' || c === '8' ? 8 : 1) : 0; return c + x + JO[j][j === '(으)로' ? (b && b !== 8 ? 0 : 1) : (b ? 0 : 1)]; });
  R.log = (S, k, msg, o = {}) => { const e = { t: S.t, k, msg: R.jo(msg), ...o }; if (e.chain) e.chain = e.chain.map(R.jo); S.log.push(e); if (S.log.length > 500) S.log.splice(0, 100); S.ln = (S.ln || 0) + 1; e.n = S.ln; return e; };
  R.mine = (S, ...hs) => hs.includes(S.pl);

  /* ---- 사람 ---- */
  function mkP(S, o) {
    const D = W.D, st = o.lv || 0, v = b => Math.round(clamp(b + st + gau(S) * 20, 22, 97)); let nm; const used = S.names;
    for (let i = 0; i < 40; i++) { nm = o.sur + pick(S, D.g1) + pick(S, D.g2); if (!used[nm] && nm[nm.length - 1] !== nm[nm.length - 2]) break; } used[nm] = 1;
    const ty = rnd(S), q = ty < 0.4 ? [66, 68, 48, 44] : ty < 0.75 ? [46, 42, 64, 68] : [58, 54, 58, 56];
    const p = { id: S.np++, nm, h: o.h || null, st: { t: v(q[0]), w: v(q[1]), i: v(q[2]), p: v(q[3]) }, per: pick(S, ['bold', 'calm', 'cautious', 'rash', 'calm', 'cautious']), amb: Math.round(clamp(50 + gau(S) * 40, 5, 98)), loy: Math.round(clamp(62 + gau(S) * 18, 30, 95)), age: o.age || Math.round(24 + rnd(S) * 30), fac: o.kin ? (rnd(S) < 0.65 ? 'jong' : pick(S, ['mu', 'mun'])) : ty < 0.4 ? 'mu' : ty < 0.75 ? 'mun' : pick(S, ['mu', 'mun']), kin: !!o.kin, mer: 0, m: [], gold: 60 }; if (o.sur.length > 1) p.sur = o.sur;
    S.P[p.id] = p; return p;
  }
  R.mkP = mkP;
  R.score = p => p.st.t + p.st.w * 0.6 + p.st.i * 0.8 + p.st.p * 0.6;
  const mood = R.mood = (p, k, v, d) => { const o = p.m.find(z => z.k === k); if (o) { o.v = clamp(o.v + v, -40, 40); o.d = d; } else p.m.push({ k, v, d: d || 1 }); };
  // 봉신·가신의 충성과 그 까닭
  R.loyCalc = (S, p) => {
    const h = S.H[p.h], L = [], add = (t, v) => { v = Math.round(v); if (v) L.push([t, v]); }; if (!h || h.head === p.id) return { v: 100, why: [['가주', 100]] };
    add('바탕', 47 + (p.kin ? 6 : 0)); add('가주의 정치와 통솔', (R.head(S, h.id).st.p + R.head(S, h.id).st.t - 110) / 6); add('가문의 명망', (h.pre - 50) / 5);
    const F = R.fiefsOf(S, p.id).filter(f => f.h === h.id);
    if (F.length) {
      const c = p.c || { tax: 0.3, lev: 1, her: false };
      add(`세공 ${Math.round(c.tax * 100)}%`, (0.25 - c.tax) * 90); add(R.LEV[c.lev].nm, R.LEV[c.lev].l); add(c.her ? '세습을 약속받음' : '세습 약속 없음', c.her ? 9 : -5);
      if (F.length >= 2) add(`영지 ${F.length}곳을 쥔 야심`, -(p.amb - 40) / 9 * (F.length - 1)); { const sh = F.reduce((s, f) => s + f.gar, 0) / Math.max(1, S.F.reduce((s, f) => s + (f.h === h.id ? f.gar : 0), 0)); const ds = Math.max(...F.map(f => R.dist(h.seat, f.id))); if (ds > 6) add('본거지에서 먼 땅', -Math.min(16, (ds - 6) * 1.3)); add(`가문 병력의 ${Math.round(sh * 100)}%를 쥠`, -sh * p.amb * 0.75); }
      if (h.laws.includes('her')) add('법도: 세습 보장', 8); if (h.laws.includes('cen')) add('법도: 직할 강화', -8);
      const tr = h.tr.vas || 0; add('가풍', tr); const away = S.A.find(a => a.vas === p.id); if (away) { const d = S.t - away.t0; if (d > 90) add('긴 출진', -Math.min(18, (d - 90) / 12)); }
      if (F.some(f => f.occ)) add('영지를 잃음', -10); { const n = lands(S, h.id).length; if (n > 9 && !h.crown) add('커진 가문에서 제 몫을 따짐', -Math.min(16, (n - 9) * 0.9) * clamp((p.amb - 25) / 40, 0, 1.4)); }
    } else { if (p.mer > 20 && !p.post && p.gov == null && !p.off && !p.kin) add('공에 견줘 자리가 없음', -Math.min(14, p.mer / 6)); if (h.laws.includes('mer')) add('법도: 능력 등용', 4); }
    { const c = R.cbLoy(S, h.id); if (c) add(c < 0 ? '명분 없는 싸움에 끌려감' : '떳떳한 싸움', c); } if (p.post) add('가문의 요직', 7); if (p.gov != null) add('수령 자리', 3); if (p.off) add('조정 관직', 9);
    const ins = R.postP(S, h.id, 'ins'); if (ins) add('감찰의 눈', 3);
    const sat = h.sat[p.fac]; add(`${R.FAC[p.fac].nm}의 형편`, (sat - 50) / 6); if (h.gold < 0) add('녹봉이 밀림', -14); if (h.wear > 50) add('오랜 싸움에 지침', -(h.wear - 50) / 5);
    if (F.length || p.post) { const w = p.sp != null && S.P[p.sp]; if (w && w.kin && !w.dead && !p.kin) add('가주 집안의 사위', 10); let fv = 0; for (const k in h.fd || {}) if (h.fd[k].v > fv) { const [a, b] = k.split('|'); if (+a === p.id || +b === p.id) fv = h.fd[k].v; } if (fv > 35) add('앙금 진 이와 한 가문', -(fv - 30) / 8); }
    if (R.head(S, h.id).age < 16) add('어린 가주', -8);
    for (const m of p.m) add(m.k, m.v);
    return { v: clamp(Math.round(L.reduce((s, z) => s + z[1], 0)), 0, 100), why: L };
  };
  R.postP = (S, h, k) => people(S, h).find(p => p.post === k && !p.cap) || null;
  R.postV = (S, h, k) => { const p = R.postP(S, h, k); return p ? p.st[R.POST[k].s] : 0; };
  // 파벌의 형편과 까닭
  R.facCalc = (S, hid) => {
    const h = S.H[hid], P = people(S, hid), o = { mu: [['바탕', 50]], mun: [['바탕', 50]], jong: [['바탕', 50]] }, F = lands(S, hid), war = R.warsOf(S, hid).length;
    const add = (k, t, v) => { v = Math.round(v); if (v) o[k].push([t, v]); };
    add('mu', war ? '싸움터가 열림' : '', war ? 9 : 0); if (!war) add('mu', '싸움이 없음', -Math.min(12, (S.t - (h.lw || 0)) / 90)); add('mun', '싸움', war ? -7 : 5);
    const lv = k => F.reduce((s, f) => s + (f.b[k] || 0), 0); add('mu', '군영과 성벽', Math.min(12, (lv('bar') + lv('wal')) * 1.5 - 4)); add('mun', '서원', Math.min(12, lv('sch') * 3 - 4));
    const D = F.filter(f => f.hold == null), tx = D.length ? D.reduce((s, f) => s + f.tax, 0) / D.length : 1; add('mun', '직할지의 세금', (1 - tx) * 12);
    for (const k in R.POST) { const p = P.find(q => q.post === k); if (p) add(p.fac, `${R.POST[k].nm} 자리`, k === 'adm' || k === 'gen' ? 6 : 4); if (p && p.kin && p.fac !== 'jong') add('jong', `한집안이 ${R.POST[k].nm}`, 2); }
    const vs = F.filter(f => f.hold != null), kv = vs.filter(f => S.P[f.hold].kin).length; if (F.length > 2) add('jong', '한집안이 받은 영지', (F.length ? kv / F.length : 0) * 50 - 8);
    for (const p of P) if (p.off) add('mun', R.offNm(p.off), 4);
    for (const l of h.laws) for (const k in R.LAW[l].f) add(k, `법도: ${R.LAW[l].nm}`, R.LAW[l].f[k]);
    return o;
  };
  R.facW = (S, hid) => { const w = { mu: 0, mun: 0, jong: 0 }; for (const p of people(S, hid)) if (p.id !== S.H[hid].head) w[p.fac] += 1 + (p.post ? 2 : 0) + R.fiefsOf(S, p.id).length * 2; const s = w.mu + w.mun + w.jong || 1; for (const k in w) w[k] = Math.round(w[k] / s * 100); return w; };

  /* ---- 영지 ---- */
  R.limit = (S, hid) => { const h = S.H[hid], p = R.head(S, hid); return h.crown ? 8 : 2 + (p.st.p >= 55 ? 1 : 0) + (p.st.p >= 80 ? 1 : 0) + (R.postV(S, hid, 'adm') >= 60 ? 1 : 0) + (h.laws.includes('cen') ? 2 : 0); };
  R.eff = (S, hid) => { const n = R.direct(S, hid).length, l = R.limit(S, hid); return n > l ? Math.max(0.5, 1 - 0.08 * (n - l)) : 1; };
  R.slots = f => W.F[f.id].size + 2;
  R.comOf = f => { const w = W.F[f.id]; return W.D.prov[w.prov].com + w.size * 4 + (f.b.mkt || 0) * 12 + (f.b.prt || 0) * 18; };
  R.farmCap = f => 62 + (f.b.irr || 0) * 12;
  R.garCap = (S, f) => { const h = S.H[f.h], p = f.hold != null ? S.P[f.hold] : null; return Math.round(f.pop * 0.028 * (1 + 0.2 * (f.b.bar || 0)) * (h.laws.includes('sol') ? 0.85 : 1) * (p && p.c ? R.LEV[p.c.lev].k : 1)); };
  const mf = f => 0.6 + 0.4 * f.min / 60;
  // 한 달 돈: 까닭까지 돌려준다
  R.goldOf = (S, f) => {
    const h = S.H[f.h], L = []; const base = f.pop / 1000 * R.comOf(f) / 50 * 0.95 * mf(f) * (1 - f.dev * 0.7); L.push(['장사와 공물', base]);
    const vas = f.hold != null, tax = vas ? 1.05 : R.TAX[f.tax].g; let v = base * tax; if (tax !== 1) L.push([vas ? '봉신이 직접 돌봄' : `세금 ${R.TAX[f.tax].nm}`, v - base]);
    const m = (t, k) => { if (Math.abs(k) > 1e-4) { L.push([t, v * k]); v *= 1 + k; } };
    m('가풍', h.tr.com || 0); if (h.laws.includes('mar')) m('법도: 장시 장려', 0.15);
    if (!vas) { const g = f.gov != null && S.P[f.gov]; m(g ? `수령 ${g.nm}` : '수령 없음', g ? (g.st.p - 50) / 250 : -0.1); m('직할 한도 넘침', R.eff(S, f.h) - 1); m('재무', R.postV(S, f.h, 'fin') / 900); }
    if (R.offH(S, 'fin') === f.h) m('호조판서', 0.08); if (R.offH(S, 'g:' + W.F[f.id].prov) === f.h) m(`${W.D.prov[W.F[f.id].prov].nm} 관찰사`, 0.1);
    const sp = W.F[f.id].sp, lv = f.b.spc || 0; if (lv && sp) { const g = { silver: 22, ginseng: 16, salt: 12, trade: 20, cloth: 13, paper: 8 }[sp]; if (g) { L.push([R.SP[sp][0], g * lv]); v += g * lv; } }
    if (vas) { const c = S.P[f.hold].c, r = v * c.tax; L.push([`봉신의 몫 ${Math.round((1 - c.tax) * 100)}%`, r - v]); return { v: r, all: v, why: L }; }
    const fix = (f.b.gra || 0) * 6 + (f.b.sta || 0) * 5; if (fix) L.push(['창고와 역참 유지', -fix]); return { v: v - fix, all: v, why: L };
  };
  // 한 해 군량 (가을 7, 보리 3)
  R.foodOf = (S, f) => {
    const h = S.H[f.h], w = W.F[f.id], L = []; let v = f.pop * 0.17 * w.fert * f.farm / 60; L.push(['논밭', v]); const m = (t, k) => { if (Math.abs(k) > 1e-4) { L.push([t, v * k]); v *= 1 + k; } };
    m('민심', mf(f) - 1); m('황폐', -f.dev * 0.8); m('가풍', h.tr.farm || 0); if (f.abs > 0.02) m('농번기에 나간 장정', -f.abs * 0.5); m('서원전', -(f.b.sch || 0) * 0.03);
    if (h.laws.includes('mar')) m('법도: 장시 장려', -0.06); if (h.laws.includes('len')) m('법도: 진휼', -0.08);
    if (f.hold == null) { m(`세금 ${R.TAX[f.tax].nm}`, R.TAX[f.tax].g - 1); m('직할 한도 넘침', R.eff(S, f.h) - 1); return { v, all: v, why: L }; }
    const c = S.P[f.hold].c, r = v * c.tax; L.push([`봉신의 몫 ${Math.round((1 - c.tax) * 100)}%`, r - v]); return { v: r, all: v, why: L };
  };
  R.minCalc = (S, f) => {
    const h = S.H[f.h], L = [['바탕', 54]], add = (t, v) => { v = Math.round(v); if (v) L.push([t, v]); }; const g = f.hold != null ? S.P[f.hold] : f.gov != null ? S.P[f.gov] : null;
    if (f.hold == null) add(`세금 ${R.TAX[f.tax].nm}`, R.TAX[f.tax].m); else add('봉신의 다스림', 3); add(g ? `${g.nm}의 정치` : '수령 없음', g ? (g.st.p - 50) / 5 : -6);
    add('서원', (f.b.sch || 0) * 4); add('성벽 부역', -(f.b.wal || 0) * 4); if (f.q) add('건설 부역', -3); add('황폐', -f.dev * 40); add('치안', (f.ord - 50) / 6); if (f.occ) add('점령당함', -18);
    if (f.abs > 0.05) add('농번기에 나간 장정', -f.abs * 16); add('가풍', h.tr.min || 0); if (h.laws.includes('len')) add('법도: 진휼', 8); if (h.laws.includes('str')) add('법도: 엄벌', -7);
    if (f.un) add('조정의 추인을 받지 못한 땅', -8); if (f.hold == null) add('직할 한도 넘침', (R.eff(S, f.h) - 1) * 40); if (h.wear > 40) add('오랜 싸움', -(h.wear - 40) / 4);
    return { v: clamp(L.reduce((s, z) => s + z[1], 0), 0, 100), why: L };
  };
  R.mixOf = (S, f) => { const w = W.F[f.id], h = S.H[f.h], lv = f.b.spc || 0; const cav = clamp(W.D.prov[w.prov].cav + (h.tr.cav || 0) + (w.sp === 'horse' ? 0.05 + lv * 0.12 : 0), 0.02, 0.6), sw = 0.08 + (h.tr.iron || 0) + (w.sp === 'iron' ? 0.04 + lv * 0.12 : 0), kei = w.hill ? 0.14 : 0.06, r = 1 - cav - sw - kei; return { bow: r * 0.46, spear: r * 0.54, cav, sword: sw, kei }; };
  R.wallOf = (S, f) => 1.6 + (f.b.wal || 0) * 0.75 + (W.F[f.id].hill ? 0.6 : 0) + (W.F[f.id].size - 1) * 0.3 + (S.H[f.h].tr.def ? 0.4 : 0) + (S.H[f.h].tr.wall || 0);
  R.storeOf = f => 70 + (f.b.gra || 0) * 40;
  R.fval = f => 4 + W.F[f.id].size * 3 + f.pop / 25000;

  /* ---- 새 판 ---- */
  R.newGame = (w, opt) => {
    R.use(w); const D = w.D, S = { v: 1, t: 0, rs: (opt.seed || 1) | 0, pl: opt.player || null, diff: opt.diff == null ? 1 : opt.diff, H: {}, F: [], P: {}, A: [], B: [], T: [], wars: [], env: [], ret: [], pend: [], log: [], rel: {}, names: {}, np: 1, na: 1, nb: 1, nw: 1, nd: 1, price: 6, hist: [], over: null };
    for (const f of w.F) S.F.push({ id: f.id, h: null, hold: null, gov: null, occ: null, pop: Math.round(f.pop0 * (0.9 + rnd(S) * 0.2)), farm: 48 + Math.round(rnd(S) * 12), min: 56, ord: 52, tax: 1, dev: 0, abs: 0, b: {}, q: null, gar: 0, sg: null, un: false });
    const mk = (id, o) => { S.H[id] = { id, nm: o.nm, kj: o.kj, c: o.c, crown: !!o.crown, minor: !!o.minor, tr: o.tr || {}, seat: w.by[o.seat].id, home: w.by[o.seat].id, gold: o.gold, food: o.food, pre: 50, inf: 20, wear: 0, over: null, laws: [], sat: { mu: 50, mun: 50, jong: 50 }, claims: [], head: null, heir: null, dead: false, lw: 0, lawT: -999, d: o.d || '' }; return S.H[id]; };
    for (const o of D.houses) {
      const h = mk(o.id, { ...o, gold: 420 + o.lands.length * 60, food: 0 }); const sur = o.crown ? '왕' : o.nm, hd = mkP(S, { sur, h: o.id, kin: true, lv: 13, age: 34 + Math.round(rnd(S) * 16) }); hd.loy = 100; h.head = hd.id;
      const kin = [0, 1, 2].map(i => mkP(S, { sur, h: o.id, kin: true, lv: 5, age: i ? hd.age - 6 + Math.round(rnd(S) * 8) : 19 + Math.round(rnd(S) * 5) })); h.heir = kin[0].id;
      const ret = Array.from({ length: 5 + o.lands.length }, () => mkP(S, { sur: pick(S, D.sur), h: o.id, lv: 6 }));
      for (const nm of o.lands) { const f = S.F[w.by[nm].id]; f.h = o.id; if (nm === o.seat) { f.b.wal = 1; f.b.mkt = 1; f.min = 62; } }
      // 자리 맞추기: 정치 좋은 사람이 수령, 먼 영지는 처음부터 봉신에게
      const pool = kin.slice(1).concat(ret).sort((a, b) => R.score(b) - R.score(a)), far = o.lands.slice(1).reverse(), nv = o.crown ? 0 : o.id === 'janggok' ? 4 : Math.max(1, o.lands.length - 3);
      for (let i = 0; i < nv; i++) { const p = pool.splice(pool.findIndex(q => i === 0 ? q.kin : true), 1)[0] || pool.shift(); enf(S, p, S.F[w.by[far[i]].id], { tax: 0.3, lev: 1, her: false }); }
      const best = k => pool.filter(p => !p.post && p.gov == null).sort((a, b) => b.st[k] - a.st[k])[0];
      for (const k of ['gen', 'adm', 'stg', 'fin']) { const p = best(R.POST[k].s); if (p) p.post = k; }
      for (const f of R.direct(S, o.id)) if (f.id !== h.seat) { const p = best('p'); if (p) { p.gov = f.id; f.gov = p.id; } } S.F[h.seat].gov = h.head;
      if (o.crown) { h.pre = 70; h.gold = 900; }
    }
    D.minors.forEach(([nm, c, kj], i) => { const id = 'm' + i, h = mk(id, { nm: nm + ' 토호', kj, c, seat: nm, minor: true, gold: 260, food: 0 }), sur = pick(S, D.sur), hd = mkP(S, { sur, h: id, kin: true, lv: 6, age: 40 }); h.head = hd.id; hd.loy = 100; const k = mkP(S, { sur, h: id, kin: true, lv: 0, age: 22 }); h.heir = k.id; for (let j = 0; j < 2; j++) mkP(S, { sur: pick(S, D.sur), h: id, lv: 2 }); const f = S.F[w.by[nm].id]; f.h = id; f.b.wal = 1; f.gov = h.head; });
    for (const f of S.F) { f.gar = Math.round(R.garCap(S, f) * 0.85); if (!f.h) throw new Error('주인 없는 영지 ' + w.F[f.id].nm); }
    for (const h of R.houses(S)) h.food = Math.round(lands(S, h.id).reduce((s, f) => s + R.foodOf(S, f).v, 0) * 0.65);
    for (const a in D.claims) S.H[a].claims = D.claims[a].map(n => w.by[n].id);
    for (const [a, b, v] of D.grudges) S.rel[R.rk(a, b)] = { b: v, m: [] };
    for (let i = 0; i < 14; i++) freeman(S);
    R.courtInit(S); const op = S.pl && S.H[S.pl]; if (op) op.gold = Math.round(op.gold * R.DIFF[S.diff].inc);
    R.kinInit(S); S.rank0 = R.rank(S); return S;
  };
  function freeman(S) { const p = mkP(S, { sur: pick(S, W.D.sur), lv: rnd(S) < 0.2 ? 14 : 3 }); p.at = Math.floor(rnd(S) * W.F.length); return p; }
  R.freemen = S => Object.values(S.P).filter(p => !p.h && !p.dead && !p.hid);

  /* ---- 분봉 ---- */
  function enf(S, p, f, c) { if (f.gov != null && S.P[f.gov]) S.P[f.gov].gov = null; if (p.gov != null) { S.F[p.gov].gov = null; p.gov = null; } f.gov = null; f.hold = p.id; p.c = p.c && R.fiefsOf(S, p.id).length > 1 && !c ? p.c : c; }
  R.enfWhy = (S, p, f, c) => { const o = [], F = R.fiefsOf(S, p.id); if (p.cap) return '포로입니다'; if (p.off) return '조정에 나가 있습니다'; if (p.id === S.H[f.h].head) return '가주의 직할지입니다'; if (f.id === S.H[f.h].seat) return '본거지는 나눠 줄 수 없습니다'; if (f.occ) return '점령당한 영지입니다'; if (f.sg) return '포위당한 영지입니다'; if (F.length >= 4) return '한 사람에게 네 곳이 넘게 줄 수 없습니다'; return o.join(''); };
  R.act = {};
  const A = R.act;
  A.enfeoff = (S, pid, fid, c) => { const p = S.P[pid], f = S.F[fid], w = R.enfWhy(S, p, f, c); if (w) return w; if (f.hold === pid) { p.c = { ...c }; return null; } const old = f.hold != null ? S.P[f.hold] : null; if (old) return '이미 봉신의 땅입니다. 전봉이나 개역을 먼저 하십시오'; const first = !R.fiefsOf(S, pid).length;
    enf(S, p, f, { ...c }); mood(p, first ? '영지를 받은 은혜' : '영지를 더 받음', first ? 20 : 12, 0.5); p.loy = Math.min(100, p.loy + 10); p.mer = Math.max(0, p.mer - 30);
    for (const q of people(S, f.h)) if (q !== p && q.mer > p.mer + 20 && !R.fiefsOf(S, q.id).length && q.id !== S.H[f.h].head) mood(q, '공이 적은 이가 영지를 받음', -6, 0.5);
    R.log(S, 'fief', `${S.H[f.h].nm}: ${p.nm}에게 ${R.nmF(fid)} 영지를 내림 (세공 ${Math.round(c.tax * 100)}%, ${R.LEV[c.lev].nm}${c.her ? ', 세습' : ''})`, { h: [f.h], f: fid }); return null; };
  A.contract = (S, pid, c) => { const p = S.P[pid], o = p.c; if (!o) return '봉신이 아닙니다'; if (S.t - (p.ct || -999) < 180) return '계약은 여섯 달에 한 번만 고칩니다'; const worse = (c.tax - o.tax) * 60 + (c.lev - o.lev) * 6 + (o.her && !c.her ? 14 : 0); if (Math.abs(worse) < 0.01 && o.her === c.her) return '바뀐 것이 없습니다'; p.c = { ...c }; p.ct = S.t; if (worse > 0) mood(p, '계약이 나빠짐', -worse, 0.8); else mood(p, '계약을 고쳐 줌', Math.min(10, -worse), 1); return null; };
  // 전봉: 봉신을 다른 영지로 옮긴다
  A.transfer = (S, pid, from, to) => { const p = S.P[pid], a = S.F[from], b = S.F[to]; if (a.hold !== pid) return '그 봉신의 땅이 아닙니다'; if (b.h !== a.h) return '우리 영지가 아닙니다'; if (b.hold != null) return '옮길 곳에 이미 봉신이 있습니다'; const w = R.enfWhy(S, p, b); if (w) return w; const dv = R.fval(b) - R.fval(a), k = S.H[a.h].laws.includes('her') ? 2 : 1; a.hold = null; enf(S, p, b); mood(p, `${R.nmF(from)}에서 옮겨짐`, dv > 2 ? -4 * k : -16 * k, 0.6); for (const q of R.vassals(S, a.h)) if (q !== p) mood(q, '남의 전봉을 봄', -3 * k, 1); a.ord = Math.max(20, a.ord - 10); R.log(S, 'fief', `${S.H[a.h].nm}: ${p.nm}의 봉토를 ${R.nmF(from)}에서 ${R.nmF(to)}(으)로 옮김`, { h: [a.h], f: to }); return null; };
  // 개역: 영지를 거둔다. 충성이 낮으면 맞선다
  A.revoke = (S, fid) => { const f = S.F[fid], p = S.P[f.hold]; if (!p) return '봉신이 없습니다'; const h = S.H[f.h], k = h.laws.includes('her') ? 2 : 1, guilty = p.guilt > S.t; if (!guilty) { const res = 40 + p.amb * 0.35 - p.loy * 0.75 - (f.gar < 400 ? 25 : 0); if (rnd(S) * 100 < res) { R.log(S, 'fief', `${p.nm}이(가) 영지를 내놓지 않고 맞섬`, { h: [f.h], f: fid, big: R.mine(S, f.h) }); R.revolt(S, h.id, [p], '개역에 맞섬'); return null; } }
    f.hold = null; if (!R.fiefsOf(S, p.id).length) p.c = null; mood(p, '영지를 빼앗김', guilty ? -15 : -35, 0.4); for (const q of R.vassals(S, f.h)) mood(q, '남의 개역을 봄', (guilty ? -2 : -8) * k, 0.8); if (!guilty) h.pre = Math.max(0, h.pre - 3 * k); R.log(S, 'fief', `${h.nm}: ${p.nm}의 ${R.nmF(fid)} 영지를 거둠`, { h: [f.h], f: fid }); return null; };
  A.gift = (S, pid, g) => { const p = S.P[pid], h = S.H[p.h]; if (h.gold < g) return '돈이 모자랍니다'; if (S.t - (p.gt || -999) < 60) return '하사는 두 달에 한 번입니다'; h.gold -= g; p.gt = S.t; mood(p, '하사품', Math.min(14, g / 12), 1.6); return null; };
  A.gov = (S, fid, pid) => { const f = S.F[fid]; if (f.hold != null) return '봉신의 영지입니다'; if (pid != null) { const p = S.P[pid], b = p.cap || p.off; if (b) return '맡길 수 없는 사람입니다'; if (R.fiefsOf(S, pid).length) return '봉신은 수령을 겸하지 못합니다'; if (p.gov != null) S.F[p.gov].gov = null; if (f.gov != null) S.P[f.gov].gov = null; p.gov = fid; f.gov = pid; } else { if (f.gov != null) S.P[f.gov].gov = null; f.gov = null; } return null; };
  A.post = (S, hid, k, pid) => { const old = people(S, hid).find(p => p.post === k); if (pid != null) { const p = S.P[pid]; if (p.cap || p.off) return '맡길 수 없는 사람입니다'; if (pid === S.H[hid].head) return '가주는 요직을 겸하지 않습니다'; if (old === p) return null; p.post = k; mood(p, '요직에 오름', 6, 1); } if (old) { delete old.post; mood(old, '요직에서 물러남', -8, 1); } return null; };
  A.law = (S, hid, k) => { const h = S.H[hid]; if (S.t - h.lawT < 180) return `법도는 반년에 한 번 고칩니다 (${Math.ceil(180 - S.t + h.lawT)}일 뒤)`; if (h.laws.includes(k)) h.laws = h.laws.filter(z => z !== k); else { if (h.laws.length >= 3) return '법도는 셋까지입니다'; if ((k === 'cen' && h.laws.includes('her')) || (k === 'her' && h.laws.includes('cen'))) return '직할 강화와 세습 보장은 함께 두지 못합니다'; h.laws.push(k); } h.lawT = S.t; R.log(S, 'house', `${h.nm}: 법도 「${R.LAW[k].nm}」 ${h.laws.includes(k) ? '시행' : '폐지'}`, { h: [hid] }); return null; };
  A.heir = (S, hid, pid) => { const h = S.H[hid], p = S.P[pid]; if (!p.kin || p.wed != null) return '한집안 사람만 후계가 됩니다'; if (p.cap) return '붙잡혀 있는 사람입니다'; const o = S.P[h.heir]; h.heir = null; const N = R.succOrder(S, hid)[0]; h.heir = pid; h.hset = true; if (p.age >= 16) p.hid = false; if (o && o !== p && !o.dead) mood(o, '후계에서 밀려남', -25, 0.3); if (N && N !== p && N !== o) mood(N, '차례를 건너뜀', -14, 0.4); return null; };
  A.recruit = (S, hid, pid) => { const h = S.H[hid], p = S.P[pid]; if (p.h) return '이미 섬기는 가문이 있습니다'; const c = R.hireCost(p); if (h.gold < c) return '돈이 모자랍니다'; h.gold -= c; p.h = hid; p.kin = false; p.hid = false; p.loy = 60; delete p.at; mood(p, '알아준 은혜', 8, 0.5); R.log(S, 'house', `${h.nm}: 재야의 ${p.nm}을(를) 맞아들임`, { h: [hid] }); return null; };
  R.hireCost = p => Math.round(40 + Math.max(0, R.score(p) - 150) * 1.4);
  A.tax = (S, fid, v) => { S.F[fid].tax = v; return null; };
  R.bldWhy = (S, f, k) => { const w = W.F[f.id], lv = f.b[k] || 0; if (f.q) return `${R.B[f.q.k].nm} 짓는 중`; if (lv >= 3) return '더 지을 수 없음'; if (k === 'prt' && !w.sea) return '바닷가 영지만'; if (k === 'spc' && !w.sp) return '특산이 나지 않음'; if (!lv && Object.keys(f.b).length >= R.slots(f)) return `자리 ${R.slots(f)}곳이 모두 참`; if (f.occ) return '점령당함'; return ''; };
  R.bldCost = (f, k) => Math.round(R.B[k].c * (1 + (f.b[k] || 0) * 0.7));
  R.bldDays = (S, f, k) => Math.round(R.B[k].t * (1 + (f.b[k] || 0) * 0.4) / (1 + R.postV(S, f.h, 'adm') / 250));
  A.build = (S, fid, k) => { const f = S.F[fid], h = S.H[f.h], w = R.bldWhy(S, f, k), c = R.bldCost(f, k); if (w) return w; if (f.hold != null) return '봉신의 영지는 봉신이 짓습니다'; if (h.gold < c) return `돈이 모자랍니다 (${c}냥)`; h.gold -= c; f.q = { k, t0: S.t, t1: S.t + R.bldDays(S, f, k) }; return null; };
  A.trade = (S, hid, n) => { const h = S.H[hid], p = S.price / 100; if (n > 0) { const c = n * p * 1.1; if (h.gold < c) return '돈이 모자랍니다'; h.gold -= c; h.food += n; S.price = Math.min(14, S.price * (1 + n / 90000)); } else { if (h.food < -n) return '군량이 모자랍니다'; h.food += n; h.gold += -n * p * 0.85; S.price = Math.max(3, S.price * (1 + n / 90000)); } return null; };

  /* ---- 가문의 살림 (한 달 셈) ---- */
  R.budget = (S, hid) => {
    const h = S.H[hid], G = [], add = (L, t, v) => { if (Math.abs(v) >= 0.5) L.push([t, v]); }; let d = 0, vs = 0, oc = 0, ug = 0, fg = 0; const X = [];
    for (const f of S.F) { if (f.h === hid && !f.occ) { const g = R.goldOf(S, f).v; if (f.hold == null) d += g; else vs += g; if (f.hold == null) { ug += f.gar * 0.026 * (1 + 0.1 * (f.b.bar || 0)); X.push(f); } } else if (f.occ === hid) oc += R.goldOf(S, f).all * 0.4; }
    let am = 0, af = 0; for (const a of S.A) if (a.h === hid) { am += a.men * (a.vas ? 0.015 : 0.055); af += R.eatOf(a); } const kk = h.laws.includes('sol') ? 1.25 : 1;
    const st = people(S, hid).filter(p => p.id !== h.head && !R.fiefsOf(S, p.id).length).reduce((s, p) => s + (p.kin ? 4 : 7), 0);
    add(G, '직할지', d); add(G, '봉신의 세공', vs); add(G, '점령지', oc); add(G, '녹봉', -st); add(G, '건물 돌보기', -X.reduce((s, f) => s + Object.values(f.b).reduce((q, l) => q + l, 0), 0) * 3.5); if (h.gold > 1500) add(G, '쌓인 재물의 씀씀이', -(h.gold - 1500) * 0.06); add(G, '주둔 병력', -ug * kk); add(G, '출진한 군사', -am * kk);
    for (const s of R.houses(S)) if (s.over === hid) add(G, `${s.nm}의 조공`, R.lands(S, s.id).reduce((q, f) => q + (f.occ ? 0 : R.goldOf(S, f).v), 0) * 0.15); if (h.over) add(G, `${S.H[h.over].nm}에 바치는 조공`, -(d + vs) * 0.15);
    for (const t of S.T) if (t.k === 'trade' && (t.a === hid || t.b === hid)) add(G, `${S.H[t.a === hid ? t.b : t.a].nm}와(과) 통상`, 10 + (h.tr.com ? 5 : 0) + R.lands(S, hid).reduce((q, f) => q + (f.b.prt || 0) * 3, 0));
    const inc = hid === S.pl ? R.DIFF[S.diff].inc : R.DIFF[S.diff].ai; let fd = 0; for (const f of X) fd += f.gar * 0.24 * (h.laws.includes('col') ? 0.6 : 1); let fish = 0, salt = 1; for (const f of R.lands(S, hid)) { if (W.F[f.id].sp === 'fish') fish += 160 * (f.b.spc || 0); if (W.F[f.id].sp === 'salt' && f.b.spc) salt = Math.max(0.8, salt - 0.05 * f.b.spc); }
    if (inc !== 1) { const p = G.filter(z => z[1] > 0).reduce((s, z) => s + z[1], 0); add(G, '난이도', p * (inc - 1)); }
    const FL = []; add(FL, '주둔 병력', -fd * salt); add(FL, '출진한 군사', -af * salt); add(FL, '어장', fish);
    return { gold: G.reduce((s, z) => s + z[1], 0), food: FL.reduce((s, z) => s + z[1], 0), G, L: FL, inc };
  };
  R.yearFood = (S, hid) => R.lands(S, hid).reduce((s, f) => s + (f.occ ? 0 : R.foodOf(S, f).v), 0) + S.F.reduce((s, f) => s + (f.occ === hid ? R.foodOf(S, f).all * 0.35 : 0), 0);

  function monthly(S) {
    const D = R.date(S.t), farm = R.farming(S.t);
    if (!S.kv) R.kinInit(S); if (D.m === 1) for (const p of Object.values(S.P)) if (!p.dead) { p.age++; if (p.pt) R.grow(p); }
    if (D.m === 9 && !S.wx9) { const r = gau(S); S.wx9 = clamp(1 + r * 0.28, 0.6, 1.3); } if (D.m === 1) S.wx9 = 0;
    const harv = D.m === 10 ? 0.7 : D.m === 7 ? 0.3 : 0;
    for (const h of R.houses(S)) {
      const b = R.budget(S, h.id); h.gold += b.gold; h.food += b.food;
      if (harv) { const wv = D.m === 10 ? S.wx9 || 1 : 1; let y = 0; for (const f of S.F) { if (f.h === h.id && !f.occ) y += R.foodOf(S, f).v * (wv < 1 ? 1 - (1 - wv) * (f.b.gra ? 0.5 : 1) : wv); else if (f.occ === h.id) y += R.foodOf(S, f).all * 0.35; } h.food += y * harv * b.inc; if (h.id === S.pl) R.log(S, 'econ', `${D.m === 10 ? '가을걷이' : '보리걷이'}: 군량 ${Math.round(y * harv * b.inc).toLocaleString()}석${D.m === 10 ? (wv < 0.85 ? ' (흉년)' : wv > 1.13 ? ' (풍년)' : '') : ''}`, { h: [h.id], big: wv < 0.8 }); }
      const cap = R.yearFood(S, h.id) * 1.1 + 5000; if (h.food > cap) h.food = cap;
      if (h.food < 0) { const sh = -h.food; h.food = 0; for (const a of R.armies(S, h.id)) a.mor = Math.max(10, a.mor - 12); for (const f of R.lands(S, h.id)) { f.gar = Math.round(f.gar * 0.93); f.min = Math.max(0, f.min - 3); } if (h.id === S.pl) R.log(S, 'econ', `군량이 바닥나 병졸이 흩어집니다 (모자람 ${Math.round(sh)}석)`, { h: [h.id], big: true, chain: R.foodChain(S, h.id) }); }
      h.wear = clamp(h.wear + (R.warsOf(S, h.id).length ? 1.6 : -5), 0, 100); h.pre = clamp(h.pre + (50 - h.pre) * 0.01, 0, 100);
      let inf = 1 + (h.pre - 40) / 25 + (h.tr.inf ? h.tr.inf * 6 : 0); for (const f of R.lands(S, h.id)) inf += (f.b.sch || 0) * 0.5 + (W.F[f.id].sp === 'paper' ? 0.6 * (f.b.spc || 0) : 0); for (const p of people(S, h.id)) if (p.off) inf += R.offInf(p.off) * (0.6 + p.st.i / 150); h.infm = inf - h.inf * 0.03; h.inf = Math.max(0, h.inf + h.infm);
      const fc = R.facCalc(S, h.id); for (const k in fc) h.sat[k] += (clamp(fc[k].reduce((s, z) => s + z[1], 0), 0, 100) - h.sat[k]) * 0.2;
    }
    for (const f of S.F) {
      const h = S.H[f.h], cap = R.garCap(S, f), away = S.A.reduce((s, a) => s + (a.home === f.id ? a.men : 0), 0);
      if (farm) f.abs = f.abs * 0.8 + 0.2 * (h.laws.includes('sol') ? 0 : clamp(away / Math.max(1, cap + away), 0, 1)); else if (D.m === 11) f.abs = 0;
      f.min += (R.minCalc(S, f).v - f.min) * 0.18; const g = f.hold != null ? S.P[f.hold] : f.gov != null ? S.P[f.gov] : null;
      const ot = 34 + clamp(f.gar / f.pop * 700, 0, 24) + (g ? g.st.t / 7 : 0) + (h.laws.includes('str') ? 12 : 0) - (f.b.mkt || 0) * 4 + (f.min - 50) / 5; f.ord = clamp(f.ord + (ot - f.ord) * 0.2, 0, 100);
      f.farm = clamp(f.farm + (g ? 0.15 + g.st.p / 220 : 0.1), 0, R.farmCap(f)); f.pop = Math.round(f.pop * (1 + (f.min - 42) / 14000 - f.dev * 0.006)); f.dev = Math.max(0, f.dev - 0.03);
      if (!f.sg && !f.occ) { const want = cap - away, gv = R.postV(S, f.h, 'gen'); if (f.gar < want) { let n = Math.min(want - f.gar, cap * (0.07 + 0.03 * (f.b.bar || 0)) * (0.8 + gv / 250) * (h.laws.includes('col') ? 0.7 : 1)); if (f.hold == null) { n = Math.min(n, Math.max(0, h.gold) / 0.03); h.gold -= n * 0.03; } f.gar = Math.round(f.gar + n); } else if (f.gar > cap * 1.15) f.gar = Math.round(f.gar * 0.97); }
      if (f.hold != null) vasBuild(S, f);
      if (f.min < 26 && f.ord < 45 && rnd(S) < 0.12) { const n = Math.round(f.gar * 0.18); f.gar -= n; f.dev = Math.min(0.8, f.dev + 0.15); f.pop = Math.round(f.pop * 0.98); f.min += 14; R.log(S, 'econ', `${W.F[f.id].nm}에서 민란이 일어남`, { h: [f.h], f: f.id, big: R.mine(S, f.h), chain: R.minCalc(S, f).why.filter(z => z[1] < 0).sort((a, b) => a[1] - b[1]).slice(0, 4).map(z => `${z[0]} ${z[1]}`) }); }
    }
    for (const p of Object.values(S.P)) if (p.h && !p.dead) { const o = R.loyCalc(S, p); p.loy += (o.v - p.loy) * 0.16; for (const m of p.m) m.v = Math.abs(m.v) <= m.d ? 0 : m.v - Math.sign(m.v) * m.d; p.m = p.m.filter(m => m.v); if (R.fiefsOf(S, p.id).length) p.gold += R.fiefsOf(S, p.id).reduce((s, f) => s + (f.occ ? 0 : R.goldOf(S, f).all * (1 - p.c.tax) - f.gar * 0.026), 0); }
    mortal(S); R.relMonthly(S); R.kinMonthly(S); R.houseMonthly(S); R.grandMonthly(S); S.price += (6 - S.price) * 0.12 + gau(S) * 0.25; S.price = clamp(S.price + (S.wx9 && S.wx9 < 0.85 ? 0.8 : 0), 3, 14);
    if (D.m === 1) for (let i = 0; i < 5; i++) freeman(S);
    if (D.m % 3 === 0) { const rk = R.rank(S); S.hist.push({ t: S.t, r: rk.slice(0, 14).map(z => [z.h, Math.round(z.v), z.n]) }); if (S.hist.length > 100) S.hist.shift(); }
  }
  R.foodChain = (S, hid) => { const b = R.budget(S, hid), L = [`한 달 소모 ${Math.round(-b.food).toLocaleString()}석`]; const lost = S.F.filter(f => f.h === hid && f.occ).map(f => R.nmF(f.id)); if (lost.length) L.push(`${lost.join('·')} 점령당함`); const ab = R.lands(S, hid).filter(f => f.abs > 0.2); if (ab.length) L.push(`농번기 출진으로 ${ab.map(f => R.nmF(f.id)).slice(0, 3).join('·')} 소출 줄음`); if (S.wx9 && S.wx9 < 0.85) L.push('흉년'); return L; };
  function vasBuild(S, f) { const p = S.P[f.hold]; if (f.q || p.gold < 260 || f.occ) return; const ks = { bar: p.fac === 'mu' ? 3 : 1, wal: p.per === 'cautious' ? 3 : 1, irr: 2, mkt: 2, sch: p.fac === 'mun' ? 3 : 0.5, prt: W.F[f.id].sea ? 2 : 0, spc: W.F[f.id].sp ? 3 : 0 }; let b = null, bv = 0; for (const k in ks) { if (R.bldWhy(S, f, k) || R.bldCost(f, k) > p.gold) continue; const v = ks[k] * (0.5 + rnd(S)); if (v > bv) { bv = v; b = k; } } if (b) { p.gold -= R.bldCost(f, b); f.q = { k: b, t0: S.t, t1: S.t + R.B[b].t * 1.3 }; } }
  /* ---- 나이와 후계 ---- */
  function mortal(S) { for (const p of Object.values(S.P)) { if (p.dead) continue; const r = p.age < 45 ? 0.0004 : p.age < 58 ? 0.0018 : p.age < 68 ? 0.006 : 0.016; if (rnd(S) < r) R.die(S, p, '병으로'); } }
  R.die = (S, p, how) => {
    if (p.dead) return; p.dead = true; p.dt = S.t; const h = p.h && S.H[p.h]; R.offDeath(S, p); if (p.gov != null) { S.F[p.gov].gov = null; p.gov = null; } delete p.post; p.cap = null; const a = p.army && S.A.find(z => z.id === p.army); p.army = 0;
    if (a) { a.g = a.g.filter(x => x !== p.id); if (a.vas === p.id) a.vas = null; if (!a.g.length) { const n = R.freeLdr(S, a.h, 't'); if (n) R.setLdr(S, a, n); } }
    if (!h || h.dead) return; const F = R.fiefsOf(S, p.id), mine = R.mine(S, p.h);
    if (p.id === h.head) { R.succeed(S, h, p, how); return; }
    if (F.length) { if (p.c && p.c.her) { let s = R.kidsOf(S, p).find(q => !q.dead && !q.f && q.h === h.id && q.age >= 14 && !q.cap && !q.off); if (!s) { s = mkP(S, { sur: R.surOf(S, p), h: h.id, kin: p.kin, lv: 0, age: 20 }); s.fa = p.id; } s.hid = false; s.c = { ...p.c }; s.loy = 58; for (const f of F) f.hold = s.id; if (mine) R.log(S, 'fief', `${p.nm}이(가) ${how} 세상을 떠나 ${s.nm}이(가) ${F.map(f => R.nmF(f.id)).join('·')}을(를) 물려받음`, { h: [h.id], big: true }); } else { for (const f of F) f.hold = null; if (mine) R.log(S, 'fief', `${p.nm}이(가) ${how} 세상을 떠나 ${F.map(f => R.nmF(f.id)).join('·')} 영지가 가문으로 돌아옴`, { h: [h.id], big: true }); } } else if (mine && (!p.hid || p.kin)) R.log(S, 'house', `${p.nm}이(가) ${how} 세상을 떠남`, { h: [h.id] });
    if (h.heir === p.id) { h.hset = false; h.heir = null; const k = R.succOrder(S, h.id)[0]; h.heir = k ? k.id : null; }
  };
  /* ---- 순위와 승리 ---- */
  R.power = (S, hid) => { let n = 0; for (const f of S.F) if (ctrl(f) === hid) n += f.gar * 0.85; for (const a of S.A) if (a.h === hid) n += a.men * (0.6 + a.mor / 200); return n; };
  R.bloc = (S, hid) => R.houses(S).filter(h => h.id === hid || h.over === hid).map(h => h.id);
  R.blocPower = (S, hid) => R.bloc(S, hid).reduce((s, h) => s + R.power(S, h) * (h === hid ? 1 : 0.7), 0);
  R.rank = S => R.houses(S).map(h => { const F = lands(S, h.id), sub = R.houses(S).filter(o => o.over === h.id).reduce((s, o) => s + lands(S, o.id).length, 0); return { h: h.id, n: F.length, sub, v: F.length * 10 + sub * 5 + R.power(S, h.id) / 400 + h.pre * 0.4 + h.inf * 0.1 + Math.max(0, h.gold) / 100 }; }).sort((a, b) => b.v - a.v);
  R.GOAL = [
    { k: 'hegemon', nm: '패업', d: '가문과 종속 가문의 영지가 모두 40곳에 이르거나, 나라의 절반인 34곳을 두 해 동안 지킨다', p: (S, h) => { const n = R.bloc(S, h).reduce((s, x) => s + lands(S, x).length, 0); return [(S.H[h].half || 0) >= 720 ? Math.max(40, n) : n, 40]; } },
    { k: 'regent', nm: '섭정', d: '왕권이 50 아래일 때, 영의정과 다른 중앙 관직 둘을 쥔 채 한 해를 버틴다', p: (S, h) => [Math.min(360, Math.floor(S.H[h].reg || 0)), 360] },
    { k: 'league', nm: '맹주', d: '동맹·종속 가문까지 합쳐 50곳을 넘기고 싸움 없이 한 해를 보낸다', p: (S, h) => [Math.min(360, Math.floor(S.H[h].lea || 0)), 360] },
    { k: 'unify', nm: '통일', d: '온 나라의 영지가 한 가문과 그 종속 가문 아래에 들어온다', p: (S, h) => [R.bloc(S, h).reduce((s, x) => s + lands(S, x).length, 0), S.F.length] },
  ];
  R.YEARS = 20;
  // 결판이 난 뒤에도 이어 간다. 이룬 뜻은 다시 세지 않고, 햇수로 끊지 않는다
  R.goOn = S => { if (!S.over) return; (S.won = S.won || []).push(S.over.k); S.over = null; S.free = true; };
  function victory(S) {
    for (const h of R.houses(S)) { if (h.crown || h.minor) continue; const o = people(S, h.id).filter(p => p.off && !p.off.startsWith('g:')); const lead = o.some(p => p.off === 'chief') && o.length >= 3 && S.C.auth < 50; h.half = R.bloc(S, h.id).reduce((s, x) => s + lands(S, x).length, 0) >= 34 ? (h.half || 0) + 30 : 0; h.reg = lead ? (h.reg || 0) + 30 : 0; const al = new Set(R.bloc(S, h.id)); for (const t of S.T) if (t.k === 'ally' && (t.a === h.id || t.b === h.id)) al.add(t.a === h.id ? t.b : t.a); let n = 0; for (const f of S.F) if (al.has(f.h)) n++; h.lea = n >= 50 && !R.warsOf(S, h.id).length ? (h.lea || 0) + 30 : 0;
      for (const g of R.GOAL) { const [a, b] = g.p(S, h.id); if (a >= b && !h.over && !S.over && !(S.won || []).includes(g.k) && (h.id === S.pl || g.k === 'hegemon' || g.k === 'unify')) { S.over = { w: h.id, k: g.k, t: S.t }; R.log(S, 'big', `${h.nm} 가문이 ${g.nm}을(를) 이룸`, { h: [h.id], big: true }); } } }
    if (S.pl && S.H[S.pl].dead && !S.over && !(S.won || []).includes('fall')) S.over = { w: null, k: 'fall', t: S.t }; if (!S.over && S.pl && !S.free && R.date(S.t).y > R.YEARS) { const r = R.rank(S).filter(z => !S.H[z.h].crown); S.over = { w: r[0].h, k: 'time', t: S.t }; }
  }
  /* ---- 시계 ---- */
  R.DT = 0.25;
  R.step = S => {
    if (S.over && !S.cont) return; const d0 = Math.floor(S.t + 1e-6); S.t = Math.round((S.t + R.DT) * 4) / 4; R.warStep(S, R.DT); const d1 = Math.floor(S.t + 1e-6);
    if (d1 !== d0) { for (const f of S.F) if (f.q && S.t >= f.q.t1) { f.b[f.q.k] = (f.b[f.q.k] || 0) + 1; if (R.mine(S, f.h)) R.log(S, 'econ', `${R.nmF(f.id)}: ${R.B[f.q.k].nm} ${f.b[f.q.k]}단계 완공`, { h: [f.h], f: f.id }); f.q = null; } R.warDaily(S); R.dipDaily(S); R.grandDaily(S); R.courtDaily(S); R.houseDaily(S); if (R.aiDaily) R.aiDaily(S); if (R.date(S.t).d === 1) { monthly(S); if (R.aiMonthly) R.aiMonthly(S); if (!S.over) victory(S); const n = {}; for (const f of S.F) n[f.h] = (n[f.h] || 0) + 1; (S.flow = S.flow || []).push([d1, n]); if (S.flow.length > 600) S.flow = S.flow.filter((z, i, L) => i % 2 === 0 || i > L.length - 60); } for (const p of S.pend.slice()) if (p.t1 <= S.t) R.decide(S, p.id, R.pendOf(S, p).def); }
  };
})(RM);
