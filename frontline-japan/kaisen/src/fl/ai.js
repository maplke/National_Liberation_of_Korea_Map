'use strict';
/* ============================================================
   작전 AI — 전선 배치, 돌파 집단, 예비대 반격, 포위망 탈출
   ============================================================ */
const AI = (() => {
  const { UT, hyp, clamp } = SIM;
  const str = u => (u.hp / 100) * (0.3 + 0.7 * u.org / UT[u.type].org) * u.q * (UT[u.type].atk + UT[u.type].def) / 22;
  const isMobile = u => !!UT[u.type].mob; // 회전: 기마대

  function isAuto(G, u) {
    if (G.slots) { const sl = G.slots[u.pl]; if (!sl || !sl.human) return true; }
    else if (u.side !== G.player) return true;
    const c = G.F.get(u.f); if (!c) return false; if (c.auto) return true;
    const a = G.F.get(c.par); return !!(a && a.auto);
  }
  function posture(G, side) {
    const f = G.sc.ai && G.sc.ai[side]; let p = f ? f(G, G.t / 24) : 'auto';
    let mine = 0, theirs = 0;
    for (const u of G.units) if (!u.dead) { if (u.side === side) mine += str(u); else theirs += str(u); }
    if (p === 'auto') p = mine > theirs * 1.35 ? 'attack' : 'defend';
    if (p === 'attack' && mine < theirs * 0.45) p = 'defend';
    return p;
  }
  // 아군 점령지 가운데 적 점령지와 맞닿은 셀
  function frontCells(G, side) {
    const M = G.M, own = G.own, gw = M.gw, out = [];
    for (let i = 0; i < M.N; i++) {
      if (own[i] !== side || !M.pass[i]) continue;
      const x = i % gw, y = (i / gw) | 0; let f = false;
      for (let dy = -1; dy <= 1 && !f; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= gw || yy >= M.gh) continue;
        const o = own[yy * gw + xx]; if (o && o !== side && M.pass[yy * gw + xx]) { f = true; break; }
      }
      if (f) out.push(i);
    }
    return out;
  }
  // 고른 간격의 표본
  function sample(G, cells, spacing) {
    const M = G.M; const pts = []; if (!cells.length) return pts;
    const xs = cells.map(c => M.cx(c)), ys = cells.map(c => M.cy(c));
    const dmin = new Float32Array(cells.length).fill(1e9);
    let k = 0; // 첫 점: 가장 북쪽-서쪽
    for (let i = 1; i < cells.length; i++) if (xs[i] + ys[i] < xs[k] + ys[k]) k = i;
    for (let it = 0; it < 400; it++) {
      pts.push(cells[k]); let best = -1, bd = 0;
      for (let i = 0; i < cells.length; i++) { const d = hyp(xs[i] - xs[k], ys[i] - ys[k]); if (d < dmin[i]) dmin[i] = d; if (dmin[i] > bd) { bd = dmin[i]; best = i; } }
      if (bd < spacing || best < 0) break; k = best;
    }
    return pts;
  }
  // 셀에서 적 쪽 방향
  function enemySide(G, side, c) {
    const M = G.M, gw = M.gw; const x = c % gw, y = (c / gw) | 0; let vx = 0, vy = 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= gw || yy >= M.gh) continue;
      const o = G.own[yy * gw + xx]; if (o && o !== side) { vx += dx; vy += dy; }
    }
    const l = hyp(vx, vy) || 1; return [vx / l, vy / l];
  }
  function goTo(G, u, x, y, ty) {
    const M = G.M; let c = M.cell(x, y);
    if (!M.pass[c]) { c = SIM.nearestPass(M, c, 6); if (c < 0) return; x = M.cx(c); y = M.cy(c); }
    // 목적지가 조금만 바뀌었으면 기존 경로를 그대로 쓴다
    const tol = ty === 'line' ? 12 : 8;
    if (u.ord.tx != null && hyp(u.ord.tx - x, u.ord.ty2 - y) < tol && (u.path || hyp(u.x - x, u.y - y) < tol)) return;
    if (hyp(u.x - x, u.y - y) < 3) { u.ord = { ty: 'hold', tx: x, ty2: y }; u.path = null; return; }
    // 같은 곳으로 가는 길을 최근에 못 찾았으면 하루 동안 다시 찾지 않는다
    if (u.pathFail && G.t - u.pathFail.t < 24 && hyp(u.pathFail.x - x, u.pathFail.y - y) < 15) return;
    if (SIM.setPath(G, u, x, y, ty === 'line')) { u.ord = { ty: ty || 'move', tx: x, ty2: y, ai: 1 }; u.pathFail = null; }
    else u.pathFail = { t: G.t, x, y };
  }
  function hold(u) { if (u.ord.ty !== 'hold' || u.path) { u.ord = { ty: 'hold', tx: u.x, ty2: u.y }; u.path = null; } }
  function kmeans(us, k) {
    if (us.length <= k) return us.map(u => [u]);
    let cs = []; for (let i = 0; i < k; i++) { const u = us[Math.floor(i * us.length / k)]; cs.push([u.x, u.y]); }
    let groups;
    for (let it = 0; it < 8; it++) {
      groups = cs.map(() => []);
      for (const u of us) { let b = 0, bd = 1e9; cs.forEach((c, i) => { const d = hyp(c[0] - u.x, c[1] - u.y); if (d < bd) { bd = d; b = i; } }); groups[b].push(u); }
      cs = groups.map((g, i) => g.length ? [g.reduce((s, u) => s + u.x, 0) / g.length, g.reduce((s, u) => s + u.y, 0) / g.length] : cs[i]);
    }
    return groups.filter(g => g.length);
  }

  // 함정: 아군과 맞붙은 적이나 해안 가까운 적을 사거리에 넣을 수 있는 바다로 간다
  function shipPlan(G, side, autoOnly) {
    const M = G.M, R = SIM.navRange(G);
    const ships = G.units.filter(u => !u.dead && u.side === side && UT[u.type].naval && (autoOnly ? isAuto(G, u) : true));
    if (!ships.length) return;
    const foes = G.units.filter(e => !e.dead && e.side !== side && e.st !== 'rail' && !e.hid && !UT[e.type].naval);
    const friends = G.units.filter(u => !u.dead && u.side === side && !UT[u.type].naval);
    const cand = [];
    for (const e of foes) {
      const c = SIM.nearestSea(M, M.cell(e.x, e.y), Math.ceil(R / M.cs)); if (c < 0) continue;
      const dSea = hyp(M.cx(c) - e.x, M.cy(c) - e.y); if (dSea > R * 0.6) continue;
      let fr = 1e9; for (const f of friends) fr = Math.min(fr, hyp(f.x - e.x, f.y - e.y));
      // 아군이 관측할 수 있는 적, 맞붙은 적을 먼저
      const w = (e.combat > 0 && fr < 14 ? 3 : fr < 13 ? 2 : 1) * (1 + (1 - e.org / UT[e.type].org));
      cand.push({ e, c, w, n: 0 });
    }
    for (const u of ships) {
      if (u.org < UT[u.type].org * 0.25) continue;
      if (u.fireT != null && G.t - u.fireT <= 2 && !u.path) continue; // 쏘고 있으면 자리를 지킨다
      let best = null, bs = 0;
      for (const k of cand) { const d = hyp(M.cx(k.c) - u.x, M.cy(k.c) - u.y); const sc = k.w / (1 + d / 60) / (1 + k.n * 1.5); if (sc > bs) { bs = sc; best = k; } }
      if (!best) continue; best.n++;
      // 표적에서 사거리 절반쯤 떨어진 바다 칸
      const e = best.e; let tc = best.c, td = 1e9; const Rc = Math.ceil(R * 0.6 / M.cs), x0 = Math.floor(e.x / M.cs), y0 = Math.floor(e.y / M.cs);
      for (let dy = -Rc; dy <= Rc; dy++) for (let dx = -Rc; dx <= Rc; dx++) { const x = x0 + dx, y = y0 + dy; if (x < 0 || y < 0 || x >= M.gw || y >= M.gh) continue; const j = y * M.gw + x; if (!M.sea[j]) continue; const d = hyp(M.cx(j) - e.x, M.cy(j) - e.y); const s2 = Math.abs(d - R * 0.45) + hyp(M.cx(j) - u.x, M.cy(j) - u.y) * 0.05; if (d < R * 0.7 && s2 < td) { td = s2; tc = j; } }
      const tx = M.cx(tc), ty = M.cy(tc);
      if (u.ord.tx != null && hyp(u.ord.tx - tx, u.ord.ty2 - ty) < 4 && (u.path || hyp(u.x - tx, u.y - ty) < 4)) continue;
      if (SIM.setPath(G, u, tx, ty)) u.ord = { ty: 'move', tx, ty2: ty, ai: 1 };
    }
  }
  function plan(G, side, autoOnly) {
    const M = G.M;
    const nav = u => UT[u.type].naval;
    shipPlan(G, side, autoOnly);
    const mine = G.units.filter(u => !u.dead && u.side === side && u.st === 'ok' && !nav(u) && !u.pin && (autoOnly ? isAuto(G, u) : true)); // pin: 시나리오가 묶어 둔 농성 부대
    if (!mine.length) return;
    const all = G.units.filter(u => !u.dead && u.side === side && u.st !== 'rail' && !nav(u));
    const enemies = G.units.filter(e => !e.dead && e.side !== side && e.st !== 'rail' && !e.hid && !nav(e));
    const P = posture(G, side); const S = G.aiState[side]; S.posture = P;
    const sup = G.sup[side];
    const F = frontCells(G, side);
    const used = new Set();

    // 1) 포위된 사단: 보급선 쪽으로 돌파
    for (const u of mine) {
      if (u.supLine !== 0 || u.oos < 6) continue;
      let best = -1, bd = 1e9; const R = 30, x0 = Math.floor(u.x / M.cs), y0 = Math.floor(u.y / M.cs);
      for (let dy = -R; dy <= R; dy += 1) for (let dx = -R; dx <= R; dx += 1) {
        const xx = x0 + dx, yy = y0 + dy; if (xx < 0 || yy < 0 || xx >= M.gw || yy >= M.gh) continue;
        const j = yy * M.gw + xx; if (G.own[j] !== side || sup[j] < 0.3) continue; const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = j; }
      }
      if (best >= 0) { goTo(G, u, M.cx(best), M.cy(best), 'move'); used.add(u.id); }
    }

    // 2) 전선 표본과 위협도
    const frontKm = F.length * M.cs * 0.75;
    const lineUnits = mine.filter(u => !used.has(u.id) && !isMobile(u));
    const mobile = mine.filter(u => !used.has(u.id) && isMobile(u));
    for (const u of mine) if (u.type === 'g') { hold(u); used.add(u.id); }
    const spacing = clamp(frontKm / Math.max(1, lineUnits.length + (P === 'defend' ? mobile.length * 0.5 : 0)) * 1.1, 14, 70);
    const pts = sample(G, F, spacing).map(c => {
      const x = M.cx(c), y = M.cy(c); let th = 0, ownS = 0;
      for (const e of enemies) { const d = hyp(e.x - x, e.y - y); if (d < 40) th += str(e) * (1 - d / 50); }
      for (const u of all) { const d = hyp(u.x - x, u.y - y); if (d < 30) ownS += str(u); }
      return { c, x, y, th, ownS, need: 0.55 + th * 1.05, dir: enemySide(G, side, c) };
    });
    const ownAt = (x, y, r) => { let s = 0; for (const u of all) if (hyp(u.x - x, u.y - y) < r) s += str(u); return s; };
    const enAt = (x, y, r) => { let s = 0; for (const e of enemies) if (hyp(e.x - x, e.y - y) < r) s += str(e); return s; };

    // 3) 돌파 집단 (공세 시 기동 사단)
    const objs = [];
    const fo = G.sc.aiObj && G.sc.aiObj[side];
    let ow = null;
    for (let ahead = 0; fo && ahead <= 90 && !objs.length; ahead += 10) {
      ow = fo(G.t / 24 + ahead, G); if (!ow) break;
      for (const nm in ow) { const c = M.CITY[nm]; if (c && G.own[c.cell] && G.own[c.cell] !== side) objs.push({ nm, x: c.x, y: c.y, vp: ow[nm] }); }
    }
    if (!objs.length) for (const nm in G.sc.vp) { const c = M.CITY[nm]; if (c && G.own[c.cell] && G.own[c.cell] !== side) objs.push({ nm, x: c.x, y: c.y, vp: G.sc.vp[nm] }); }
    if (P === 'attack' && mobile.length) {
      // 돌파 집단은 편제(군) 단위로 짠다. 편제가 없거나 너무 작은 사단은 가까운 집단에 붙인다
      const byArmy = new Map(), loose = [];
      for (const u of mobile) { const c = G.F.get(u.f); const a = c && (G.F.get(c.par) || c); if (a) { if (!byArmy.has(a.id)) byArmy.set(a.id, []); byArmy.get(a.id).push(u); } else loose.push(u); }
      let groups = [...byArmy.values()];
      const big = groups.filter(g => g.length >= 3); for (const g of groups) if (g.length < 3) loose.push(...g);
      groups = big.length ? big : kmeans(mobile, clamp(Math.round(mobile.length / 6), 1, 3));
      if (big.length) for (const u of loose) { let b = groups[0], bd = 1e9; for (const g of groups) { const d = hyp(g[0].x - u.x, g[0].y - u.y); if (d < bd) { bd = d; b = g; } } if (bd < 250) b.push(u); }
      // 너무 멀리 흩어진 집단은 둘로 나눈다
      groups = groups.flatMap(g => { const xs = g.map(u => u.x), ys = g.map(u => u.y); return (Math.max(...xs) - Math.min(...xs) > 260 || Math.max(...ys) - Math.min(...ys) > 260) && g.length >= 4 ? kmeans(g, 2) : [g]; });
      const taken = new Set();
      S.spear = [];
      for (const g of groups) {
        const cx = g.reduce((s, u) => s + u.x, 0) / g.length, cy = g.reduce((s, u) => s + u.y, 0) / g.length;
        const avgOrg = g.reduce((s, u) => s + u.org / UT[u.type].org, 0) / g.length;
        const avgSup = g.reduce((s, u) => s + u.sup, 0) / g.length;
        const avgLine = g.reduce((s, u) => s + (u.supLine == null ? 1 : u.supLine), 0) / g.length;
        let best = null, bs = -1;
        for (const o of objs) {
          const d = hyp(o.x - cx, o.y - cy);
          // 경로 위 적 전력 (앞쪽 120km)
          let res = 0; const L = Math.min(d, 120);
          for (const e of enemies) { const t = clamp(((e.x - cx) * (o.x - cx) + (e.y - cy) * (o.y - cy)) / (d * d || 1), 0, L / (d || 1)); const px = cx + (o.x - cx) * t, py = cy + (o.y - cy) * t; if (hyp(e.x - px, e.y - py) < 25) res += str(e); }
          const s = o.vp / (d + 150) * (taken.has(o.nm) ? 0.4 : 1) * (d < 40 ? 1.5 : 1) / (1 + res * 0.35);
          if (s > bs) { bs = s; best = o; }
        }
        let tx, ty;
        if (best) { taken.add(best.nm); tx = best.x; ty = best.y; }
        else { let be = null, bd = 1e9; for (const e of enemies) { const d = hyp(e.x - cx, e.y - cy); if (d < bd) { bd = d; be = e; } } if (!be) continue; tx = be.x; ty = be.y; }
        // 너무 멀면 중간 목표 (보급 고려)
        // 보급선이 약할수록 짧게 끊어 나간다
        const dist = hyp(tx - cx, ty - cy); const leg = (typeof AIF !== 'undefined' && AIF.noleg) ? 160 : 160 * clamp((avgLine - 0.1) / 0.6, 0.3, 1);
        if (dist > leg) { tx = cx + (tx - cx) / dist * leg; ty = cy + (ty - cy) / dist * leg; }
        S.spear.push({ x: tx, y: ty, nm: best ? best.nm : '', cx, cy });
        let dx = tx - cx, dy = ty - cy; const l = hyp(dx, dy) || 1; const px = -dy / l, py = dx / l;
        g.forEach((u, i) => {
          used.add(u.id);
          const tired = avgOrg < 0.4 || (S.rest && S.rest[g[0].id] && avgOrg < 0.7);
          (S.rest = S.rest || {})[g[0].id] = tired;
          if (tired || (avgSup < 0.15 && u.sup < 0.2) || u.org < UT[u.type].org * 0.25 || (!(typeof AIF !== 'undefined' && AIF.noleg) && avgLine < 0.15)) { hold(u); return; }
          const off = (i - (g.length - 1) / 2) * 9;
          goTo(G, u, tx + px * off, ty + py * off, 'off');
        });
      }
    }

    // 3a) 포위된 아군 구출: 고립된 아군 곁의 적 사단을 바깥의 부대가 친다 (공세 중인 쪽만)
    const AF = typeof AIF !== 'undefined' ? AIF : {};
    if (AF.relief === 'all' || ((AF.relief || 'attack') === 'attack' && P === 'attack')) {
      const trapped = all.filter(u => u.supLine === 0 && u.oos >= 6);
      if (trapped.length) {
        const blockers = new Map();
        for (const t of trapped) for (const e of enemies) { const d = hyp(e.x - t.x, e.y - t.y); if (d < 30 && e.st === 'ok') blockers.set(e.id, e); }
        const helpers = mine.filter(u => !used.has(u.id) && u.supLine > 0.25 && u.org > UT[u.type].org * 0.5);
        for (const e of [...blockers.values()].sort((a, b) => str(a) - str(b))) {
          const cand = helpers.filter(u => !used.has(u.id) && hyp(u.x - e.x, u.y - e.y) < 110).sort((a, b) => hyp(a.x - e.x, a.y - e.y) - hyp(b.x - e.x, b.y - e.y)).slice(0, 2);
          let have = 0; for (const u of cand) have += str(u);
          if (!cand.length || have < str(e) * 0.8) continue;
          for (const u of cand) { used.add(u.id); if (u.ord.ty !== 'atk' || u.ord.tgt !== e.id) SIM.cmdAttackUnit(G, [u], e); }
        }
      }
    }
    // 3b) 포위망 소탕: 보급이 끊긴 적 사단을 가까운 보병이 친다
    const cut = enemies.filter(e => e.supLine === 0 && e.oos >= 6);
    if (cut.length) {
      const pool = mine.filter(u => !used.has(u.id) && u.org > UT[u.type].org * 0.45 && u.sup > 0.2 && u.type !== 'g');
      const load = new Map();
      cut.sort((a, b) => str(a) - str(b));
      for (const e of cut) {
        const cand = pool.filter(u => !used.has(u.id) && hyp(u.x - e.x, u.y - e.y) < 90)
          .sort((a, b) => (hyp(a.x - e.x, a.y - e.y) + (isMobile(a) ? 30 : 0)) - (hyp(b.x - e.x, b.y - e.y) + (isMobile(b) ? 30 : 0)));
        let have = 0; const pick = [];
        for (const u of cand) { if (pick.length >= 3 || have > str(e) * 1.8) break; pick.push(u); have += str(u); }
        if (!pick.length || have < str(e) * 0.9) continue;
        for (const u of pick) { used.add(u.id); if (u.ord.ty !== 'atk' || u.ord.tgt !== e.id) SIM.cmdAttackUnit(G, [u], e); }
        load.set(e.id, pick.length);
      }
      S.pockets = load.size;
    }
    // 3c) 아군 전선 뒤에 남은 적 거점 도시(보급이 끊긴 곳)는 근처 보병이 접수한다
    {
      const esup2 = G.sup[3 - side];
      for (const nm in G.sc.vp) {
        const c = M.CITY[nm]; if (!c || G.own[c.cell] !== 3 - side || esup2[c.cell] > 0) continue;
        const cand = mine.filter(u => !used.has(u.id) && !isMobile(u) && u.org > UT[u.type].org * 0.4 && hyp(u.x - c.x, u.y - c.y) < 160)
          .sort((a, b) => hyp(a.x - c.x, a.y - c.y) - hyp(b.x - c.x, b.y - c.y)).slice(0, 2);
        for (const u of cand) { used.add(u.id); goTo(G, u, c.x, c.y, 'off'); }
      }
    }

    // 4) 방어 시: 기동 예비대 반격
    if (P === 'defend' && mobile.length) {
      const threats = [];
      for (const e of enemies) {
        const c = M.cell(e.x, e.y); let ownN = 0, tot = 0; const x0 = c % M.gw, y0 = (c / M.gw) | 0;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const xx = x0 + dx, yy = y0 + dy; if (xx < 0 || yy < 0 || xx >= M.gw || yy >= M.gh) continue; const j = yy * M.gw + xx; if (!M.pass[j]) continue; tot++; if (G.own[j] === side) ownN++; }
        const weak = e.org / UT[e.type].org < 0.4 || e.st === 'retreat';
        if (tot && (ownN / tot > 0.55 || (weak && ownN / tot > 0.3))) threats.push({ e, s: str(e) * (weak ? 1.6 : 1), n: 0 });
      }
      threats.sort((a, b) => b.s - a.s);
      for (const u of mobile) {
        if (u.org < UT[u.type].org * 0.5 || (G.sc.aiGarMobile && u.garrison)) continue;
        let best = null, bs = -1;
        for (const t of threats) { if (t.n >= 2) continue; const d = hyp(t.e.x - u.x, t.e.y - u.y); if (d > 180) continue; const sc = t.s / (d + 40); if (sc > bs) { bs = sc; best = t; } }
        if (best) {
          const loc = ownAt(best.e.x, best.e.y, 35) + str(u); const en = enAt(best.e.x, best.e.y, 35);
          if (loc > en * 1.3) { best.n++; used.add(u.id); if (u.ord.ty !== 'atk' || u.ord.tgt !== best.e.id) SIM.cmdAttackUnit(G, [u], best.e); }
        }
      }
    }

    // 중점: 돌파 축 근처 전선
    const segD = (p, a) => { const vx = a.x - a.cx, vy = a.y - a.cy; const L = hyp(vx, vy) || 1; const t = clamp(((p.x - a.cx) * vx + (p.y - a.cy) * vy) / (L * L), -0.15, Math.min(1, 90 / L)); return hyp(p.x - (a.cx + vx * t), p.y - (a.cy + vy * t)); };
    for (const p of pts) { p.focus = P === 'attack' && (S.spear || []).some(a => segD(p, a) < 45); if (p.focus) p.need *= 2.2; }
    // 포위선: 맞은편 적 땅이 보급 단절 상태면 그 고리를 단단히 붙잡는다
    const esup = G.sup[3 - side];
    for (const p of pts) { const j = M.cell(p.x + p.dir[0] * M.cs * 2, p.y + p.dir[1] * M.cs * 2); if (G.own[j] === 3 - side && esup[j] === 0) { p.ring = true; p.need = Math.max(p.need, 1.2) * 1.6; } }
    // 4b) 방어 시: 적이 다가오는 거점 도시에 수비대를 넣는다 (점수가 클수록 많이)
    if (P === 'defend') {
      const pool = mine.filter(u => !used.has(u.id) && (G.sc.aiGarMobile || !isMobile(u)));
      const cities = [];
      for (const nm in G.sc.vp) { const c = M.CITY[nm]; if (!c || G.own[c.cell] !== side) continue; let md = 1e9; for (const e of enemies) md = Math.min(md, hyp(e.x - c.x, e.y - c.y)); if (md < (G.sc.aiCityKm || 160)) cities.push({ c, vp: G.sc.vp[nm], md }); }
      cities.sort((a, b) => b.vp / (a.md + 50) - a.vp / (b.md + 50));
      for (const ct of cities) {
        const want = Math.min(4, Math.max(1, Math.round(ct.vp / 6)));
        const here = all.filter(u => hyp(u.x - ct.c.x, u.y - ct.c.y) < 10 && (u.garrison === ct.c.nm || used.has(u.id))).length;
        let need = want - here; if (need <= 0) continue;
        const cand = pool.filter(u => !used.has(u.id) && hyp(u.x - ct.c.x, u.y - ct.c.y) < 140).sort((a, b) => (b.garrison === ct.c.nm) - (a.garrison === ct.c.nm) || hyp(a.x - ct.c.x, a.y - ct.c.y) - hyp(b.x - ct.c.x, b.y - ct.c.y));
        for (const u of cand) { if (need <= 0) break; used.add(u.id); u.garrison = ct.c.nm; need--; const a = (u.id * 2.39996) % 6.283, r = 4; goTo(G, u, ct.c.x + Math.cos(a) * r, ct.c.y + Math.sin(a) * r, 'move'); }
      }
      // 이미 자리 잡은 수비대는 그대로 둔다
      for (const u of pool) if (!used.has(u.id) && u.garrison) { const c = M.CITY[u.garrison]; if (c && G.own[c.cell] === side && hyp(u.x - c.x, u.y - c.y) < 10) { used.add(u.id); hold(u); } else u.garrison = null; }
    }

    // 5) 전선 배치
    const rest = mine.filter(u => !used.has(u.id));
    const need = pts.map(p => p.need);
    rest.sort((a, b) => str(b) - str(a));
    const assign = new Map();
    for (const u of rest) {
      let best = -1, bs = -1e9;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i]; const d = hyp(p.x - u.x, p.y - u.y);
        let s = need[i] / (1 + d / 70);
        if (u.aiPt && hyp(u.aiPt[0] - p.x, u.aiPt[1] - p.y) < spacing * 0.6) s *= 1.6;
        if (s > bs) { bs = s; best = i; }
      }
      if (best < 0) continue;
      need[best] -= Math.max(0.5, str(u)); assign.set(u.id, best);
    }
    for (const u of rest) {
      const i = assign.get(u.id); if (i == null) { hold(u); continue; }
      const p = pts[i]; u.aiPt = [p.x, p.y];
      let tx = p.x - p.dir[0] * 4, ty = p.y - p.dir[1] * 4;
      let ty_ = 'line';
      if (P === 'attack') {
        const ratio = (ownAt(p.x, p.y, 35) + 0.5) / (p.th + 0.3);
        const fresh = u.org > UT[u.type].org * 0.6 && u.sup > 0.25;
        if (fresh && (p.th < 0.25 || (p.focus && ratio > 1.0) || ratio > 1.7)) {
          let dx = p.dir[0], dy = p.dir[1];
          const sp = S.spear && S.spear.length ? S.spear.reduce((b, s) => hyp(s.x - p.x, s.y - p.y) < hyp(b.x - p.x, b.y - p.y) ? s : b) : null;
          if (sp && hyp(sp.x - p.x, sp.y - p.y) < 250) { const vx = sp.x - p.x, vy = sp.y - p.y, l = hyp(vx, vy) || 1; dx = dx * 0.5 + vx / l * 0.5; dy = dy * 0.5 + vy / l * 0.5; }
          tx = p.x + dx * 22; ty = p.y + dy * 22; ty_ = 'off';
        }
      } else if (P === 'defend') {
        // 국지 반격: 적이 지쳐 있으면 밀어낸다
        const e = SIM.nearestEnemy(G, u, 18);
        if (e && e.org < UT[e.type].org * 0.2 && u.org > UT[u.type].org * 0.75 && str(u) > str(e) * 1.5) { SIM.cmdAttackUnit(G, [u], e); continue; }
      }
      const far = hyp(tx - u.x, ty - u.y);
      if (far > 200 && SIM.railStart(G, u) >= 0 && u.combat === 0) { const r = SIM.cmdRail(G, [u], tx, ty); if (r.ok) continue; }
      goTo(G, u, tx, ty, ty_);
    }
  }
  return { plan, posture, isAuto, frontCells };
})();
