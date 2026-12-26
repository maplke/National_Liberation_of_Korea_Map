/* ============================================================
   회전 전술: 무장 능력·성향, 병종의 기믹, 방향·측면·포위, 병사의 심리,
   총대장 본진과 전령, 진형, 계략. battle.js 가 부른다 (FL 묶음 안).
   ============================================================ */
const TAC = (() => {
  const PI = Math.PI;
  const wrap = a => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; };
  const G0 = { t: 60, w: 60, i: 60, p: 60, per: 'calm', loy: 80, tr: [], own: [] };
  const ARMY = a => (typeof GEN !== 'undefined' ? GEN.army(a) : G0);
  const OF = (ldr, sk) => (typeof GEN !== 'undefined' ? GEN.of(ldr, sk) : G0);
  const LEAD = o => clamp((o.t - 61) / 25, -1, 1);
  const hasT = (u, k) => !!(u.tr && u.tr.includes(k));
  const rough = tr => tr === T_FOREST || tr === T_MARSH || tr === T_URBAN || tr === T_MOUNT;
  const terAt = (G, u) => G.M.grid[G.M.cell(u.x, u.y)] & 7;
  const ev = (Bt, kind, side, msg, big, id) => Bt.events.push({ t: Bt.G.t, kind, side, msg, big: !!big, id });
  // 받침 (숫자로 끝나는 부대 이름도)
  const jo = (w, a, b) => { const ch = String(w).slice(-1); if (/[0-9]/.test(ch)) return '013678'.includes(ch) ? a : b; return josa(String(w), a, b); };
  const josaW = (w, a, b) => w + jo(w, a, b);

  /* ---------------- 진형 ---------------- */
  // atk: 근접 공격, def: 받는 근접 피해를 나눔, fire: 사격, flank: 측면·배후 불리의 크기
  const FM = {
    yoko: { nm: '횡진', kj: '橫', d: '고르게 늘어선 기본 진. 더하고 빼는 것이 없다.', atk: 1, def: 1, fire: 1, flank: 1 },
    kakuyoku: { nm: '학익진', kj: '鶴', d: '양 날개를 앞으로 벌려 적을 감싼다. 날개의 공격 +15%, 가운데는 얇다 (받는 피해 +10%).', atk: 1, def: 1, fire: 1.04, flank: 1, wing: 1.15, center: 0.9 },
    gyorin: { nm: '어린진', kj: '魚', d: '물고기 비늘처럼 가운데를 겹겹이 쌓아 밀어붙인다. 근접 +12% (앞줄 +18%), 사격 −10%, 측면이 약하다.', atk: 1.12, def: 1.04, fire: 0.9, flank: 1.15, front: 1.06 },
    hoshi: { nm: '봉시진', kj: '鋒', d: '화살촉처럼 좁고 깊게 찌른다. 첫 돌격이 매우 세나 (앞줄 +25%), 감싸이면 위태롭다.', atk: 1.1, def: 0.95, fire: 0.85, flank: 1.3, front: 1.14, chg: 1.15 },
    hoen: { nm: '방원진', kj: '方', d: '둥글게 모여 사방을 막는다. 측면·배후의 불리가 거의 없고 잘 버티나 (받는 피해 −15%), 치는 힘이 약하다.', atk: 0.85, def: 1.18, fire: 0.95, flank: 0.35 },
    gankou: { nm: '안행진', kj: '雁', d: '기러기 떼처럼 비스듬히 늘어선다. 사격이 겹쳐 +12%, 측면이 단단하다.', atk: 1, def: 1, fire: 1.12, flank: 0.8 },
  };
  // 대형 (양식 보병의 시대: 막부 말·메이지): 횡대는 쏘기 좋고, 종대는 빨리 걷고 밀어붙이며, 방진은 기마를 막는다.
  // 바꾸는 데 몇 분 걸리고 (잘 훈련된 병사일수록 빠르다), 그동안은 쏘기도 막기도 서툴다
  const DR = { line: { nm: '횡대', atk: 1, def: 1, fire: 1, hit: 1, mv: 1 }, col: { nm: '종대', atk: 1.12, def: 1, fire: 0.4, hit: 1.3, mv: 1.25 }, sq: { nm: '방진', atk: 0.6, def: 1.1, fire: 0.6, hit: 1, art: 1.6, chg: 0.3, mv: 0.35 } };
  const drOn = Bt => Bt.CG && (Bt.CG.era === 'bak' || Bt.CG.era === 'mei');
  const drv = (u, k) => { if (!u.dr) return 1; const v = DR[u.dr][k]; const c = u.drC > 0 ? (k === 'fire' ? 0.5 : k === 'def' ? 0.85 : 1) : 1; return (v == null ? 1 : v) * c; };
  function drillTick(Bt) {
    if (!drOn(Bt)) return; const G = Bt.G;
    for (const u of G.units) {
      if (u.dead || (u.type !== 'i' && u.type !== 's') || u.st !== 'ok') { if (u.dr) { u.drK = 1; } continue; }
      if (!u.dr) { u.dr = 'line'; u.drC = 0; }
      let cav = 99, foe = 99;
      for (const e of G.units) { if (e.dead || e.side === u.side || e.st !== 'ok' || e.hid) continue; const d = hyp(e.x - u.x, e.y - u.y); if (d < foe) foe = d; if (e.type === 'c' && d < cav) cav = d; }
      const want = cav < 16 ? 'sq' : foe < 24 || !u.path ? 'line' : 'col';
      if (u.drC > 0) { u.drC--; if (u.drC <= 0) u.dr = u.drTo; }
      else if (want !== u.dr && (u.drW === want ? ++u.drN : (u.drW = want, u.drN = 1)) >= (want === 'sq' ? 1 : 2)) {
        u.drTo = want; u.drC = Math.max(1, Math.round((want === 'sq' ? 2 : 3) / clamp(u.q || 1, 0.6, 1.5)));
        if (want === 'sq' && (u.side === Bt.ps) && (!u.sqN || G.t - u.sqN > 30)) { u.sqN = G.t; ev(Bt, 'form', u.side, `${u.nm}${jo(u.nm, '이', '가')} 기마를 보고 방진을 짭니다`, false, u.id); }
      }
      u.drK = u.drC > 0 ? 0.5 : DR[u.dr].mv;
    }
  }
  const fmv = (u, k) => { const f = FM[u.fm]; if (!f || f[k] == null || u.rtN) return 1; return 1 + (f[k] - 1) * (u.fmK || 1); };

  /* ---------------- 부대 만들기 ---------------- */
  function initUnit(Bt, u, a, r, cm) {
    const o = ARMY(a), c = cm || { ldr: a.ldr, ...o };
    u.gs = o; u.tr = o.tr; u.cm = c;
    const L = LEAD(o);
    u.q *= 1 + 0.05 * L;
    u.meleeK *= 1 + 0.1 * (c.w - 60) / 40;
    if (u.fire) u.fire *= 1 + 0.05 * L;
    if (u.type === 'c' && hasT(u, '騎')) { u.meleeK *= 1.12; u.chgK = 1.15; }
    if (u.fire && /gun|rifle|inf/.test(r.k) && hasT(u, '鐵')) u.fire *= 1.15;
    u.pike = u.type === 'i' && (r.k === 'spear' ? 1 : r.k === 'old' ? 0.6 : 0);
    if (u.pike && hasT(u, '槍')) u.meleeK *= 1.08;
    u.blade = u.type === 'i' && (r.k === 'sword' || r.k === 'sat');
    u.bow = r.k === 'bow';
    if (u.type === 'g' && hasT(u, '砲')) u.fire *= 1.12;
    u.morB = ((a.mor == null ? 80 : a.mor) - 70) * 0.4;
    u.psy = psyBase(u); u.psyD = 0; u.hpL = u.hp;
    u.fa = u.side === Bt.ps ? -PI / 2 : PI / 2;
    u.setT = -99; u.enc = 0; u.fm = 'yoko'; u.fmK = 1;
    if (c.loy < 35) u.wait = 'loy';
  }
  function psyBase(u) {
    const c = u.cm || G0;
    const b = 8 + 20 * LEAD(c) + ({ bold: 8, rash: 6, calm: 4, cautious: -4 }[c.per] || 0) + (hasT(u, '鼓') ? 10 : 0) + (u.morB || 0);
    return clamp(b, -30, 60);
  }
  // 군의 장수 배치: 본대는 지휘관, 날개·기마대는 휘하 부장이 맡는다
  function subGens(a) {
    // 군사·병참은 본진에 남으므로 전열을 맡지 않는다
    const gs = (a.gens || []).slice(1).filter(g => g.role !== 'staff' && g.role !== 'qm').map(g => ({ ldr: g.ldr, role: g.role || '', ...OF(g.ldr, g.sk) }));
    return gs;
  }

  /* ---------------- 심리 ---------------- */
  const mood = u => u.psy >= 40 ? 'high' : u.psy <= -55 ? 'fear' : u.psy <= -20 ? 'shaken' : 'calm';
  const MOOD = { high: { nm: '고양', kj: '昂' }, calm: { nm: '평정', kj: '' }, shaken: { nm: '동요', kj: '揺' }, fear: { nm: '공포', kj: '怯' } };
  const psyK = u => { const m = mood(u); return m === 'high' ? 1.08 : m === 'fear' ? 0.8 : m === 'shaken' ? 0.92 : 1; };
  function shock(u, v) { u.psyD = (u.psyD || 0) + v; }

  /* ---------------- 근접 (mod / ret 훅) ---------------- */
  // 공격 a → 방어 d 의 근접 배율
  function melee(Bt, a, d, As) {
    const G = Bt.G, TA = UT[a.type]; let k = a.meleeK || 1;
    // 방향: 방어하는 대가 보는 쪽에서 얼마나 벗어나 있는가
    const off = Math.abs(wrap(Math.atan2(a.y - d.y, a.x - d.x) - (d.fa == null ? 0 : d.fa)));
    const sd = d.st === 'retreat' ? 0 : off > 2.1 ? 2 : off > 1.05 ? 1 : 0;
    if (sd) {
      const m = 1 + ((sd === 2 ? 1.5 : 1.25) - 1) * fmv(d, 'flank') * (Bt.wx && Bt.wx.fog > 0.45 ? 1.4 : 1); // 안개 속의 측면 공격은 더 놀랍다
      k *= m; d.flk = Math.max(d.flk || 0, sd); d.flkA = a.id;
      if (!d.flkN || G.t - d.flkN > 15) { d.flkN = G.t; if (d.side === Bt.ps || a.side === Bt.ps) ev(Bt, 'flank', a.side, `${a.nm}${jo(a.nm, '이', '가')} ${d.nm}의 ${sd === 2 ? '배후를' : '측면을'} 칩니다`, false, d.id); }
    }
    a.atkSide = sd;
    // 기마
    const dc = Bt.M.cell(d.x, d.y), fortD = G.fortS && G.fortS[dc] === d.side ? G.fortK[dc] : 0;
    if (a.type === 'c') {
      const rr = rough(terAt(G, a)) || rough(terAt(G, d));
      if (fortD > 0) { // 목책·토루: 말은 넘지 못한다
        k *= 1 - 0.45 * fortD; a.runN = 0; a.chgUse = 0;
        if (!d.fortN || G.t - d.fortN > 20) { d.fortN = G.t; a.org = Math.max(0, a.org - UT.c.org * 0.05 * fortD); shock(a, -5); ev(Bt, 'wall', d.side, `${a.nm}의 말이 ${d.nm} 앞 목책에 막혀 멈춥니다`, false, d.id); }
      } else if (rr) k *= 0.8; // 숲·늪·마을에서는 말이 달리지 못한다
      else if ((a.runN || 0) >= 3) {
        const wall = d.pike && d.st === 'ok' && !d.moved && sd === 0 && d.org > UT.i.org * 0.4;
        if (wall) {
          k *= 0.65; a.org = Math.max(0, a.org - UT.c.org * 0.06 * d.pike); a.runN = 0; a.chgUse = 0; shock(a, -6);
          if (!d.wallN || G.t - d.wallN > 20) { d.wallN = G.t; ev(Bt, 'wall', d.side, `${d.nm}의 창벽이 ${a.nm}의 돌격을 막아 냅니다`, false, d.id); }
        } else {
          let ch = (TA.charge || 1.5) * (a.chgK || 1) * fmv(a, 'chg'); { const w = Bt.wx; if (w) ch = 1 + Math.max(0, ch - 1) * (1 - 0.55 * w.mud - (w.snow ? 0.35 : 0)); } // 진창과 눈에서는 말이 힘껏 달리지 못한다
          if (d.dr === 'sq' && !(d.drC > 0)) ch = 1; // 방진: 기마 돌격이 먹히지 않는다
          if (d.type === 's' || d.type === 'g') ch *= 1.2;
          if (d.type === 'i') ch = 1 + (ch - 1) * (sd ? 0.8 : 0.35);
          k *= ch;
          if (a.chgHit !== d.id) {
            a.chgHit = d.id; d.org = Math.max(0, d.org - UT[d.type].org * 0.06 * (sd ? 1.6 : 1) * (d.type === 'i' && !sd ? 0.5 : 1)); shock(d, sd ? -14 : -8);
            if (d.side === Bt.ps || a.side === Bt.ps) ev(Bt, 'charge', a.side, `${a.nm} 돌격! ${d.nm}${jo(d.nm, '이', '가')} 흔들립니다`, false, d.id);
          }
          a.chgUse = (a.chgUse || 0) + 1; if (a.chgUse >= 3) { a.runN = 0; a.chgUse = 0; }
          a.chgT = G.t;
        }
      }
      if (d.type === 's' || d.type === 'g') k *= 1.15;
      if (d.st === 'retreat') k *= 1.25 * (hasT(a, '追') ? 1.2 : 1);
    }
    // 발도: 검대·사족의 첫 부딪힘
    if (a.blade && a.clash !== d.id) { a.clash = d.id; k *= 1.35; d.org = Math.max(0, d.org - UT[d.type].org * 0.04); shock(d, -6); }
    // 복병의 첫 타격
    if (a.ambT != null && G.t - a.ambT <= 3) {
      k *= 1.6 * (hasT(a, '伏') ? 1.15 : 1);
      if (!a.ambHit) { a.ambHit = 1; d.org = Math.max(0, d.org - UT[d.type].org * 0.1); shock(d, -20); for (const e of G.units) if (!e.dead && e.side === d.side && e !== d && hyp(e.x - d.x, e.y - d.y) < 18) shock(e, -8); }
    }
    // 진형
    k *= drv(a, 'atk'); k /= drv(d, 'def'); if (a.type === 'c' && d.dr === 'sq' && !(d.drC > 0)) k *= 0.45;
    k *= fmv(a, 'atk'); if (a.fmPos === 'wing') k *= fmv(a, 'wing'); if (a.fmPos === 'front') k *= fmv(a, 'front');
    k /= fmv(d, 'def'); if (d.fmPos === 'center') k /= fmv(d, 'center');
    // 포대는 근접에 짓밟힌다
    if (d.type === 'g') k *= 1.3;
    return k;
  }
  // 방어하는 대가 되돌려 주는 피해의 배율
  function ret(Bt, a, d) {
    let k = 1;
    if (a.type === 'c' && d.pike && d.st === 'ok' && !d.moved && !a.atkSide) k *= 1 + 0.6 * d.pike * (hasT(d, '槍') ? 1.2 : 1);
    if (d.type === 's') k *= 0.85; if (d.type === 'g') k *= 0.5;
    if (a.atkSide === 2) k *= 0.55; else if (a.atkSide === 1) k *= 0.8;
    k *= psyK(d);
    return k;
  }

  /* ---------------- 사격 보정 ---------------- */
  // 쏘는 대 u 가 tgt 를 칠 때의 배율 (0 이면 쏘지 않는다)
  // 밤: 해 진 뒤 (18–06시)
  const isNight = Bt => { const h = Math.floor((Bt.hour0 * 60 + Bt.G.t) / 60) % 24; return h >= 18 || h < 6; };
  function fireK(Bt, u, tgt, d) {
    const G = Bt.G; let k = 1;
    if (u.hid) return 0;
    if (isNight(Bt)) { if (d > 12) return 0; k *= 0.5; } // 어둠 속에서는 가까이서만, 반쯤 맞힌다
    if (u.type === 'g') {
      if (G.t - (u.setT || -99) < (hasT(u, '砲') ? 1 : 3)) return 0; // 포를 놓는 중
      if (d < 10) k *= 1.6; // 산탄
    }
    // 장전해 둔 첫 일제 사격
    if (u.type !== 'g' && G.t - (u.fireT == null ? -99 : u.fireT) > 6) { k *= 1.7; if (tgt.side === Bt.ps || u.side === Bt.ps) { if (!u.volN || G.t - u.volN > 25) { u.volN = G.t; ev(Bt, 'volley', u.side, `${u.nm} 일제 사격`, false, u.id); } } shock(tgt, -4); }
    // 옆구리를 쏘면 (종사)
    const off = Math.abs(wrap(Math.atan2(u.y - tgt.y, u.x - tgt.x) - (tgt.fa == null ? 0 : tgt.fa)));
    if (off > 1.05) k *= 1.2;
    if (u.ambT != null && G.t - u.ambT <= 3) k *= 1.6;
    k *= fmv(u, 'fire') * drv(u, 'fire') * (tgt.dr ? (u.type === 'g' && tgt.dr === 'sq' ? DR.sq.art : DR[tgt.dr].hit || 1) : 1);
    if (tgt.type === 'c' && G.t - (tgt.chgT || -99) < 3) k *= 1.2; // 달려드는 기마
    return k;
  }

  /* ---------------- 포위 판정 ---------------- */
  function encirc(Bt) {
    const G = Bt.G, M = G.M, F = [null, [], []];
    for (const e of G.units) if (!e.dead && e.st === 'ok' && !e.hid) F[e.side].push(e);
    for (const u of G.units) {
      if (u.dead) continue;
      const foes = F[3 - u.side].filter(e => Math.abs(e.x - u.x) < 26 && Math.abs(e.y - u.y) < 26);
      if (foes.length < 2) { u.enc = 0; u.encE = 0; continue; }
      let blk = 0, byE = 0;
      for (let k = 0; k < 8; k++) {
        const an = k * PI / 4; let b = false, e = false;
        for (const r of [9, 17]) {
          const x = u.x + Math.cos(an) * r, y = u.y + Math.sin(an) * r;
          if (x < 0 || y < 0 || x >= M.W || y >= M.H) break; // 전장 밖으로는 빠져나갈 수 있다
          if (!M.pass[M.cell(x, y)]) { if (r === 9) b = true; break; }
          for (const f of foes) if (Math.abs(f.x - x) < 7 && Math.abs(f.y - y) < 7 && hyp(f.x - x, f.y - y) < 7) { b = e = true; break; }
          if (b) break;
        }
        if (b) blk++; if (e) byE++;
      }
      const enc = byE >= 3 ? blk : 0;
      if (enc >= 7 && (u.enc || 0) < 7 && !u.encMsg) { u.encMsg = G.t; ev(Bt, 'enc', 3 - u.side, `${u.nm}${jo(u.nm, '이', '가')} 사방이 막혀 포위되었습니다`, u.side === Bt.ps, u.id); }
      if (enc < 5) u.encMsg = 0;
      u.enc = enc; u.encE = byE;
    }
  }

  /* ---------------- 총대장 본진과 전령 ---------------- */
  function hqUnit(Bt, s) { const aid = Bt.hq && Bt.hq[s]; if (aid == null) return null; return Bt.G.units.find(u => u.gen && u.aid === aid && !u.dead) || null; }
  function cmdR(Bt, s) { const h = hqUnit(Bt, s); if (!h || h.st !== 'ok') return 0; return 10 + h.gs.t / 6; }
  function delay(Bt, u) {
    if (Bt.phase === 'deploy' || u.side !== Bt.ps) return 0;
    const h = hqUnit(Bt, u.side); let d;
    if (!h || h.st !== 'ok') d = 4 + (h ? 0 : 2);
    else {
      const dist = hyp(h.x - u.x, h.y - u.y), R = cmdR(Bt, u.side);
      if (dist <= R) d = 0; else d = Math.ceil((dist - R) / 16 * (1 - 0.15 * (h.gs.i - 60) / 40));
    }
    const m = mood(u); if (m === 'shaken') d += 1; else if (m === 'fear') d += 2;
    return Math.max(0, d);
  }
  // 명령을 내리고, 본진에서 먼 대는 전령이 닿을 때까지 이전 명령을 그대로 따른다
  function relay(Bt, us, fn) {
    const G = Bt.G, old = us.map(u => [u.ord, u.path, u.pi]);
    // 되돌리기: 같은 순간에 처음 내린 명령 앞의 상태를 기억한다
    for (const u of us) if (!(u.undo && u.undo.t === G.t)) u.undo = { t: G.t, ord: u.ord, path: u.path, pi: u.pi, pend: u.pend };
    const r = fn();
    if (Bt.phase === 'deploy') return r;
    const h = hqUnit(Bt, Bt.ps); let maxD = 0;
    us.forEach((u, i) => {
      if (u.wait && u.side === Bt.ps) { // 관망하는 대는 명을 받지 않는다
        u.ord = old[i][0]; u.path = old[i][1]; u.pi = old[i][2];
        if (!u.waitN || G.t - u.waitN > 10) { u.waitN = G.t; ev(Bt, 'wait', u.side, `${u.cm.ldr} 휘하 ${josaW(u.nm, '은', '는')} 형세를 살피며 움직이지 않습니다`, false, u.id); }
        return;
      }
      const amb = u.hid && (u.path || (u.ord && u.ord.ty === 'atk'));
      const d = delay(Bt, u); if (!d) { delete u.pend; if (amb) springAmb(Bt, u); return; }
      maxD = Math.max(maxD, d);
      u.pend = { t0: G.t, t1: G.t + d, ord: u.ord, path: u.path, pi: u.pi, amb, hx: h ? h.x : u.x, hy: h ? h.y : (u.side === Bt.ps ? Bt.M.H : 0) };
      u.ord = old[i][0]; u.path = old[i][1]; u.pi = old[i][2];
    });
    Bt.lastDelay = maxD;
    return r;
  }
  // 명령 취소: (1) 시간이 흐르기 전이면 방금 내린 명령을 되돌린다 (2) 전령이 가는 중이면 불러들인다
  // (3) 그 밖의 대는 rest로 돌려준다 (멈추라는 전령을 새로 보낼 대상)
  function cancel(Bt, us) {
    const G = Bt.G; let undo = 0, rec = 0; const rest = [];
    for (const u of us) {
      if (u.dead) continue;
      if (u.undo && u.undo.t === G.t && u.st === 'ok') { const o = u.undo; u.ord = o.ord; u.path = o.path; u.pi = o.pi; if (o.pend) u.pend = o.pend; else delete u.pend; u.undo = null; undo++; }
      else if (u.pend) { delete u.pend; rec++; }
      else rest.push(u);
    }
    return { undo, rec, rest };
  }
  // 군·진 지시를 전하러 가던 전령 가운데 가장 늦게 보낸 것을 불러들인다
  const pendDir = (Bt, f) => (Bt.q || []).filter(m => m.f === f.id).length;
  function recallDir(Bt, f) {
    const q = Bt.q || []; for (let j = q.length - 1; j >= 0; j--) if (q[j].f === f.id) { q.splice(j, 1); return true; }
    return false;
  }
  // 복병이 들고 일어난다: 첫 타격이 세고, 둘레의 적이 놀란다
  function springAmb(Bt, u) {
    const G = Bt.G; u.hid = false; u.ambT = G.t; u.ambHit = 0;
    ev(Bt, 'amb', u.side, `복병 ${u.nm}${jo(u.nm, '이', '가')} 들고 일어납니다!`, true, u.id);
    for (const e of G.units) if (!e.dead && e.side !== u.side && hyp(e.x - u.x, e.y - u.y) < 22) shock(e, -10);
  }
  // 군·진 지시 (방어선·공세): 지휘하는 진의 가운데까지 전령이 간다
  function relayDir(Bt, f, us, fn) {
    const G = Bt.G; if (Bt.phase === 'deploy' || !us.length) { fn(); Bt.lastDelay = 0; return 0; }
    let d = 0, x = 0, y = 0; for (const u of us) { x += u.x; y += u.y; d = Math.max(d, delay(Bt, u)); } x /= us.length; y /= us.length;
    // 지시는 진 전체가 받으니, 가운데 기준으로 본다
    const c = us.reduce((b, u) => hyp(u.x - x, u.y - y) < hyp(b.x - x, b.y - y) ? u : b, us[0]); d = delay(Bt, c);
    Bt.lastDelay = d;
    if (!d) { fn(); return 0; }
    const h = hqUnit(Bt, Bt.ps);
    (Bt.q = Bt.q || []).push({ t0: G.t, t1: G.t + d, fn, f: f.id, x, y, hx: h ? h.x : x, hy: h ? h.y : Bt.M.H });
    return d;
  }

  /* ---------------- 진형 배치 ---------------- */
  function layout(Bt, aid, key, us0, f0) {
    const G = Bt.G, M = Bt.M; const us = us0 || G.units.filter(u => !u.dead && u.aid === aid); if (!us.length || !FM[key]) return;
    const side = us[0].side, up = side === Bt.ps ? -1 : 1, [z0, z1] = Bt.zone[side];
    for (const u of us) if (u.bx == null) { u.bx = u.x; u.by = u.y; }
    let cx = 0, cy = 0, lo = Infinity, hi = -Infinity; for (const u of us) { cx += u.bx; cy += u.by; lo = Math.min(lo, u.bx); hi = Math.max(hi, u.bx); } cx /= us.length; cy /= us.length;
    const front = us.reduce((m, u) => up < 0 ? Math.min(m, u.by) : Math.max(m, u.by), up < 0 ? Infinity : -Infinity);
    const half = Math.max(10, (hi - lo) / 2);
    const gen = us.find(u => u.gen);
    const mel = us.filter(u => u.type === 'i' && u !== gen), sh = us.filter(u => u.type === 's' && u !== gen), cav = us.filter(u => u.type === 'c' && u !== gen), art = us.filter(u => u.type === 'g' && u !== gen);
    const P = new Map(); const set = (u, x, y, tag) => P.set(u, [x, y, tag || '']);
    const depth = Math.abs(z1 - z0) - 6, maxRows = Math.max(2, Math.floor(depth / 8));
    if (key === 'yoko') for (const u of us) set(u, u.bx, u.by, '');
    else if (key === 'kakuyoku') {
      const line = [...sh, ...mel].sort((a, b) => a.bx - b.bx), n = line.length, W = Math.max(half * 2.1, n * 8);
      line.forEach((u, k) => { const f = n > 1 ? k / (n - 1) * 2 - 1 : 0; set(u, cx + f * W / 2, front + up * (f * f * 16 - 4), Math.abs(f) > 0.5 ? 'wing' : 'center'); });
      cav.forEach((u, k) => { const s = k % 2 ? 1 : -1, j = Math.floor(k / 2); set(u, cx + s * (W / 2 + 7 + j * 6), front + up * (14 + j * 2), 'wing'); });
      art.forEach((u, k) => set(u, cx + (k - (art.length - 1) / 2) * 8, front - up * 13, 'center'));
      if (gen) set(gen, cx, front - up * 7, 'center');
    } else if (key === 'gyorin' || key === 'hoshi') {
      const tip = key === 'hoshi' ? [...cav.slice(0, 2), ...mel, ...sh] : [...mel, ...sh, ...(cav.length > 2 ? cav.slice(2) : [])];
      const rest = key === 'hoshi' ? cav.slice(2) : cav.slice(0, 2);
      let row = 0, k = 0;
      if (key === 'gyorin') {
        while (k < tip.length) { const w = Math.min(row + 1, tip.length - k); for (let j = 0; j < w; j++) { const u = tip[k++]; set(u, cx + (j - (w - 1) / 2) * 9, front + up * 6 - up * Math.min(row, maxRows - 1) * 8 + (row >= maxRows ? up * 4 : 0), row <= 1 ? 'front' : ''); } row++; }
      } else {
        const cols = Math.max(2, Math.ceil(tip.length / maxRows));
        set(tip[0], cx, front + up * 8, 'front'); k = 1;
        while (k < tip.length) { const w = Math.min(cols, tip.length - k); for (let j = 0; j < w; j++) { const u = tip[k++]; set(u, cx + (j - (w - 1) / 2) * 8, front + up * 8 - up * (row + 1) * 8, row < 1 ? 'front' : ''); } row++; }
      }
      const back = front + up * 6 - up * Math.min(row + 1, maxRows) * 8;
      rest.forEach((u, j) => set(u, cx + (j % 2 ? 1 : -1) * 14, back + up * 4, ''));
      art.forEach((u, j) => set(u, cx + (j - (art.length - 1) / 2) * 8, back, ''));
      if (gen) set(gen, cx, back + up * 6, '');
    } else if (key === 'hoen') {
      const ring = [...mel, ...sh, ...cav], n = ring.length, R = Math.max(10, n * 8.5 / (2 * PI)), ccy = clamp(front - up * R, Math.min(z0, z1) + R, Math.max(z0, z1) - R);
      ring.forEach((u, k) => { const an = -PI / 2 * -up + k / n * 2 * PI; set(u, cx + Math.cos(an) * R, ccy + Math.sin(an) * R * 0.85, ''); });
      art.forEach((u, k) => set(u, cx + (k - (art.length - 1) / 2) * 6, ccy + 3, ''));
      if (gen) set(gen, cx, ccy - 2, '');
    } else if (key === 'gankou') {
      const line = [...sh, ...mel].sort((a, b) => a.bx - b.bx), n = line.length, W = Math.max(half * 2, n * 8.5);
      line.forEach((u, k) => { const f = n > 1 ? k / (n - 1) : 0.5; set(u, cx + (f - 0.5) * W, front + up * (f * 18 - 9), ''); });
      cav.forEach((u, k) => set(u, cx - W / 2 - 8 - k * 6, front - up * 12, ''));
      art.forEach((u, k) => set(u, cx + (k - (art.length - 1) / 2) * 8, front - up * 14, ''));
      if (gen) set(gen, cx, front - up * 6, '');
    }
    const ylo = Math.min(z0, z1), yhi = Math.max(z0, z1), m = clamp(0.55 + (us[0].gs.t - 40) / 80, 0.55, 1.1);
    for (const u of us) {
      const p = P.get(u) || [u.bx, u.by, '']; let nx = clamp(p[0], 3, M.W - 3), ny = clamp(p[1], ylo, yhi);
      let c = M.cell(nx, ny); if (!M.pass[c]) { const j = nearestPass(M, c, 6); if (j >= 0) { nx = M.cx(j); ny = M.cy(j); } else { nx = u.bx; ny = u.by; } }
      u.x = u.px = u.hx = nx; u.y = u.py = u.hy = ny; u.path = null; u.ord = { ty: 'hold' };
      u.fm = key; u.fmPos = p[2]; u.fmK = key === 'yoko' ? 1 : m;
      u.fa = up < 0 ? -PI / 2 : PI / 2;
    }
    const f = f0 || G.forms.find(f => f.kind === 'army' && f.aid === aid); if (f) f.fm = key;
  }
  // 적 지휘관이 고르는 진형 (성향과 병종 구성)
  function aiFormation(Bt, a, ratio) {
    const us = Bt.G.units.filter(u => u.aid === a.id); if (!us.length) return 'yoko';
    const o = us[0].gs, n = us.length, cav = us.filter(u => u.type === 'c').length / n, sh = us.filter(u => u.type === 's').length / n;
    if (n < 3) return 'yoko';
    if (o.per === 'cautious') return ratio < 0.8 ? 'hoen' : sh > 0.45 ? 'gankou' : 'yoko';
    if (o.per === 'bold' || o.per === 'rash') return cav >= 0.25 ? 'hoshi' : 'gyorin';
    if (o.i >= 75 && ratio >= 1.05) return 'kakuyoku';
    if (sh > 0.45) return 'gankou';
    return ratio < 0.7 ? 'hoen' : 'yoko';
  }

  /* ---------------- 계략 ---------------- */
  const STRAT = {
    rally: { nm: '고무', kj: '鼓', d: '총대장이 본진 둘레의 부대를 북돋운다. 사기·기세가 오르고, 관망하던 부장을 다잡을 수도 있다.' },
    discord: { nm: '이간', kj: '離', d: '적 부장에게 사람을 보내 마음을 흔든다. 먹히면 그 군이 한동안 싸우지 않고 형세를 살피며, 의리가 낮으면 전장을 떠난다.' },
    ambush: { nm: '복병', kj: '伏', d: '배치 때 숲·마을에 숨긴다. 적이 가까이 오기 전엔 보이지 않고, 들고 일어나 치는 첫 타격이 매우 세다.' },
  };
  function sideBest(Bt, s, k) { let b = null; for (const u of Bt.G.units) if (u.side === s && !u.dead && (!b || u.gs[k] > b.gs[k])) b = u; return b ? b.gs : G0; }
  const sideHas = (Bt, s, t) => Bt.G.units.some(u => u.side === s && !u.dead && hasT(u, t));
  function initStrat(Bt) {
    Bt.st = {};
    for (const s of [1, 2]) {
      const h = hqUnit(Bt, s), o = h ? h.gs : sideBest(Bt, s, 't');
      Bt.st[s] = { rally: { n: 2 + (sideHas(Bt, s, '鼓') ? 1 : 0), cd: 0 }, discord: { n: 1 + (sideHas(Bt, s, '謀') ? 1 : 0) + (sideBest(Bt, s, 'i').i >= 80 ? 1 : 0), cd: 0 }, ambush: { n: 1 + (sideHas(Bt, s, '伏') ? 1 : 0) + (sideBest(Bt, s, 'i').i >= 85 ? 1 : 0) } };
      void o;
    }
  }
  const ambN = (Bt, s) => Bt.G.units.filter(u => u.side === s && !u.dead && u.hid).length;
  function coverOK(Bt, u) { const M = Bt.M, c = M.cell(u.x, u.y), t = M.grid[c] & 7; if (t === T_FOREST || t === T_URBAN) return true; let n = 0; for (const d of M.nb8) { const j = c + d; if (j >= 0 && j < M.N && ((M.grid[j] & 7) === T_FOREST || (M.grid[j] & 7) === T_URBAN)) n++; } return n >= 3; }
  function canAmbush(Bt, u) {
    if (Bt.phase !== 'deploy' || u.gen || u.type === 'g') return '본진과 포대는 숨길 수 없습니다';
    if (!u.hid && ambN(Bt, u.side) >= Bt.st[u.side].ambush.n) return `복병은 ${Bt.st[u.side].ambush.n}개 부대까지 (복병·계략 특기, 지략이 높으면 더)`;
    if (!coverOK(Bt, u)) return '숲이나 마을 안이어야 숨길 수 있습니다';
    return '';
  }
  function setAmbush(Bt, u, on) { const why = on ? canAmbush(Bt, u) : ''; if (why) return why; u.hid = !!on; return ''; }
  // 숨은 대를 찾아낸다: 적이 가까이 오거나, 지략이 높은 장수의 척후가 본다
  function detect(Bt) {
    const G = Bt.G;
    for (const u of G.units) {
      if (u.dead || !u.hid) continue;
      if (u.moved && !coverOK(Bt, u)) { reveal(Bt, u, '움직이다 드러났습니다'); continue; }
      for (const e of G.units) {
        if (e.dead || e.side === u.side || e.st !== 'ok' || e.hid) continue;
        const R = 9 + (hasT(e, '伏') || hasT(e, '謀') ? 4 : 0) + (e.gs.i >= 80 ? 2 : 0);
        if (Math.abs(e.x - u.x) < R && Math.abs(e.y - u.y) < R && hyp(e.x - u.x, e.y - u.y) < R) { reveal(Bt, u, `${e.nm}에게 발각되었습니다`); break; }
      }
    }
  }
  function reveal(Bt, u, why) { u.hid = false; ev(Bt, 'amb', u.side, `숨어 있던 ${u.nm}${jo(u.nm, '이', '가')} ${why}`, u.side !== Bt.ps, u.id); }

  function rallyInfo(Bt, s) {
    const S = Bt.st[s].rally, h = hqUnit(Bt, s);
    if (!h || h.st !== 'ok') return { ok: false, why: '총대장 본진이 무너져 있습니다' };
    if (S.n <= 0) return { ok: false, why: '더 쓸 수 없습니다' };
    if (Bt.G.t < S.cd) return { ok: false, why: `${S.cd - Bt.G.t}분 뒤에 다시` };
    return { ok: true, R: cmdR(Bt, s) * 1.3, h };
  }
  function rally(Bt, s) {
    const I = rallyInfo(Bt, s); if (!I.ok) return I.why;
    const G = Bt.G, S = Bt.st[s].rally, h = I.h; S.n--; S.cd = G.t + 25;
    const pw = 22 + h.gs.t / 5 + (hasT(h, '鼓') ? 10 : 0); let n = 0, won = 0;
    for (const u of G.units) {
      if (u.dead || u.side !== s || hyp(u.x - h.x, u.y - h.y) > I.R) continue; n++;
      u.psy = clamp(u.psy + pw, -100, 100); u.org = Math.min(UT[u.type].org, u.org + UT[u.type].org * 0.1);
      if (u.wait === 'loy' && u.aid !== h.aid && u.cm.ldr !== h.cm.ldr && Bt.rng() < clamp(0.3 + (h.gs.t - u.cm.loy) / 100, 0.1, 0.9)) { u.wait = 0; won++; }
    }
    ev(Bt, 'rally', s, `${h.ldr}${jo(h.ldr, '이', '가')} 몸소 깃발을 들어 ${n}개 부대를 북돋웁니다${won ? ` (관망하던 ${won}개 부대가 마음을 다잡습니다)` : ''}`, true, h.id);
    return '';
  }
  function discordChance(Bt, s, aid) {
    const tg = Bt.G.units.find(u => u.aid === aid && !u.dead); if (!tg) return 0;
    const me = hqUnit(Bt, s), mi = me ? me.gs : sideBest(Bt, s, 'i'), o = tg.cm;
    let p = 0.2 + (mi.i - o.i) / 110 + (60 - o.loy) / 90 + (sideHas(Bt, s, '謀') ? 0.12 : 0) - (hasT(tg, '謀') ? 0.15 : 0);
    if (Bt.hq[tg.side] === aid) p -= 0.25; // 총대장 본군은 흔들기 어렵다
    return clamp(p, 0.03, 0.85);
  }
  function discordInfo(Bt, s) { const S = Bt.st[s].discord; if (S.n <= 0) return { ok: false, why: '더 쓸 수 없습니다' }; if (Bt.G.t < S.cd) return { ok: false, why: `${S.cd - Bt.G.t}분 뒤에 다시` }; return { ok: true }; }
  function discord(Bt, s, aid) {
    const I = discordInfo(Bt, s); if (!I.ok) return I.why;
    const G = Bt.G, S = Bt.st[s].discord; const us = G.units.filter(u => u.aid === aid && !u.dead && u.side !== s); if (!us.length) return '대상이 없습니다';
    S.n--; S.cd = G.t + 40;
    const p = discordChance(Bt, s, aid), o = us[0].cm;
    if (Bt.rng() < p) {
      if (o.loy < 30 && Bt.rng() < 0.45) { for (const u of us) { u.flee = true; u.leave = true; u.wait = 0; } ev(Bt, 'discord', s, `이간이 먹혔습니다: ${josaW(o.ldr, '이', '가')} 칼을 거두고 전장을 떠납니다!`, true, us[0].id); }
      else {
        // 총대장 본군은 통째로 멈추지 않는다: 본진 밖의 부장 일부만 흔들린다
        let ds = us; if (Bt.hq[us[0].side] === aid) ds = us.filter(u => !u.gen).filter((u, i) => i % 3 === 0);
        for (const u of ds) { u.wait = 'dis'; u.waitT = G.t + 45; u.path = null; u.ord = { ty: 'hold' }; shock(u, -10); } ev(Bt, 'discord', s, `이간이 먹혔습니다: ${ds.length < us.length ? `${o.ldr} 휘하 일부 부대가` : josaW(o.ldr, '이', '가')} 의심에 빠져 한동안 움직이지 않습니다`, true, us[0].id);
      }
    } else ev(Bt, 'discord', 3 - s, `${o.ldr}에게 보낸 밀사가 붙잡혔습니다 (이간 실패)`, s === Bt.ps, us[0].id);
    return '';
  }

  /* ---------------- 매 걸음 전후 ---------------- */
  function strength(Bt, s, all) { let p = 0; for (const u of Bt.G.units) if (u.side === s && !u.dead && u.st === 'ok' && (all || !u.wait)) p += u.men0 * (u.hp / 100) * (0.3 + 0.7 * u.org / UT[u.type].org) * u.q; return p; }
  function pre(Bt) {
    const G = Bt.G, t = G.t;
    drillTick(Bt);
    // 전령 도착
    if (Bt.q && Bt.q.length) { const due = Bt.q.filter(m => m.t1 <= t); Bt.q = Bt.q.filter(m => m.t1 > t); for (const m of due) { try { m.fn(); } catch (e) { /* 지시 오류는 회전을 멈추지 않는다 */ } } }
    for (const u of G.units) {
      if (u.dead) continue;
      if (u.pend && u.pend.t1 <= t) { const p = u.pend; delete u.pend; if (u.st === 'ok') { u.ord = p.ord; u.path = p.path; u.pi = p.pi; if (p.amb && u.hid) springAmb(Bt, u); } }
      if (u.wait) {
        if (u.wait === 'dis' && t >= (u.waitT || 0)) { u.wait = 0; continue; }
        // 의심에 빠졌어도 적이 칼을 들이대면 맞서 싸운다
        if (u.wait === 'dis' && u.combat && G.units.some(e => !e.dead && e.side !== u.side && e.st === 'ok' && hyp(e.x - u.x, e.y - u.y) < 11)) { u.wait = 0; continue; }
        if (u.combat && u.wait === 'loy') { u.wait = 0; ev(Bt, 'wait', u.side, `공격받은 ${josaW(u.nm, '이', '가')} 칼을 뽑아 맞섭니다`, false, u.id); continue; }
        if (u.st === 'ok') { u.path = null; u.ord = { ty: 'hold' }; }
      }
      // 공포에 질린 대는 나아가라는 명을 따르지 않는다
      if (mood(u) === 'fear' && u.st === 'ok' && u.ord && (u.ord.ty === 'atk' || u.ord.ty === 'off') && !u.selfChg) {
        u.path = null; u.ord = { ty: 'hold' };
        if (!u.refN || t - u.refN > 15) { u.refN = t; if (u.side === Bt.ps) ev(Bt, 'refuse', u.side, `${u.nm}: 병사들이 겁에 질려 앞으로 나아가지 않습니다`, false, u.id); }
      }
      // 숨은 대: 움직이지 않고 기다리다, 적이 다가오면 들고 일어난다 (AI가 맡은 대)
      if (u.hid && u.st === 'ok') {
        if (u.ai || !Bt.ps || u.side !== Bt.ps) {
          u.path = null; u.ord = { ty: 'hold' };
          let best = null, bd = 16; for (const e of G.units) { if (e.dead || e.side === u.side || e.st !== 'ok' || e.hid) continue; const dd = hyp(e.x - u.x, e.y - u.y); if (dd < bd) { bd = dd; best = e; } }
          if (best) { cmdAttackUnit(G, [u], best); springAmb(Bt, u); }
        }
      }
      u.cmdK = (u.cmdK || 1) * psyK(u);
      if (u.type === 'g' && u.moved) u.setT = t;
    }
    // 관망하는 군세: 형세를 보고 가세하거나, 떠난다
    if (t % 10 === 0) {
      const sA = strength(Bt, 1, true), sB = strength(Bt, 2, true), ratio = s => (s === 1 ? sA / Math.max(1, sB) : sB / Math.max(1, sA));
      const seen = new Set();
      for (const u of G.units) {
        if (u.dead || u.wait !== 'loy' || seen.has(u.aid)) continue; seen.add(u.aid);
        const us = G.units.filter(v => v.aid === u.aid && !v.dead), r = ratio(u.side);
        if (r > 1.3 + (u.cm.loy - 20) / 200) { for (const v of us) v.wait = 0; ev(Bt, 'wait', u.side, `형세를 살피던 ${josaW(u.cm.ldr, '이', '가')} 마침내 싸움에 뛰어듭니다`, true, u.id); }
        else if (t >= 40 && r < 0.6 && u.cm.loy < 20 && Bt.rng() < 0.3) { for (const v of us) { v.flee = true; v.leave = true; v.wait = 0; } ev(Bt, 'wait', 3 - u.side, `형세가 기울자 ${josaW(u.cm.ldr, '이', '가')} 싸우지 않고 전장을 떠납니다`, true, u.id); }
      }
    }
  }
  function post(Bt) {
    const G = Bt.G, t = G.t, rng = Bt.rng;
    detect(Bt);
    if (t % 2 === 0) encirc(Bt);
    for (const u of G.units) {
      if (u.dead) continue;
      const T = UT[u.type];
      // 바라보는 쪽: 움직이면 가는 쪽, 맞붙으면 그 적, 옆구리를 계속 맞으면 천천히 돌아선다
      if (u.moved && u.st === 'ok') { const dx = u.x - u.px, dy = u.y - u.py; if (dx * dx + dy * dy > 0.01) u.fa = Math.atan2(dy, dx); }
      else if (u.blockBy) { const e = G.U.get(u.blockBy); if (e) u.fa = Math.atan2(e.y - u.y, e.x - u.x); }
      else if (u.flk && u.flkA && u.st === 'ok' && u.fm !== 'hoen') { const e = G.U.get(u.flkA); if (e && !e.dead) { const want = Math.atan2(e.y - u.y, e.x - u.x), df = wrap(want - u.fa), rate = u.type === 'c' ? 0.6 : 0.3; if (G.t - (u.flkT0 || G.t) >= 2) u.fa = wrap(u.fa + clamp(df, -rate, rate)); u.flkT0 = u.flkT0 || G.t; } }
      if (!u.flk) u.flkT0 = 0;
      if (!u.combat) { u.clash = 0; u.chgHit = 0; }
      // 심리
      let d = u.psyD || 0; u.psyD = 0;
      if (d < 0) d *= ({ calm: 0.7, cautious: 1.25, rash: 0.9, bold: 0.85 }[u.cm.per] || 1) * (hasT(u, '鼓') ? 0.75 : 1) * ((u.cmdK || 1) > 1 ? 0.8 : 1);
      u.psy += d;
      const dh = (u.hpL == null ? u.hp : u.hpL) - u.hp; if (dh > 0) u.psy -= dh * 1.4; u.hpL = u.hp;
      if (u.flk === 2) u.psy -= 2.5; else if (u.flk === 1) u.psy -= 1;
      u.flk = 0;
      if (u.enc >= 7) { u.psy -= 2.5; u.noRec = 1; u.org = Math.max(0, u.org - T.org * 0.003); } else { u.noRec = 0; if (u.enc >= 5) u.psy -= 0.8; }
      // 기댈 곳: 장수의 됨됨이 + 곁의 장수 − 지친 정도 − 잃은 병사
      const base = psyBase(u) + ((u.cmdK || 1) > 1 ? 6 : 0) - 32 * (1 - u.org / T.org) - (100 - u.hp) * 0.25;
      u.psy += (base - u.psy) * (u.combat ? 0.02 : 0.05);
      if (u.combat) u.psy -= u.cm.per === 'calm' ? 0.2 : 0.35;
      u.psy = clamp(u.psy, -100, 100);
      if (mood(u) === 'fear' && u.combat) u.org = Math.max(0, u.org - T.org * 0.004);
      if (u.st !== 'ok') continue;
      u.calmRt = 0; u.panic = 0;
      // 무너짐: 공포가 극에 달하면
      if (u.psy < -72 && u.combat && rng() < 0.05) { u.panic = 1; startRetreat(G, u); ev(Bt, 'panic', u.side, `${u.nm} 공포에 질려 무너집니다`, false, u.id); continue; }
      // 신중한 장수는 일찍 물린다 (덜 잃는다)
      if (u.cm.per === 'cautious' && u.combat && u.org < T.org * 0.2 && u.psy < 10 && !u.enc) { u.calmRt = 1; startRetreat(G, u); u.trapped = false; ev(Bt, 'cautious', u.side, `${u.cm.ldr}의 명으로 ${josaW(u.nm, '이', '가')} 질서 있게 물러납니다`, false, u.id); continue; }
      // 포위되어 항복
      if (u.enc >= 7 && u.org < T.org * 0.25 && u.hp < 60 && u.psy < -40 && rng() < 0.15) { killUnit(G, u, '포위되어 항복'); ev(Bt, 'surr', 3 - u.side, `${u.nm}${jo(u.nm, '이', '가')} 포위 속에서 항복했습니다`, true, u.id); continue; }
      // 성향: 저돌·용맹한 부장은 명을 기다리지 않고 덤비기도 한다
      if (t % 6 === 0 && !u.wait && !u.hid && !u.combat && u.ord && u.ord.ty === 'hold' && u.psy > -10 && (u.type === 'i' || u.type === 'c') && (u.cm.per === 'rash' || u.cm.per === 'bold')) {
        let best = null, bd = 24; for (const e of G.units) { if (e.dead || e.side === u.side || e.hid || e.st === 'rail') continue; const dd = hyp(e.x - u.x, e.y - u.y); if (dd < bd) { bd = dd; best = e; } }
        if (best) {
          let p = u.cm.per === 'rash' ? 0.22 : 0.06; if (u.side === Bt.ps) { const h = hqUnit(Bt, u.side); if (h && hyp(h.x - u.x, h.y - u.y) < cmdR(Bt, u.side)) p *= 0.25; }
          if (u.gen) p *= 0.3;
          if (rng() < p) { cmdAttackUnit(G, [u], best); u.selfChg = t; u.pend = null; if (u.side === Bt.ps || !Bt.selfN || t - Bt.selfN > 20) { Bt.selfN = t; ev(Bt, 'self', u.side, `${u.cm.ldr} 휘하 ${josaW(u.nm, '이', '가')} 명을 기다리지 않고 ${best.nm}에 덤벼듭니다!`, u.side === Bt.ps, u.id); } }
        }
      }
      if (u.selfChg && t - u.selfChg > 20) u.selfChg = 0;
    }
    // 추격: 기마대와 추격 특기
    for (const u of G.units) {
      if (u.dead || u.st !== 'retreat') continue;
      let k = 0;
      for (const e of G.units) { if (e.dead || e.side === u.side || e.st !== 'ok' || (e.type !== 'c' && !hasT(e, '追'))) continue; if (Math.abs(e.x - u.x) < 8 && Math.abs(e.y - u.y) < 8 && hyp(e.x - u.x, e.y - u.y) < 8) k += (e.type === 'c' ? 0.9 : 0.3) * (hasT(e, '追') ? 1.5 : 1); }
      if (k) { u.hp -= Math.min(k, 2.4) * (hasT(u, '殿') ? 0.55 : 1) * (u.calmRt ? 0.6 : 1) / Math.sqrt(u.sz || 1); u.combat = 2; }
    }
    // 총대장 본진
    for (const s of [1, 2]) {
      const h = Bt.hq && Bt.hq[s] != null ? G.units.find(u => u.gen && u.aid === Bt.hq[s]) : null;
      if (!h || Bt.hqDown && Bt.hqDown[s]) continue;
      if (h.dead || h.st !== 'ok') {
        (Bt.hqDown = Bt.hqDown || {})[s] = t;
        for (const u of G.units) if (!u.dead && u.side === s) shock(u, -18); else if (!u.dead) shock(u, 10);
        ev(Bt, 'hq', 3 - s, `${h.ldr}의 총대장 본진이 무너졌습니다! ${s === Bt.ps ? '전령이 길을 잃고 명령이 더디 닿습니다' : '적진이 크게 술렁입니다'}`, true, h.id);
      }
    }
    if (Bt.hqDown) for (const s of [1, 2]) { const h = Bt.hqDown[s] != null && G.units.find(u => u.gen && u.aid === Bt.hq[s]); if (h && !h.dead && h.st === 'ok' && t - Bt.hqDown[s] > 5) { delete Bt.hqDown[s]; ev(Bt, 'hq', s, `${h.ldr}의 본진이 다시 깃발을 세웠습니다`, false, h.id); } }
    // 적 지휘부의 계략
    if (t % 5 === 0) aiStrat(Bt);
  }
  // 무너진 대 둘레의 심리 (onRetreat 에서)
  function onRout(Bt, u) {
    const G = Bt.G;
    for (const v of G.units) {
      if (v.dead || v === u) continue; const d = hyp(v.x - u.x, v.y - u.y);
      if (v.side === u.side && d < 13) shock(v, -12); else if (v.side !== u.side && d < 16) shock(v, 7);
    }
    if (u.gen) for (const v of G.units) if (!v.dead && v.aid === u.aid && v !== u) shock(v, -22);
  }
  function aiStrat(Bt) {
    const G = Bt.G;
    for (const s of [1, 2]) {
      if (!G.aiSides.includes(s) || !Bt.st) continue;
      const mine = G.units.filter(u => !u.dead && u.side === s && u.st === 'ok'); if (!mine.length) continue;
      // 복병: 적이 곁을 지나거나 아군과 맞붙어 옆을 보이면 들고 일어난다. 작전이 공세로 바뀌면 숨기를 그만둔다
      for (const u of mine) {
        if (!u.hid) continue; let e = null, ed = 1e9; for (const v of G.units) if (!v.dead && v.side !== s && !v.hid && v.st !== 'rail') { const d = hyp(v.x - u.x, v.y - u.y); if (d < ed) { ed = d; e = v; } }
        const P = Bt.plan && Bt.plan[s];
        if (e && ed < 26 && e.combat) { springAmb(Bt, u); cmdAttackUnit(G, [u], e); }
        else if (P && P.k !== 'hold' && P.k !== 'lure' && P.k !== 'delay') u.hid = false;
      }
      const avg = mine.reduce((a, u) => a + u.psy, 0) / mine.length;
      const ri = rallyInfo(Bt, s);
      if (ri.ok && (avg < -12 || mine.some(u => u.wait === 'loy' && u.aid !== ri.h.aid && hyp(u.x - ri.h.x, u.y - ri.h.y) < ri.R)) && G.t > 15) rally(Bt, s);
      const di = discordInfo(Bt, s), me = hqUnit(Bt, s);
      if (di.ok && G.t >= 20 && me && me.gs.i >= 68) {
        const seen = new Set(); let best = null, bp = 0;
        for (const u of G.units) { if (u.dead || u.side === s || seen.has(u.aid) || u.wait) continue; seen.add(u.aid); const p = discordChance(Bt, s, u.aid); if (p > bp) { bp = p; best = u.aid; } }
        if (best != null && bp >= 0.35) discord(Bt, s, best);
      }
    }
  }
  // 적 복병: 계략에 밝은 적장은 숲·마을에 한 대를 숨긴다
  function aiAmbush(Bt, s) {
    const G = Bt.G, M = Bt.M, us = G.units.filter(u => u.side === s && !u.dead && !u.gen && (u.type === 'i' || u.type === 'c' || u.type === 's'));
    const lim = Bt.st[s].ambush.n; let n = 0;
    // 적이 다가올 싸움에서만 숨긴다 (나아가 칠 작전이면 한 대라도 더 전열에 세운다)
    const P = Bt.plan && Bt.plan[s]; if (P && P.k !== 'hold' && P.k !== 'lure') return;
    const fr = s === Bt.ps ? -1 : 1, front = us.reduce((m, u) => Math.max(m, u.y * fr), -1e9);
    const smart = us.filter(u => u.gs.i >= 75 || hasT(u, '伏') || hasT(u, '謀')); if (!smart.length) return;
    const [z0, z1] = Bt.zone[s], ylo = Math.min(z0, z1), yhi = Math.max(z0, z1);
    const cells = []; for (let i = 0; i < M.N; i++) { const t = M.grid[i] & 7; if (!M.pass[i] || (t !== T_FOREST && t !== T_URBAN)) continue; const y = M.cy(i), x = M.cx(i); if (y < ylo || y > yhi || x < 6 || x > M.W - 6) continue; if (y * fr > front + 8 || !us.some(u => hyp(u.x - x, u.y - y) < 26)) continue; cells.push(i); } // 전열에서 외떨어지지 않은 숲·마을
    if (!cells.length) return;
    for (const u of smart.sort((a, b) => (hasT(b, '伏') ? 1 : 0) - (hasT(a, '伏') ? 1 : 0))) {
      if (n >= Math.min(lim, 2) || Bt.rng() > 0.7) break;
      // 앞쪽 측면의 숲일수록 좋다
      let best = -1, bs = -1e9; for (const i of cells) { const x = M.cx(i), y = M.cy(i); const sc = -Math.abs(y - (s === Bt.ps ? ylo : yhi)) * 0.6 + Math.abs(x - M.W / 2) * 0.25 - hyp(x - u.x, y - u.y) * 0.6 + (G.units.some(v => v.hid && hyp(v.x - x, v.y - y) < 20) ? -99 : 0); if (sc > bs) { bs = sc; best = i; } }
      if (best < 0) break;
      u.x = u.px = u.hx = M.cx(best); u.y = u.py = u.hy = M.cy(best); u.hid = true; n++;
    }
  }
  // 회전을 열 때: 총대장, 계략 횟수, 적의 진형·복병, 척후
  function setup(Bt, A) {
    const G = Bt.G; Bt.hq = {};
    for (const s of [1, 2]) {
      const as = A[s].filter(a => G.units.some(u => u.aid === a.id)); if (!as.length) continue;
      const hq = as.find(a => a.hq) || as.reduce((b, a) => CSIM.menOf(a) > CSIM.menOf(b) ? a : b, as[0]);
      Bt.hq[s] = hq.id;
    }
    initStrat(Bt);
    const r = strength(Bt, Bt.es) / Math.max(1, strength(Bt, Bt.ps));
    // 적 총대장이 작전을 고르고, 작전에 맞춰 진형을 짠다 (plan.js)
    const k = typeof PLAN !== 'undefined' ? PLAN.choose(Bt, Bt.es) : null;
    if (!Bt.hist) for (const a of A[Bt.es]) layout(Bt, a.id, k ? PLAN.formation(Bt, a, k) : aiFormation(Bt, a, r));
    // 시뮬레이션: 사람이 없으므로 아래편도 똑같이 작전을 고르고 진형을 짠다
    if (Bt.both) { const k2 = PLAN.choose(Bt, Bt.ps); if (!Bt.hist) for (const a of A[Bt.ps]) layout(Bt, a.id, PLAN.formation(Bt, a, k2)); }
    if (k) PLAN.begin(Bt); // 척후 보고는 배치 때 들어온다
    aiAmbush(Bt, Bt.es);
  }
  // 싸움을 시작할 때: 척후가 적 복병을 알아챌 수도 있다
  function begin(Bt) {
    const G = Bt.G, s = Bt.ps, me = sideBest(Bt, s, 'i');
    const hid = G.units.filter(u => u.hid && u.side !== s && !u.dead);
    for (const u of hid) if (Bt.rng() < clamp((me.i - 55) / 60 + (sideHas(Bt, s, '伏') ? 0.2 : 0), 0, 0.8)) reveal(Bt, u, '척후의 눈에 띄었습니다');
    if (G.aiSides.includes(Bt.ps)) aiAmbush(Bt, Bt.ps);
    for (const s2 of [1, 2]) for (const u of G.units) if (!u.dead && u.side === s2 && u.wait === 'loy' && !Bt.waitMsg?.[u.aid]) { (Bt.waitMsg = Bt.waitMsg || {})[u.aid] = 1; ev(Bt, 'wait', s2, `${josaW(u.cm.ldr, '이', '가')} 싸움에 나서지 않고 형세를 관망합니다 (의리 ${u.cm.loy})`, s2 === Bt.ps, u.id); }
  }
  return { isNight, DR, drv, FM, STRAT, MOOD, mood, psyK, initUnit, subGens, melee, ret, fireK, pre, post, onRout, relay, relayDir, cancel, recallDir, pendDir, springAmb, delay, cmdR, hqUnit, layout, setup, begin, canAmbush, setAmbush, coverOK, rally, rallyInfo, discord, discordInfo, discordChance, strength, OF, LEAD };
})();
