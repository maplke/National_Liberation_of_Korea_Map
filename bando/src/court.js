/* ===== court.js ===== */
/* 조정: 관직 상태 기계, 영향력, 청원 */
(R => {
  'use strict';
  const { clamp, rnd, mood } = R, A = R.act;
  // 상태마다 이름, 하는 일, 갈 수 있는 다음 상태와 그 조건
  R.OST = {
    vac: { nm: '공석', d: '자리가 비었다', dur: 10, next: [['nom', '열흘이 지나면 천거를 받는다']] },
    nom: { nm: '천거', d: '가문이 후보를 올린다', dur: 15, next: [['del', '후보가 있으면 심의로'], ['vac', '후보가 없으면 다시 비움']] },
    del: { nm: '심의', d: '후보마다 표를 모은다. 영향력을 얹을 수 있다', dur: 15, next: [['app', '표가 가장 많은 후보를 올림']] },
    app: { nm: '제수', d: '임금의 재가를 기다린다', dur: 5, next: [['hold', '재가'], ['nom', '왕권이 높고 미움받는 가문이면 물리침']] },
    hold: { nm: '재임', d: '관직의 효과가 난다', dur: 0, next: [['imp', '다른 가문이 탄핵을 올림'], ['vac', '임기가 차거나 사직·사망']] },
    imp: { nm: '탄핵', d: '상소를 살핀다. 효과가 멈춘다', dur: 10, next: [['inq', '죄목이 받아들여짐'], ['hold', '상소를 물리침']] },
    inq: { nm: '심문', d: '표를 모아 죄를 가른다', dur: 15, next: [['vac', '파직. 한 해 동안 벼슬길이 막힘'], ['hold', '유임. 탄핵한 가문이 이름을 잃음']] },
  };
  const all = () => R.W.D.offices.concat(R.W.D.govs.map(p => ({ id: 'g:' + p, nm: R.W.D.prov[p].nm + ' 관찰사', rk: 3, st: 'p', term: 720, inf: 0.6, pre: 0.1, eff: `${R.W.D.prov[p].nm} 안 우리 영지의 돈 +10%, 그 도의 땅을 칠 명분` })));
  let OL = null; R.offices = () => OL || (OL = all()); R.off = id => R.offices().find(o => o.id === id);
  R.offNm = id => R.off(id).nm; R.offInf = id => R.off(id).inf;
  R.offH = (S, id) => { const o = S.C && S.C.off[id]; return o && o.st === 'hold' ? o.h : null; };
  R.courtInit = S => { S.C = { auth: 58, off: {}, ed: [] }; for (const o of R.offices()) S.C.off[o.id] = { st: 'vac', t0: S.t, t1: S.t + 2 + Math.floor(rnd(S) * 40), p: null, h: null, cand: [], acc: null }; const pre = [['chief', 'hwangbo'], ['pers', 'crown'], ['cens', 'seomun'], ['g:PYEONGAN', 'seonu'], ['g:JEOLLA', 'namgung']]; for (const [k, h] of pre) if (S.H[h] && h !== S.pl) { const c = best(S, h, k); if (c) seat(S, k, c, h, 0.3 + rnd(S) * 0.4); } };
  const free = (S, p) => !p.dead && p.h && !p.off && !p.cap && !p.army && p.id !== S.H[p.h].head && !R.fiefsOf(S, p.id).length && !(p.ban > S.t);
  const best = (S, h, k) => { const s = R.off(k).st; return R.people(S, h).filter(p => free(S, p)).sort((a, b) => b.st[s] - a.st[s])[0]; };
  function seat(S, k, p, h, f) { const o = S.C.off[k], D = R.off(k); if (p.gov != null) { S.F[p.gov].gov = null; p.gov = null; } delete p.post; p.off = k; Object.assign(o, { st: 'hold', p: p.id, h, t0: S.t, t1: S.t + D.term * (f || 1), cand: [], acc: null }); mood(p, '벼슬에 오름', 8, 0.5); }
  const go = (S, k, st, x = {}) => Object.assign(S.C.off[k], { st, t0: S.t, t1: S.t + R.OST[st].dur }, x);
  const leave = (S, k) => { const o = S.C.off[k], p = o.p && S.P[o.p]; if (p) delete p.off; go(S, k, 'vac', { p: null, h: null, cand: [], acc: null }); };
  R.offDeath = (S, p) => { const k = p.off; if (k && S.C.off[k] && S.C.off[k].p === p.id) leave(S, k); delete p.off; for (const q of R.offices()) { const o = S.C.off[q.id]; o.cand = o.cand.filter(c => c.p !== p.id); } };
  // 후보의 표와 까닭
  R.candV = (S, k, c) => { const D = R.off(k), p = S.P[c.p], L = [], add = (t, v) => { v = Math.round(v); if (v) L.push([t, v]); }; add(`${({ t: '통솔', w: '무용', i: '지략', p: '정치' })[D.st]} ${p.st[D.st]}`, (p.st[D.st] - 40) * 0.8); add('얹은 영향력', c.v); add('임금의 눈', R.relOf(S, 'crown', c.h).v / 4); add('가문의 명망', (S.H[c.h].pre - 50) / 4); if (R.offH(S, 'pers') === c.h) add('이조판서', 15); if (R.offH(S, 'chief') === c.h) add('영의정의 두 표', 10); const n = R.offices().filter(o => S.C.off[o.id].h === c.h).length; add('이미 가진 벼슬', -7 * n); const pv = k.startsWith('g:') && k.slice(2); if (pv) add('그 도의 영지', Math.min(14, S.F.filter(f => f.h === c.h && R.W.F[f.id].prov === pv).length * 4)); return { v: L.reduce((s, z) => s + z[1], 0), why: L }; };
  A.nominate = (S, k, pid) => { const o = S.C.off[k], p = S.P[pid]; if (o.st !== 'nom') return '천거를 받는 때가 아닙니다'; if (!free(S, p)) return p.ban > S.t ? '파직된 뒤 벼슬길이 막혀 있습니다' : '가주·봉신·출진한 사람은 올릴 수 없습니다'; if (o.cand.some(c => c.h === p.h)) return '가문마다 한 사람입니다'; if (S.H[p.h].inf < 8) return '영향력이 모자랍니다 (8)'; S.H[p.h].inf -= 8; o.cand.push({ p: pid, h: p.h, v: 0 }); return null; };
  A.back = (S, k, h, n) => { const o = S.C.off[k], c = o.cand.find(z => z.h === h); if (o.st !== 'del' && o.st !== 'nom') return '심의 중이 아닙니다'; if (!c) return '우리 후보가 없습니다'; if (S.H[h].inf < n) return '영향력이 모자랍니다'; S.H[h].inf -= n; c.v += n; return null; };
  A.resign = (S, k) => { const o = S.C.off[k]; if (!o.p) return '맡은 사람이 없습니다'; leave(S, k); return null; };
  R.impCost = (S, h) => R.offH(S, 'cens') === h ? 15 : 30;
  A.impeach = (S, k, h) => { const o = S.C.off[k], c = R.impCost(S, h); if (o.st !== 'hold') return '재임 중인 사람만 탄핵합니다'; if (o.h === h) return '우리 가문 사람입니다'; if (o.sf > S.t) return '얼마 전 유임된 사람입니다'; if (S.H[h].inf < c) return `영향력이 모자랍니다 (${c})`; S.H[h].inf -= c; go(S, k, 'imp', { acc: { by: h, a: 0, d: 0 }, rest: o.t1 - S.t }); R.relAdd(S, h, o.h, '탄핵을 올림', -18, 0.6); R.log(S, 'court', `${S.H[h].nm}이(가) ${R.offNm(k)} ${S.P[o.p].nm}을(를) 탄핵함`, { h: [h, o.h], big: R.mine(S, h, o.h) }); return null; };
  A.lobby = (S, k, h, n, side) => { const o = S.C.off[k]; if (o.st !== 'imp' && o.st !== 'inq') return '심문 중이 아닙니다'; if (S.H[h].inf < n) return '영향력이 모자랍니다'; S.H[h].inf -= n; o.acc[side] += n; return null; };
  R.trialV = (S, k) => { const o = S.C.off[k], p = S.P[o.p], L = [], add = (t, v) => { v = Math.round(v); if (v) L.push([t, v]); }; add('올린 쪽의 영향력', o.acc.a); add('막는 쪽의 영향력', -o.acc.d); add('올린 가문을 보는 임금의 눈', R.relOf(S, 'crown', o.acc.by).v / 5); add('맡은 가문을 보는 임금의 눈', -R.relOf(S, 'crown', o.h).v / 5); add('맡은 가문의 나쁜 이름', (50 - S.H[o.h].pre) / 2); add('맡은 사람의 지략', -(p.st.i - 50) / 3); if (R.offH(S, 'cens') === o.h) add('대사헌', -15); return { v: L.reduce((s, z) => s + z[1], 0), why: L }; };
  /* ---- 청원 ---- */
  R.PET = {
    trib: { nm: '진상', d: '돈 200냥을 바쳐 임금의 마음과 영향력 14를 얻는다', c: () => 0, g: 200 },
    edict: { nm: '토벌령', d: '한 가문을 역적으로 몰아 모든 가문에게 칠 명분을 준다. 봉신들도 흔들린다', c: (S, h) => Math.round(110 * (R.offH(S, 'war') === h ? 0.6 : 1)), to: true },
    peace: { nm: '화의 주선', d: '조정이 나서 싸움을 지금 그대로 멈춘다', c: () => 80, war: true },
    recog: { nm: '영지 추인', d: '빼앗은 땅을 조정이 인정한다. 민심 벌이 없어진다', c: S => 12 * Math.max(1, S.F.filter(f => f.h === S.pl && f.un).length) },
    pardon: { nm: '사면', d: '우리에게 내린 토벌령을 거둔다', c: () => 90 },
  };
  R.petWhy = (S, h, k, x) => { const D = R.PET[k], H = S.H[h], c = D.c(S, h); if (S.F[S.H.crown.seat].occ || S.H.crown.dead) return '한양이 무너져 조정이 일을 보지 못합니다'; if (H.inf < c) return `영향력이 모자랍니다 (${c})`; if (D.g && H.gold < D.g) return '돈이 모자랍니다'; if (R.hostile(S, h, 'crown')) return '조정과 싸우는 중입니다'; if (k === 'edict') { if (!x) return '상대를 고르십시오'; if (S.C.ed.some(e => e.h === x)) return '이미 토벌령이 내렸습니다'; if (R.edictV(S, h, x).v < 0) return '임금이 허락하지 않습니다'; } if (k === 'peace') { const w = R.warsOf(S, h)[0]; if (!w) return '싸움이 없습니다'; if (S.C.auth < 40) return '왕권이 40 아래라 아무도 따르지 않습니다'; } if (k === 'recog' && !S.F.some(f => f.h === h && f.un)) return '추인받을 땅이 없습니다'; if (k === 'pardon' && !S.C.ed.some(e => e.h === h)) return '토벌령이 없습니다'; return ''; };
  R.edictV = (S, h, x) => { const L = [], add = (t, v) => { v = Math.round(v); if (v) L.push([t, v]); }, T = R.rank(S), n = S.F.filter(f => f.h === x).length; add('바탕', -12); add('우리를 보는 임금의 눈', R.relOf(S, 'crown', h).v / 2.5); add('상대를 보는 임금의 눈', -R.relOf(S, 'crown', x).v / 2.5); add('상대의 나쁜 이름', (50 - S.H[x].pre) / 1.5); if (n > 12) add('상대가 너무 큼', (n - 12) * 3); if (R.offH(S, 'war') === h) add('병조판서', 8); if (R.offH(S, 'chief') === x) add('상대가 영의정', -20); return { v: L.reduce((s, z) => s + z[1], 0), why: L }; };
  R.edict = (S, x, by) => { S.C.ed.push({ h: x, by, t1: S.t + 540 }); for (const p of R.vassals(S, x)) mood(p, '역적의 봉신', -12, 0.5); S.H[x].pre = Math.max(0, S.H[x].pre - 12); R.log(S, 'big', `조정이 ${S.H[x].nm}에 토벌령을 내림`, { h: [x, by], big: true }); };
  A.petition = (S, h, k, x) => { const w = R.petWhy(S, h, k, x); if (w) return w; const D = R.PET[k], H = S.H[h]; H.inf -= D.c(S, h); if (D.g) H.gold -= D.g; if (k === 'trib') { R.relAdd(S, 'crown', h, '진상', 10, 0.6); H.inf += 14; S.H.crown.gold += 200; S.C.auth = Math.min(100, S.C.auth + 0.6); } if (k === 'edict') R.edict(S, x, h); if (k === 'peace') { const q = R.warsOf(S, h)[0]; R.endWar(S, q, {}, null, '조정의 주선'); S.C.auth = Math.min(100, S.C.auth + 4); } if (k === 'recog') { for (const f of S.F) if (f.h === h) f.un = false; } if (k === 'pardon') { S.C.ed = S.C.ed.filter(e => e.h !== h); H.pre = Math.min(100, H.pre + 6); } return null; };
  /* ---- 날마다: 상태 넘기기 ---- */
  R.courtDaily = S => {
    const C = S.C; if (S.H.crown.dead) return; C.ed = C.ed.filter(e => e.t1 > S.t && !S.H[e.h].dead); if (R.date(S.t).d === 1) C.auth = clamp(C.auth + (52 - C.auth) * 0.03 - S.wars.length * 0.25, 0, 100); if (S.F[S.H.crown.seat].occ) return;
    for (const D of R.offices()) {
      const k = D.id, o = C.off[k]; if (S.t < o.t1) continue;
      if (o.st === 'vac') { go(S, k, 'nom', { cand: [] }); if (S.pl && D.rk < 3) R.log(S, 'court', `${D.nm} 자리가 비어 천거를 받습니다`, { h: [], q: 1 }); }
      else if (o.st === 'nom') { o.cand = o.cand.filter(c => S.P[c.p] && free(S, S.P[c.p]) && S.P[c.p].h === c.h); go(S, k, o.cand.length ? 'del' : 'vac'); if (!o.cand.length) o.t1 = S.t + 60; }
      else if (o.st === 'del') { o.cand = o.cand.filter(c => S.P[c.p] && free(S, S.P[c.p]) && S.P[c.p].h === c.h); if (!o.cand.length) { go(S, k, 'vac'); continue; } o.cand.sort((a, b) => R.candV(S, k, b).v - R.candV(S, k, a).v); go(S, k, 'app'); }
      else if (o.st === 'app') { const c = o.cand[0], p = c && S.P[c.p]; if (!p || !free(S, p) || p.h !== c.h) { go(S, k, 'nom', { cand: [] }); continue; } const rv = R.relOf(S, 'crown', c.h).v; if (C.auth > 60 && rv < -20 && rnd(S) < 0.6) { go(S, k, 'nom', { cand: o.cand.slice(1) }); if (R.mine(S, c.h)) R.log(S, 'court', `임금이 ${p.nm}의 ${D.nm} 제수를 물리침 (왕권 ${Math.round(C.auth)}, 사이 ${rv})`, { h: [c.h], big: true }); continue; } const los = o.cand.slice(1); seat(S, k, p, c.h); S.H[c.h].pre = Math.min(100, S.H[c.h].pre + (4 - D.rk)); R.log(S, 'court', `${S.H[c.h].nm}의 ${p.nm}, ${D.nm}에 오름`, { h: [c.h], big: R.mine(S, c.h) || los.some(z => R.mine(S, z.h)) }); }
      else if (o.st === 'hold') { const p = S.P[o.p]; if (R.mine(S, o.h)) R.log(S, 'court', `${p.nm}의 ${D.nm} 임기가 참`, { h: [o.h], big: true }); p.mer += 10; leave(S, k); }
      else if (o.st === 'imp') { if (rnd(S) < clamp(0.6 + R.trialV(S, k).v / 80, 0.15, 0.95)) go(S, k, 'inq'); else { const by = o.acc.by; Object.assign(o, { st: 'hold', t0: S.t, t1: S.t + o.rest, acc: null, sf: S.t + 180 }); R.log(S, 'court', `${D.nm} ${S.P[o.p].nm} 탄핵 상소가 물리쳐짐`, { h: [o.h, by], big: R.mine(S, o.h, by) }); } }
      else if (o.st === 'inq') { const p = S.P[o.p], by = o.acc.by, h = o.h; if (R.trialV(S, k).v + (rnd(S) - 0.5) * 16 > 0) { p.ban = S.t + 360; mood(p, '파직당함', -8, 0.6); S.H[h].pre = Math.max(0, S.H[h].pre - 5); R.log(S, 'court', `${D.nm} ${p.nm} 파직`, { h: [h, by], big: R.mine(S, h, by) }); leave(S, k); } else { Object.assign(o, { st: 'hold', t0: S.t, t1: S.t + o.rest, acc: null, sf: S.t + 360 }); S.H[by].pre = Math.max(0, S.H[by].pre - 5); R.log(S, 'court', `${D.nm} ${p.nm} 유임. ${S.H[by].nm}이(가) 이름을 잃음`, { h: [h, by], big: R.mine(S, h, by) }); } }
    }
  };
})(RM);
