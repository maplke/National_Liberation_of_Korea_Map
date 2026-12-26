/* ===== sim.js : 모의전 연구소 화면 ===== */
(() => {
  'use strict';
  const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = n => Math.round(n).toLocaleString('en-US'), pct = v => Math.round(v * 100) + '%', clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const med = a => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y), i = (s.length - 1) / 2; return (s[Math.floor(i)] + s[Math.ceil(i)]) / 2; }, qt = (a, q) => { const s = a.slice().sort((x, y) => x - y); return s[Math.round((s.length - 1) * q)]; };
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const jo = (w, a, b) => { const c = String(w).charCodeAt(String(w).length - 1); return w + (c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? a : b); };

  /* ---------------- 일꾼 ---------------- */
  const POOL = []; let jid = 0; const WAIT = new Map(), QUEUE = []; let blobUrl = null, inline = null;
  const TAIL = `;onmessage=e=>{const{n,fn,arg}=e.data;try{const r=SIMU_CALL(fn,arg,p=>postMessage({n,p}));postMessage({n,r});}catch(x){postMessage({n,err:String(x&&x.message||x)});}};`;
  const CALL = `;const SIMU_CALL=(fn,a,tick)=>fn==='meta'?{sc:SIMU.meta(),mix:SIMU.mixes(),site:SIMU.SITE(),plan:SIMU.PLANS(),per:SIMU.PER(),hab:SIMU.HAB(),ent:SIMU.ENT()}:fn==='geo'?SIMU.geo(a):fn==='war'?SIMU.war(a,tick):SIMU.battle(a);`;
  function spawn() {
    const w = { busy: null, w: null };
    if (!blobUrl) blobUrl = URL.createObjectURL(new Blob([$('core').textContent + CALL + TAIL], { type: 'text/javascript' }));
    w.w = new Worker(blobUrl); w.w.onmessage = e => { const { n, r, p, err } = e.data, J = WAIT.get(n); if (p != null) { if (J && J.tick) J.tick(p); return; } w.busy = null; WAIT.delete(n); if (J) err ? J.no(new Error(err)) : J.ok(r); pump(); };
    w.w.onerror = e => { e.preventDefault(); const n = w.busy; w.busy = null; POOL.splice(POOL.indexOf(w), 1); const J = WAIT.get(n); WAIT.delete(n); if (J) (J.tried ? J.no(new Error('계산이 멈췄습니다')) : (J.tried = 1, runInline(J).then(J.ok, J.no))); };
    POOL.push(w); return w;
  }
  // 워커를 쓸 수 없는 창에서는 화면에서 바로 계산한다
  function runInline(J) {
    if (!inline) inline = new Promise((ok, no) => { const s = document.createElement('script'); s.textContent = $('core').textContent + CALL + ';window.__sim=SIMU_CALL;'; document.head.appendChild(s); window.__sim ? ok(window.__sim) : no(new Error('이 창에서는 계산을 돌릴 수 없습니다')); });
    return inline.then(f => new Promise(r => setTimeout(r, 30)).then(() => f(J.fn, J.arg, () => 0)));
  }
  const cap = clamp((navigator.hardwareConcurrency || 2) - 1, 1, 4);
  function pump() {
    while (QUEUE.length) {
      let w = POOL.find(w => !w.busy); if (!w) { if (POOL.length >= cap) return; try { w = spawn(); } catch (e) { const J = QUEUE.shift(); runInline(J).then(J.ok, J.no).then(pump); return; } }
      const J = QUEUE.shift(); w.busy = J.n; WAIT.set(J.n, J); w.w.postMessage({ n: J.n, fn: J.fn, arg: J.arg });
    }
  }
  const call = (fn, arg, tick) => new Promise((ok, no) => { QUEUE.push({ n: ++jid, fn, arg, ok, no, tick }); pump(); });
  function killAll() { for (const w of POOL) w.w.terminate(); POOL.length = 0; WAIT.clear(); QUEUE.length = 0; }

  /* ---------------- 상태 ---------------- */
  let W = null; const GEO = {}; const KEY = 'mojeon1'; let run = null; const RES = { war: null, bat: null }, PREV = { war: null, bat: null };
  let S = { tab: 'war', war: { id: 'rt09', picks: {}, k: { 1: 1, 2: 1 }, q: { 1: 1, 2: 1 }, ov: {}, n: 10, seed: 1, detail: true, days: 0 }, bat: null };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 저장 못 해도 돌아간다 */ } };
  const scn = id => W.sc.find(s => s.id === id), nm = (id, s) => scn(id).sides[s].nm;
  const roster = (id, s) => { const c = scn(id), L = c.armies.filter(a => a.side === s && a.st.known); for (const a of c.armies) if (a.side === s && !a.gar && !L.includes(a)) L.push(a); return L; };
  function leaders(id) { const c = scn(id), o = new Map(); for (const a of c.armies) if (!o.has(a.ldr)) o.set(a.ldr, a); for (const h of c.houses) for (const a of h.armies) if (!o.has(a.ldr)) o.set(a.ldr, a); return o; }
  function batDefault(id) {
    const s = d => ({ ldr: d.ldr, own: null, men: 8000, mix: d.mix || Object.keys(W.mix[scn(id).era].mix)[0], q: d.q, mor: 80, ent: 0, trap: false, aidMen: 0, aidAt: 60, aidDir: 'left' });
    const pick = s => roster(id, s).filter(a => !a.gar).sort((a, b) => b.men - a.men)[0];
    const pl = scn(id).places; return { id, place: pl.some(p => p.key === '세키가하라') ? '세키가하라' : pl[0].key, site: '', hour: 8, wx: '', att: 0, n: 20, seed: 1, side: { 1: s(pick(1)), 2: s(pick(2)) } };
  }

  /* ---------------- 조건 ---------------- */
  const opt = (v, t, cur) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(t)}</option>`;
  const seg = (path, cur, L) => `<div class="seg" role="group">${L.map(([v, t]) => `<button type="button" data-seg="${path}" data-v="${v}" aria-pressed="${String(v) === String(cur)}">${esc(t)}</button>`).join('')}</div>`;
  const rng = (id, path, lab, v, a, b, st, f) => `<div class="f"><div class="rng"><label for="${id}">${lab}</label><b data-out="${path}">${f(v)}</b></div><input type="range" id="${id}" data-p="${path}" data-f="${f === pct ? 'pct' : f === num ? 'num' : 'raw'}" min="${a}" max="${b}" step="${st}" value="${v}"></div>`;
  const raw = v => String(v);
  const numF = (id, path, lab, v, a, b, st) => `<div class="f"><label for="${id}">${lab}</label><input type="number" id="${id}" data-p="${path}" inputmode="numeric" min="${a}" max="${b}" step="${st || 1}" value="${v}"></div>`;
  const sel = (id, path, lab, o) => `<div class="f"><label for="${id}">${lab}</label><select id="${id}" data-p="${path}">${o}</select></div>`;
  const get = p => p.split('.').reduce((o, k) => o == null ? o : o[k], S), set = (p, v) => { const k = p.split('.'), l = k.pop(); k.reduce((o, x) => o[x] || (o[x] = {}), S)[l] = v; };
  const goBar = t => `<div class="go"><button class="btn pri" id="go">${t}</button><button class="btn" id="stop" hidden>멈추기</button></div>`;

  function warForm() {
    const w = S.war, c = scn(w.id), men = s => c.armies.reduce((t, a) => t + (a.side !== s || (w.ov[a.i] || {}).off ? 0 : (w.ov[a.i] && w.ov[a.i].men != null ? w.ov[a.i].men : a.men)), 0) * w.k[s] + c.houses.reduce((t, h) => t + (+(w.picks[h.id] || 0) === s ? h.men * w.k[s] : 0), 0);
    return `<div class="f"><label for="wSc">세계와 전쟁</label><select id="wSc" data-sc="war">${W.sc.map(x => opt(x.id, x.name, w.id)).join('')}</select><p class="sub">${c.id === 'rt09' ? '「열도전 통합 설정집」의 세계. 병력은 실효 석고 1만석당 250명이고, 능력치·병종 비율·거성 배치는 제안치입니다.' : `실제 역사를 바탕으로 한 전쟁. 병력은 통설을 따른 근사치, 능력치는 어림입니다.${c.events ? ' 때가 되면 역사의 사건이 일어납니다.' : ''}`}</p></div>`
      + [1, 2].map(s => `<div class="sd" style="--c:var(--s${s})"><h3><span>${esc(c.sides[s].nm)}</span><span data-men="${s}">${num(men(s))}명</span></h3>${rng('wk' + s, `war.k.${s}`, '병력', w.k[s], 0.4, 2, 0.05, pct)}${rng('wq' + s, `war.q.${s}`, '정예도', w.q[s], 0.7, 1.4, 0.05, pct)}</div>`).join('')
      + (c.houses.length ? `<details${Object.values(w.picks).some(v => +v) ? ' open' : ''}><summary>참전 가문</summary><div class="hs">${c.houses.map(h => `<div>${esc(h.nm)} <span class="sub">${num(h.men)}명</span><small>${esc(h.note)}</small></div>${seg(`war.picks.${h.id}`, w.picks[h.id] || 0, [[1, c.sides[1].nm.split(/[ ·]/)[0]], [0, '중립'], [2, c.sides[2].nm.split(/[ ·]/)[0]]])}`).join('')}</div><p style="height:12px"></p></details>` : '')
      + `<details><summary>군세별 병력</summary>${[1, 2].map(s => `<p class="lab dot" style="--c:var(--s${s})">${esc(c.sides[s].nm)}</p>${c.armies.filter(a => a.side === s).map(a => { const o = w.ov[a.i] || {}; return `<div class="arm"><input type="checkbox" data-off="${a.i}" aria-label="${esc(a.nm)} 참전"${o.off ? '' : ' checked'}><span>${esc(a.nm)}<br><span class="sub">${esc(a.ldr)}</span></span><input type="number" aria-label="${esc(a.nm)} 병력" data-am="${a.i}" min="100" max="60000" step="100" value="${o.men != null ? o.men : a.men}"></div>`; }).join('')}`).join('')}<button class="btn" id="ovReset" style="margin:6px 0 14px">처음 병력으로</button></details>`
      + `<div style="border-top:1px solid var(--line);padding-top:14px"><div class="two">${sel('wN', 'war.n', '판 수', [1, 5, 10, 20, 40, 80].map(n => opt(n, n + '판', w.n)).join(''))}${numF('wS', 'war.seed', '첫 씨앗', w.seed, 1, 999999)}</div>${numF('wD', 'war.days', `기한 (일, 기본 ${c.days})`, w.days || c.days, 10, 400)}<label class="ck"><input type="checkbox" data-c="war.detail"${w.detail ? ' checked' : ''}><span>1만 명 넘는 회전은 부대 단위로 싸운다<br><span class="sub">작전과 지형이 살아나고 전기가 자세해집니다. 대신 느립니다.</span></span></label></div>` + goBar('전쟁 돌리기');
  }
  const mixTxt = (era, k) => Object.entries(W.mix[era].mix[k]).sort((a, b) => b[1] - a[1]).map(([u, v]) => `${W.mix[era].kinds[u]} ${Math.round(v * 100)}`).join(' · ');
  const habit = o => ['i', 't', 'w'].map(k => o[k] >= 78 ? W.hab[k][0] : o[k] < 52 ? W.hab[k][1] : '').concat(W.hab.per[o.per]).filter(Boolean).map(x => x + '.').join(' ');
  function batForm() {
    const b = S.bat, c = scn(b.id), E = W.mix[c.era], L = leaders(b.id), known = new Set(c.places.map(p => p.key));
    const side = s => { const d = b.side[s], p = `bat.side.${s}`, st = d.own || (L.get(d.ldr) || {}).st || { t: 60, w: 60, i: 60, per: 'calm' };
      return `<div class="sd" style="--c:var(--s${s})"><h3>${esc(c.sides[s].nm)}</h3><div class="f"><label for="bL${s}">총대장</label><select id="bL${s}" data-ldr="${s}">${opt('*', '직접 만들기', d.own ? '*' : d.ldr)}${[...L.values()].map(a => opt(a.ldr, `${a.ldr} (통${a.st.t} 무${a.st.w} 지${a.st.i} 정${a.st.p == null ? '–' : a.st.p} ${W.per[a.st.per].nm})`, d.own ? '*' : d.ldr)).join('')}</select>${d.own ? '' : `<p class="sub">통솔 ${st.t}, 무용 ${st.w}, 지략 ${st.i}${st.p == null ? '' : `, 정치 ${st.p}`}. 성향 ${W.per[st.per].nm}.<br>${habit(st)}</p>`}</div>`
        + (d.own ? `${rng('bt' + s, p + '.own.t', '통솔', st.t, 10, 100, 1, raw)}${rng('bw' + s, p + '.own.w', '무용', st.w, 10, 100, 1, raw)}${rng('bi' + s, p + '.own.i', '지략', st.i, 10, 100, 1, raw)}${sel('bp' + s, p + '.own.per', '성향', Object.entries(W.per).map(([k, v]) => opt(k, v.nm, st.per)).join(''))}` : '')
        + `<div class="two">${numF('bm' + s, p + '.men', '병력', d.men, 500, 60000, 100)}${sel('be' + s, p + '.ent', '진지', [0, 0.35, 0.65, 0.95].map((v, i) => opt(v, W.ent[i].nm, d.ent)).join(''))}</div>${sel('bx' + s, p + '.mix', '병종 (%)', Object.keys(E.mix).map(k => opt(k, mixTxt(c.era, k), d.mix)).join(''))}<div class="two">${rng('bq' + s, p + '.q', '정예도', d.q, 0.6, 1.5, 0.05, pct)}${rng('bo' + s, p + '.mor', '사기', d.mor, 30, 100, 5, raw)}</div>`
        + `<details${d.aidMen || d.trap ? ' open' : ''}><summary>원군과 퇴로</summary><div class="two">${numF('ba' + s, p + '.aidMen', '원군 (0이면 없음)', d.aidMen, 0, 40000, 100)}${numF('bk' + s, p + '.aidAt', '도착 (분 뒤)', d.aidAt, 5, 600, 5)}</div>${sel('bd' + s, p + '.aidDir', '오는 쪽', [['left', '왼쪽 날개'], ['right', '오른쪽 날개'], ['back', '뒤'], ['rear', '적의 등 뒤']].map(([v, t]) => opt(v, t, d.aidDir)).join(''))}<label class="ck"><input type="checkbox" data-c="${p}.trap"${d.trap ? ' checked' : ''}>물러날 길이 없다</label></details></div>`; };
    return `<div class="f"><label for="bSc">세계</label><select id="bSc" data-sc="bat">${W.sc.map(x => opt(x.id, x.name, b.id)).join('')}</select></div>${side(1)}${side(2)}<div style="border-top:1px solid var(--line);padding-top:14px">${sel('bP', 'bat.place', '싸우는 곳', `<optgroup label="실측 전장 (실제 표고·물길)">${c.places.filter(p => p.kind === 'real').map(p => opt(p.key, p.nm, b.place)).join('')}</optgroup><optgroup label="거점">${c.places.filter(p => p.kind !== 'real').map(p => opt(p.key, p.nm, b.place)).join('')}</optgroup><optgroup label="그 밖의 고을">${c.cities.filter(x => !known.has(x)).map(x => opt(x, x, b.place)).join('')}</optgroup>`)}<div class="f"><label for="bT">지형</label><select id="bT" data-p="bat.site">${opt('', '그곳 지리대로', b.site)}${Object.entries(W.site).map(([k, v]) => opt(k, v.nm, b.site)).join('')}</select>${b.site ? `<p class="sub">${esc(W.site[b.site].d)}</p>` : ''}</div><div class="two">${sel('bH', 'bat.hour', '시작', [5, 6, 8, 10, 12, 14, 16].map(h => opt(h, h + '시', b.hour)).join(''))}${sel('bW', 'bat.wx', '날씨', [['', '맑음'], ['rain', '비'], ['storm', '큰비 (강물이 붊)'], ['snow', '눈'], ['fog', '새벽 안개 (3시간 뒤 걷힘)'], ['wind', '강풍']].map(([v, t]) => opt(v, t, b.wx)).join(''))}</div><p class="lab">공세</p>${seg('bat.att', b.att, [[1, c.sides[1].nm.split(/[ ·]/)[0]], [0, '조우전'], [2, c.sides[2].nm.split(/[ ·]/)[0]]])}<p style="height:14px"></p><div class="two">${sel('bN', 'bat.n', '판 수', [1, 10, 20, 50, 100, 200].map(n => opt(n, n + '판', b.n)).join(''))}${numF('bS', 'bat.seed', '첫 씨앗', b.seed, 1, 999999)}</div></div>` + goBar('회전 돌리기');
  }
  function drawForm(keep) {
    const el = $('setup'), y = el.scrollTop, op = keep ? [...el.querySelectorAll('details')].map(d => d.open) : null, fid = document.activeElement && document.activeElement.id;
    el.innerHTML = S.tab === 'war' ? warForm() : batForm();
    if (op) [...el.querySelectorAll('details')].forEach((d, i) => { if (op[i] != null) d.open = op[i]; });
    el.scrollTop = y; if (fid && $(fid) && el.contains($(fid))) $(fid).focus({ preventScroll: true }); busy();
  }
  function menNow() { const w = S.war, c = scn(w.id); for (const s of [1, 2]) { const e = document.querySelector(`[data-men="${s}"]`); if (e) e.textContent = num(c.armies.reduce((t, a) => { const o = w.ov[a.i] || {}; return t + (a.side !== s || o.off ? 0 : (o.men != null ? o.men : a.men)); }, 0) * w.k[s] + c.houses.reduce((t, h) => t + (+(w.picks[h.id] || 0) === s ? h.men : 0), 0) * w.k[s]) + '명'; } }
  const bound = e => { const v = +e.value; return e.value === '' || !isFinite(v) ? +e.min : clamp(v, +e.min, +e.max); };
  $('setup').addEventListener('input', e => { const t = e.target; if (t.type !== 'range') return; set(t.dataset.p, +t.value); const o = document.querySelector(`[data-out="${t.dataset.p}"]`); if (o) o.textContent = t.dataset.f === 'pct' ? pct(+t.value) : t.value; menNow(); save(); });
  $('setup').addEventListener('change', e => {
    const t = e.target, d = t.dataset;
    if (d.sc === 'war') { S.war = Object.assign(S.war, { id: t.value, picks: {}, ov: {}, k: { 1: 1, 2: 1 }, q: { 1: 1, 2: 1 }, days: 0, detail: t.value === 'rt09' }); save(); return drawForm(); }
    if (d.sc === 'bat') { S.bat = batDefault(t.value); save(); return drawForm(); }
    if (d.ldr) { const q = S.bat.side[d.ldr], L = leaders(S.bat.id); if (t.value === '*') { const o = (L.get(q.ldr) || {}).st || {}; q.own = { t: o.t || 60, w: o.w || 60, i: o.i || 60, per: o.per || 'calm' }; } else { q.own = null; q.ldr = t.value; const a = L.get(t.value); if (W.mix[scn(S.bat.id).era].mix[a.mix]) q.mix = a.mix; q.q = a.q; } save(); return drawForm(1); }
    if (d.am != null) { const o = S.war.ov[d.am] || (S.war.ov[d.am] = {}); t.value = o.men = bound(t); menNow(); return save(); }
    if (d.off != null) { (S.war.ov[d.off] || (S.war.ov[d.off] = {})).off = !t.checked; menNow(); return save(); }
    if (d.c) { set(d.c, t.checked); return save(); }
    if (!d.p) return; if (t.type === 'number') t.value = bound(t);
    set(d.p, /\.(mix|per|aidDir|place|site|wx)$/.test(d.p) ? t.value : +t.value); if (d.p === 'war.days' && +t.value === scn(S.war.id).days) S.war.days = 0; save(); if (d.p === 'bat.site') drawForm(1);
  });
  $('setup').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.seg) { set(b.dataset.seg, +b.dataset.v); save(); for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b); menNow(); }
    else if (b.id === 'ovReset') { S.war.ov = {}; save(); drawForm(1); } else if (b.id === 'go') start(); else if (b.id === 'stop') stop();
  });

  /* ---------------- 돌리기 ---------------- */
  const warJob = c => ({ id: c.id, picks: c.picks, k: c.k, q: c.q, ov: c.ov, days: c.days || 0, detail: c.detail ? 10000 : 0 });
  function batJob(c) { const sd = s => { const d = c.side[s]; return { ldr: d.own ? nm(c.id, s).split(/[ ·]/)[0] + ' 총대장' : d.ldr, sk: 3, st: d.own ? Object.assign({ tr: '' }, d.own) : (() => { const o = leaders(c.id).get(d.ldr).st; return { t: o.t, w: o.w, i: o.i, p: o.p, per: o.per, loy: o.loy, tr: o.tr.join('') }; })(), men: d.men, mix: d.mix, q: d.q, mor: d.mor, ent: d.ent, trap: d.trap, aid: d.aidMen >= 250 ? { ldr: '원군 대장', men: d.aidMen, at: d.aidAt, dir: d.aidDir } : null }; };
    return { id: c.id, place: c.place, site: c.site, hour: c.hour, wx: c.wx, att: c.att, side: { 1: sd(1), 2: sd(2) } }; }
  function busy() { const g = $('go'), s = $('stop'); if (!g) return; g.disabled = !!run; s.hidden = !run; if (run) g.textContent = '계산 중…'; }
  function start() {
    if (run) return; const k = S.tab, cfg = JSON.parse(JSON.stringify(S[k])), base = k === 'war' ? warJob(cfg) : batJob(cfg), R = { k, cfg, base, L: [], n: +cfg.n, t0: performance.now(), sel: null, full: null, err: '' };
    PREV[k] = RES[k] && RES[k].L.length ? sumUp(RES[k]) : null; RES[k] = R; run = R; R.part = {}; busy(); draw(); const o = $('out'); if (innerWidth <= 960) o.scrollIntoView({ block: 'start' });
    let left = R.n;
    for (let i = 0; i < R.n; i++) { const seed = +cfg.seed + i; call(k === 'war' ? 'war' : 'battle', Object.assign({ seed }, base), p => { R.part[seed] = p; if (run === R) prog(R); }).then(r => { delete R.part[seed]; R.L.push(r); R.L.sort((a, b) => a.seed - b.seed); }, e => { R.err = e.message; }).then(() => { left--; if (run !== R) return; if (!left) finish(R); else soon(); }); }
  }
  let sT = 0; const soon = () => { if (!sT) sT = setTimeout(() => { sT = 0; if (S.tab === (run || {}).k) draw(); }, 250); };
  function finish(R) { run = null; R.done = true; busy(); drawForm(1); if (R.L.length) { R.sel = R.k === 'war' ? typical(R) : R.L[0].seed; } if (S.tab === R.k) draw(); if (R.sel != null) open(R, R.sel); }
  function stop() { const R = run; run = null; killAll(); if (R) { R.stopped = true; finish(R); } }
  // 대표 판: 많이 이긴 쪽이 이긴 판 가운데 기간이 가운데인 것
  function typical(R) { const u = sumUp(R), w = u.win[1] >= u.win[2] ? 1 : 2, L = R.L.filter(r => r.w === w), m = med(L.map(r => r.days)); return (L.length ? L : R.L).slice().sort((a, b) => Math.abs(a.days - m) - Math.abs(b.days - m))[0].seed; }
  function open(R, seed) { R.sel = seed; R.full = null; R.fe = ''; if (S.tab === R.k) draw(); call(R.k === 'war' ? 'war' : 'battle', Object.assign({ seed, keep: true }, R.base)).then(f => { if (R.sel === seed) { R.full = f; R.pt = R.k === 'war' ? f.frames.length - 1 : 0; if (RES[R.k] === R && S.tab === R.k) draw(); } }, e => { if (R.sel === seed) { R.fe = e.message; if (S.tab === R.k) draw(); } }); }
  const sumUp = R => { const w = { 0: 0, 1: 0, 2: 0 }; for (const r of R.L) w[r.w]++; return { n: R.L.length, win: w, dur: med(R.L.map(r => R.k === 'war' ? r.days : r.min)), loss: [0, 1].map(i => med(R.L.map(r => r.lost[i] / Math.max(1, (R.k === 'war' ? r.men0 : r.men)[i])))) }; };
  // 윌슨 구간: 판 수가 적을 때 승률이 얼마나 흔들릴 수 있는지
  const wil = (k, n) => { const z = 1.96, p = k / n, d = 1 + z * z / n, c = p + z * z / (2 * n), h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)); return [Math.max(0, (c - h) / d), Math.min(1, (c + h) / d)]; };

  /* ---------------- 결과 ---------------- */
  const hm = m => m >= 60 ? `${Math.floor(m / 60)}시간${m % 60 ? ` ${Math.round(m % 60)}분` : ''}` : `${Math.round(m)}분`;
  const WK = { decisive: '승패 조건을 이룸', will: '한쪽이 전의를 잃음', time: '기한이 다 됨' }, BK = { withdraw: '한쪽이 군을 물림', rout: '한쪽이 무너짐', surrender: '한쪽이 항복함', draw: '결판이 나지 않음' };
  const hbar = (L, n, c) => L.map(([t, v, col]) => `<div class="hb"><span>${esc(t)}</span><div class="t"><i style="width:${100 * v / Math.max(1, n)}%;--c:${col || c || 'var(--mid)'}"></i></div><b>${v}</b></div>`).join('');
  const count = L => { const o = {}; for (const x of L) o[x] = (o[x] || 0) + 1; return Object.entries(o).sort((a, b) => b[1] - a[1]); };
  function prog(R) { const b = document.querySelector('#pb i'), t = $('pt'); if (!b) return; const f = (R.L.length + Object.values(R.part).reduce((a, x) => a + x, 0)) / R.n, el = (performance.now() - R.t0) / 1000; b.style.width = clamp(f * 100, 1, 100) + '%'; t.textContent = `${R.n}판 가운데 ${R.L.length}판을 마쳤습니다.` + (f > 0.12 ? ` 약 ${Math.max(1, Math.ceil(el * (1 - f) / f))}초 남았습니다.` : ''); }
  function draw() {
    const R = RES[S.tab], o = $('out'); stopPlay();
    if (!R) { const c = scn(S[S.tab].id); o.innerHTML = `<div class="panel"><h2>${S.tab === 'war' ? esc(c.name) : '회전 하나를 떼어 싸워 보기'}</h2><p class="chr" style="margin:8px 0 0">${S.tab === 'war' ? esc(c.desc) : '두 군세의 총대장·병력·병종·진지와 싸우는 곳을 정하고 여러 판을 돌립니다. 승률, 손실, 작전별 결과가 나오고, 한 판을 골라 전장 위에서 다시 볼 수 있습니다.'}</p></div><div class="panel"><canvas id="cvPre" role="img" aria-label="판도 지도"></canvas></div>`; return preMap(); }
    const pr = R === run ? `<div class="panel"><p id="pt" aria-live="polite"></p><div class="bar" id="pb" style="margin-top:8px"><i></i></div></div>` : '';
    const er = R.err ? `<div class="panel err">일부 판을 계산하지 못했습니다: ${esc(R.err)}</div>` : '';
    if (!R.L.length) { o.innerHTML = pr + er + (R === run ? '' : '<div class="panel">마친 판이 없습니다.</div>'); if (R === run) prog(R); return; }
    o.innerHTML = pr + er + headline(R) + (R.k === 'war' ? warRes(R) : batRes(R)) + runList(R) + (R.done ? detail(R) : '');
    if (R === run) prog(R); wire(R);
  }
  function headline(R) {
    const u = sumUp(R), n = u.n, A = nm(R.cfg.id, 1), B = nm(R.cfg.id, 2), best = u.win[1] === u.win[2] ? 0 : u.win[1] > u.win[2] ? 1 : 2, i1 = wil(u.win[1], n), P = PREV[R.k];
    const men = R.k === 'war' ? 'men0' : 'men', rg = i => { const L = R.L.map(r => r.lost[i] / Math.max(1, r[men][i])); return `<small>판마다 ${pct(qt(L, 0.1))}에서 ${pct(qt(L, 0.9))}</small>`; };
    const D = R.L.map(r => R.k === 'war' ? r.days : r.min), dt = R.k === 'war' ? v => Math.round(v) + '일' : hm;
    const ld = i => { const t = { kia: 0, wia: 0, fled: 0, pow: 0 }; for (const r of R.L) { const d = (R.k === 'war' ? r.lossD : r.ld)[i]; for (const k in t) t[k] += d[k]; } const s = t.kia + t.wia + t.fled + t.pow; return s ? `전사 ${pct(t.kia / s)}, 부상 ${pct(t.wia / s)}, 도주 ${pct(t.fled / s)}, 포로 ${pct(t.pow / s)}` : ''; };
    return `<div class="panel"><p class="sub">${esc(scn(R.cfg.id).name)}${R.k === 'bat' ? `, ${esc((scn(R.cfg.id).places.find(p => p.key === R.cfg.place) || { nm: R.cfg.place }).nm)}` : ''}</p><p class="lead">${best ? `${n}판 가운데 ${esc(jo(best === 1 ? A : B, '이', '가'))} ${u.win[best]}판을 이겼습니다` : `${n}판을 돌렸고 양쪽이 ${u.win[1]}판씩 이겼습니다`}</p>
      <div class="split" role="img" aria-label="${esc(A)} ${u.win[1]}승, ${esc(B)} ${u.win[2]}승">${[1, 0, 2].filter(s => u.win[s]).map(s => `<i style="flex:${u.win[s]};background:var(${s ? '--s' + s : '--mid'})"></i>`).join('')}</div>
      <div class="lg"><span style="--c:var(--s1)">${esc(A)} ${u.win[1]}승 (${pct(u.win[1] / n)})</span>${u.win[0] ? `<span style="--c:var(--mid)">무승부 ${u.win[0]}</span>` : ''}<span style="--c:var(--s2)">${esc(B)} ${u.win[2]}승 (${pct(u.win[2] / n)})</span></div>
      <dl class="facts"><div><dt>${R.k === 'war' ? '이어진 날 (가운데 값)' : '싸운 시간 (가운데 값)'}</dt><dd>${dt(u.dur)}<small>짧으면 ${dt(Math.min(...D))}, 길면 ${dt(Math.max(...D))}</small></dd></div><div><dt>${esc(A)} 손실률</dt><dd>${pct(u.loss[0])}${rg(0)}<small>${ld(0)}</small></dd></div><div><dt>${esc(B)} 손실률</dt><dd>${pct(u.loss[1])}${rg(1)}<small>${ld(1)}</small></dd></div>${P && R.done ? `<div><dt>바로 앞 조건에서는</dt><dd>${esc(A)} ${pct(P.win[1] / P.n)}<small>${P.n}판. 손실률 ${pct(P.loss[0])} 대 ${pct(P.loss[1])}</small></dd></div>` : ''}</dl>
      <p class="note" style="margin-top:14px">${n < 5 ? '판 수가 적어 승률로 보기 어렵습니다.' : `판 수로 볼 때 ${esc(A)}의 참 승률은 ${pct(i1[0])}에서 ${pct(i1[1])} 사이로 짐작됩니다 (95% 구간).`}${R.stopped ? ' 도중에 멈춘 결과입니다.' : ''}</p></div>`;
  }
  function warRes(R) {
    const n = R.L.length, spots = count(R.L.flatMap(r => [...new Set(r.battles.filter(b => !b.as && b.men[0] + b.men[1] >= 5000).map(b => b.nm.replace(/ 전투$/, '')))])).slice(0, 8);
    const ar = new Map(); for (const r of R.L) for (const [l, s, a, m, m0] of r.alive) { const o = ar.get(s + l) || { l, s, a: 0, k: 0, n: 0 }; o.n++; o.a += a; o.k += m / Math.max(1, m0); ar.set(s + l, o); }
    return `<div class="panel"><h2>끝났을 때 누가 어디를 쥐었나</h2><p class="sub">색이 짙을수록 그쪽이 쥔 판이 많습니다. 점에 대면 몇 판인지 나옵니다.</p><canvas id="cvHold" style="margin-top:10px" role="img" aria-label="거점별 점유 비율 지도"></canvas><div class="lg"><span style="--c:var(--s1)">${esc(nm(R.cfg.id, 1))}</span><span style="--c:var(--mid)">반반이거나 주인 없음</span><span style="--c:var(--s2)">${esc(nm(R.cfg.id, 2))}</span></div></div>
      <div class="panel duo"><div><h3>군세의 운명</h3><div class="tw"><table><thead><tr><th>장수</th><th class="n">살아남은 판</th><th class="n">남은 병력</th></tr></thead><tbody>${[...ar.values()].sort((a, b) => a.s - b.s || b.a / b.n - a.a / a.n).slice(0, 40).map(o => `<tr><td><span class="dot" style="--c:var(--s${o.s})"></span>${esc(o.l)}</td><td class="n">${pct(o.a / o.n)}</td><td class="n">${pct(o.k / o.n)}</td></tr>`).join('')}</tbody></table></div></div><div><h3>끝난 까닭 (판)</h3>${hbar(count(R.L.map(r => r.aim ? `${nm(R.cfg.id, r.w)}: ${r.aim}` : WK[r.kind] || '그 밖')), n)}<h3 style="margin-top:22px">회전이 벌어진 곳 (판)</h3>${spots.length ? hbar(spots, n) : '<p class="sub">5천 명 넘는 회전이 없었습니다.</p>'}</div></div>`;
  }
  function batRes(R) {
    const n = R.L.length, K = W.plan, pl = s => { const o = {}; for (const r of R.L) { const k = r.plan[s - 1]; (o[k] = o[k] || { n: 0, w: 0 }).n++; if (r.w === s) o[k].w++; } return `<table><thead><tr><th><span class="dot" style="--c:var(--s${s})"></span>${esc(nm(R.cfg.id, s))}의 첫 작전</th><th class="n">판</th><th class="n">승률</th></tr></thead><tbody>${Object.entries(o).sort((a, b) => b[1].n - a[1].n).map(([k, v]) => `<tr><td title="${esc(K[k].d)}">${K[k].nm}</td><td class="n">${v.n}</td><td class="n">${pct(v.w / v.n)}</td></tr>`).join('')}</tbody></table>`; };
    return `<div class="panel duo"><div><h3>판마다 치른 손실률</h3><canvas id="cvLoss" role="img" aria-label="판마다 양쪽 손실률"></canvas></div><div><h3>끝난 까닭 (판)</h3>${hbar(count(R.L.map(r => BK[r.end])), n)}<h3 style="margin-top:22px">총대장 본진이 무너진 판</h3>${hbar([1, 2].map(s => [nm(R.cfg.id, s), R.L.filter(r => r.gen[s - 1]).length, `var(--s${s})`]), n)}</div></div><div class="panel duo" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr))"><div class="tw">${pl(1)}</div><div class="tw">${pl(2)}</div></div>`;
  }
  function runList(R) {
    const w = R.k === 'war', A = nm(R.cfg.id, 1), B = nm(R.cfg.id, 2);
    return `<div class="panel"><h2>판 목록</h2><p class="sub" style="margin-bottom:6px">씨앗을 누르면 그 판을 다시 살려 봅니다.</p><div class="runs tw" id="runs"><table><thead><tr><th>씨앗</th><th>이긴 쪽</th><th class="n">${w ? '날' : '시간'}</th><th class="n">${esc(A)} 손실</th><th class="n">${esc(B)} 손실</th><th>끝난 까닭</th></tr></thead><tbody>${R.L.map(r => `<tr aria-selected="${r.seed === R.sel}"><td><button data-run="${r.seed}"${R.done ? '' : ' disabled'}>${r.seed}</button></td><td>${r.w ? `<span class="dot" style="--c:var(--s${r.w})"></span>${esc(nm(R.cfg.id, r.w))}` : '무승부'}</td><td class="n">${w ? Math.round(r.days) : hm(r.min)}</td><td class="n">${num(r.lost[0])}</td><td class="n">${num(r.lost[1])}</td><td>${w ? WK[r.kind] || '그 밖' : BK[r.end]}</td></tr>`).join('')}</tbody></table></div></div>`;
  }
  let big = false;
  function detail(R) {
    if (R.sel == null) return ''; const f = R.full;
    if (!f) return `<div class="panel"><h2>씨앗 ${R.sel}</h2><p class="${R.fe ? 'err' : 'sub'}">${R.fe ? esc(R.fe) : '이 판을 다시 살려 내는 중입니다…'}</p></div>`;
    const ply = `<div class="play"><button class="btn" id="pl">재생</button><input type="range" id="sl" min="0" max="${f.frames.length - 1}" value="${R.pt}" aria-label="시각"><b id="pd"></b></div>`;
    if (R.k === 'war') return `<div class="panel"><div class="head"><h2>씨앗 ${R.sel}의 전황</h2></div><canvas id="cvRep" role="img" aria-label="군세 움직임"></canvas>${ply}</div><div class="panel"><div class="head"><h2>전기</h2><button class="btn" id="big" aria-pressed="${big}">${big ? '모두 보기' : '큰일만 보기'}</button><button class="btn" id="cp">글 복사</button></div><div class="chr">${chron(R, f)}</div></div>`;
    const T = t => { const m = Math.round(f.story.hour0 * 60 + t); return `${Math.floor(m / 60) % 24}시 ${String(m % 60).padStart(2, '0')}분`; };
    return `<div class="panel"><div class="head"><h2>씨앗 ${R.sel}의 전장</h2><span class="sub">${esc(f.site)}, 높낮이 ${f.field.relief}m</span></div><canvas id="cvFld" role="img" aria-label="부대 움직임"></canvas>${ply}<div class="lg"><span style="--c:var(--s1)">${esc(nm(R.cfg.id, 1))} (아래)</span><span style="--c:var(--s2)">${esc(nm(R.cfg.id, 2))} (위)</span><span style="--c:var(--mid)">흐린 부대는 물러나는 중</span></div><h3 style="margin-top:22px">남은 병력 (처음 병력 대비 %, 원군 포함)</h3><canvas id="cvCur" role="img" aria-label="시간에 따른 남은 병력"></canvas></div><div class="panel"><div class="head"><h2>전기</h2><button class="btn" id="cp">글 복사</button></div><div class="chr"><p class="sum" style="padding:0;--c:transparent">${esc(f.story.head.join(' '))}</p>${f.story.L.map(e => `<div class="d"><time>${T(e.t)}</time><p${e.side ? ` style="--c:var(--s${e.side})"` : ''}>${esc(e.s)}</p></div>`).join('')}<div class="d"><time></time><p>${esc(f.story.tail.join(' '))}</p></div></div></div>`;
  }
  const days = f => f.chron.days.map(d => ({ date: d.date, L: d.L.filter(l => !big || l.w >= 2) })).filter(d => d.L.length);
  const chron = (R, f) => `<p class="sum" style="padding:0;--c:transparent">${esc(f.chron.sum)}</p>` + days(f).map(d => `<div class="d"><time>${esc(d.date)}</time><div>${d.L.map(l => `<p${l.side ? ` style="--c:var(--s${l.side})"` : ''}>${esc(l.s)}</p>`).join('')}</div></div>`).join('');
  const plain = (R, f) => R.k === 'war' ? [`${scn(R.cfg.id).name} (씨앗 ${R.sel})`, '', f.chron.sum, '', ...days(f).map(d => `${d.date}. ${d.L.map(l => l.s).join(' ')}`)].join('\n') : [f.story.head.join(' '), '', ...f.story.L.map(e => e.s), '', f.story.tail.join(' ')].join('\n');

  function wire(R) {
    const b = $('runs'); if (b) b.onclick = e => { const x = e.target.closest('[data-run]'); if (x && R.done) { const y = b.scrollTop; open(R, +x.dataset.run); $('runs').scrollTop = y; } };
    if ($('cvHold')) holdMap(R); if ($('cvLoss')) lossPlot(R);
    if (!R.full || !R.done) return; const f = R.full;
    if ($('big')) $('big').onclick = () => { big = !big; const y = scrollY; draw(); scrollTo(0, y); };
    if ($('cp')) $('cp').onclick = async e => { const t = e.currentTarget; try { await navigator.clipboard.writeText(plain(R, f)); t.textContent = '복사했습니다'; } catch (x) { const g = getSelection(), r = document.createRange(); r.selectNodeContents(document.querySelector('.chr')); g.removeAllRanges(); g.addRange(r); t.textContent = '글을 골라 두었습니다'; } setTimeout(() => { t.textContent = '글 복사'; }, 1800); };
    const show = R.k === 'war' ? repDraw : fldDraw, sl = $('sl'); sl.oninput = () => { stopPlay(); R.pt = +sl.value; show(R); }; $('pl').onclick = () => { if (pT) return stopPlay(); if (R.pt >= f.frames.length - 1) R.pt = 0; $('pl').textContent = '멈춤'; pT = setInterval(() => { if (R.pt >= f.frames.length - 1) return stopPlay(); R.pt++; sl.value = R.pt; show(R); }, R.k === 'war' ? 110 : 140); };
    show(R); if (R.k === 'bat') curve(R);
  }
  let pT = 0; function stopPlay() { if (pT) clearInterval(pT); pT = 0; const b = $('pl'); if (b) b.textContent = '재생'; }

  /* ---------------- 그림 ---------------- */
  function cv(id, h) { const c = $(id), w = c.clientWidth || 300, d = Math.min(3, devicePixelRatio || 1), H = Math.round(typeof h === 'function' ? h(w) : h); c.style.height = H + 'px'; c.width = w * d; c.height = H * d; const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.font = '12px ' + css('--sans'); return { c, g, w, h: H }; }
  function mix(a, b, t) { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join()})`; }
  const geo = async id => GEO[id] || (GEO[id] = await call('geo', id));
  function viewOf(pts, w, h) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const p = 26, s = Math.min((w - 2 * p) / Math.max(30, x1 - x0), (h - 2 * p) / Math.max(20, y1 - y0)); const ox = (w - (x0 + x1) * s) / 2, oy = (h - (y0 + y1) * s) / 2; return { s, T: (x, y) => [x * s + ox, y * s + oy], ox, oy }; }
  function ground(q, V, M) {
    const { g, w, h } = q; g.fillStyle = css('--sea'); g.fillRect(0, 0, w, h);
    const path = (r, cl) => { g.beginPath(); for (let i = 0; i < r.length; i += 2) { const x = r[i] * V.s + V.ox, y = r[i + 1] * V.s + V.oy; i ? g.lineTo(x, y) : g.moveTo(x, y); } if (cl) g.closePath(); };
    g.fillStyle = css('--land'); for (const r of M.land) { path(r, 1); g.fill(); } g.fillStyle = css('--sea'); for (const r of M.lakes) { path(r, 1); g.fill(); }
    g.strokeStyle = css('--sea'); g.lineWidth = 1; for (const r of M.rivers) { path(r); g.stroke(); } g.strokeStyle = css('--line'); g.lineWidth = 1; for (const r of M.roads) { path(r); g.stroke(); }
  }
  const mapH = w => clamp(w * 0.56, 260, 560);
  function label(q, L) { // 겹치지 않는 이름만
    const { g, w, h } = q, B = []; g.font = '600 12px ' + css('--sans'); g.textBaseline = 'middle'; g.lineJoin = 'round';
    for (const [x, y, t, r] of L) { const tw = g.measureText(t).width; for (const [lx, ly] of [[x + r + 4, y], [x - r - 4 - tw, y], [x - tw / 2, y - r - 9], [x - tw / 2, y + r + 9]]) { const b = [lx, ly - 8, lx + tw, ly + 8]; if (b[0] < 2 || b[2] > w - 2 || b[1] < 2 || b[3] > h - 2 || B.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) continue; B.push(b); g.lineWidth = 3; g.strokeStyle = css('--land'); g.strokeText(t, lx, ly); g.fillStyle = css('--ink'); g.fillText(t, lx, ly); break; } }
  }
  const tip = $('tip'); function hover(c, find) { const f = e => { const r = c.getBoundingClientRect(), t = find(e.clientX - r.left, e.clientY - r.top); if (!t) { tip.hidden = true; return; } tip.innerHTML = t; tip.hidden = false; const b = tip.getBoundingClientRect(); tip.style.left = clamp(e.clientX + 14, 4, innerWidth - b.width - 4) + 'px'; tip.style.top = (e.clientY - b.height - 12 < 4 ? e.clientY + 18 : e.clientY - b.height - 12) + 'px'; }; c.onpointermove = c.onpointerdown = f; c.onpointerleave = () => { tip.hidden = true; }; }
  const near = (P, x, y, r) => { let b = null, d = r; for (const p of P) { const k = Math.hypot(p.x - x, p.y - y); if (k < d) { d = k; b = p; } } return b; };
  const placeXY = new Map(); // 거점 좌표는 되살린 판에서 온다
  async function preMap() { const id = S[S.tab].id, c = scn(id), M = await geo(c.map); await xy(id); if (!$('cvPre')) return; const q = cv('cvPre', mapH), P = placeXY.get(id), V = viewOf(P.map(p => [p.x, p.y]), q.w, q.h); ground(q, V, M); const L = []; for (const p of P) { const [x, y] = V.T(p.x, p.y), r = p.kind === 'castle' ? 6 : 4; q.g.fillStyle = css(p.side0 ? '--s' + p.side0 : '--mid'); q.g.beginPath(); q.g.arc(x, y, r, 0, 7); q.g.fill(); L.push([x, y, p.nm, r, p.vp]); } label(q, L.sort((a, b) => b[4] - a[4])); }
  // 거점 좌표만 얻으려 하루짜리 판을 돌린다
  async function xy(id, picks) { const k = id + JSON.stringify(picks || {}); if (!placeXY.has(k)) { const r = await call('war', { id, picks, seed: 1, days: 1, keep: true }); placeXY.set(k, r.places); if (!picks) placeXY.set(id, r.places); } return placeXY.get(k); }
  async function holdMap(R) {
    const c = scn(R.cfg.id), M = await geo(c.map), P = await xy(R.cfg.id, R.cfg.picks); if (!$('cvHold') || RES[S.tab] !== R) return; const q = cv('cvHold', mapH), V = viewOf(P.map(p => [p.x, p.y]), q.w, q.h), n = R.L.length, H = []; ground(q, V, M);
    for (const p of P) { let a = 0, b = 0; for (const r of R.L) { const s = r.hold[p.key]; if (s === 1) a++; else if (s === 2) b++; } const d = (a - b) / n, [x, y] = V.T(p.x, p.y), r = p.kind === 'castle' ? 5 + Math.min(5, p.vp / 2.5) : 4; q.g.fillStyle = mix(css('--mid'), css(d >= 0 ? '--s1' : '--s2'), Math.abs(d)); q.g.strokeStyle = css('--land'); q.g.lineWidth = 2; q.g.beginPath(); q.g.arc(x, y, r, 0, 7); q.g.fill(); q.g.stroke(); H.push({ x, y, r, p, a, b }); }
    label(q, H.slice().sort((a, b) => b.p.vp - a.p.vp).map(o => [o.x, o.y, o.p.nm, o.r])); hover(q.c, (x, y) => { const o = near(H, x, y, 22); return o && `<b>${esc(o.p.nm)}</b><br>${esc(nm(R.cfg.id, 1))} ${o.a}판<br>${esc(nm(R.cfg.id, 2))} ${o.b}판`; });
  }
  async function repDraw(R) {
    const f = R.full, c = scn(R.cfg.id), M = await geo(c.map); if (!$('cvRep') || R.full !== f) return; const q = cv('cvRep', mapH), F = f.frames[R.pt], V = viewOf(f.places.map(p => [p.x, p.y]), q.w, q.h), g = q.g, H = []; ground(q, V, M);
    const own = Object.fromEntries(f.places.map(p => [p.key, p.side0])); for (const x of f.falls) if (x.t / 24 <= F[0] + 0.01) own[x.key] = x.to; const L = [];
    for (const p of f.places) { const [x, y] = V.T(p.x, p.y), s = own[p.key], r = p.kind === 'castle' ? 5 : 3; g.fillStyle = css(s ? '--s' + s : '--mid'); g.fillRect(x - r, y - r, 2 * r, 2 * r); L.push([x, y, p.nm, r, p.vp]); }
    for (const [id, ax, ay, m, st, s] of F[1]) { if (st === 4) continue; const [x, y] = V.T(ax, ay), r = 3 + Math.sqrt(m) / 14; g.globalAlpha = st === 3 ? 0.35 : 0.8; g.fillStyle = css('--s' + s); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.globalAlpha = 1; g.lineWidth = st === 1 ? 3 : 1.5; g.strokeStyle = css(st === 1 ? '--ink' : '--land'); g.stroke(); H.push({ x, y, t: `<b>${esc(f.names[id])}</b><br>${num(m)}명${['', ', 싸우는 중', ', 포위 중', ', 무너져 달아나는 중'][st]}` }); }
    label(q, L.sort((a, b) => b[4] - a[4])); $('pd').textContent = f.dates[Math.min(f.dates.length - 1, Math.floor(F[0]))]; hover(q.c, (x, y) => { const o = near(H, x, y, 24); return o && o.t; });
  }
  const FC = {}; function fieldImg(R) { // 지형 그림: 높낮이 음영과 숲·물·길
    const F = R.full.field, k = document.documentElement.dataset.theme + matchMedia('(prefers-color-scheme: dark)').matches; if (F.img && F.ik === k) return F.img; const c = document.createElement('canvas'); c.width = F.gw; c.height = F.gh; const g = c.getContext('2d'), I = g.createImageData(F.gw, F.gh), dk = css('color-scheme') === 'dark' || parseInt(css('--bg').slice(1, 3), 16) < 90;
    const C = dk ? { o: [40, 50, 48], f: [30, 52, 40], u: [70, 66, 60], m: [58, 60, 56], w: [28, 58, 76], r: [92, 90, 78], x: [66, 68, 66], s: [34, 54, 58] } : { o: [222, 228, 212], f: [178, 202, 174], u: [206, 196, 184], m: [196, 196, 180], w: [156, 192, 208], r: [240, 234, 214], x: [168, 168, 156], s: [190, 210, 204] };
    for (let i = 0; i < F.gw * F.gh; i++) { const v = F.grid[i], t = v & 7; let p = (v & 64) || (v & 32) ? C.w : v & 8 ? C.r : t === 1 ? C.f : t === 2 ? C.s : t === 5 ? C.u : t === 3 ? C.m : t === 4 || t === 7 ? C.x : C.o; const s = i % F.gw ? (F.hgt[i] - F.hgt[i - 1]) * 3 : 0; for (let k = 0; k < 3; k++) I.data[i * 4 + k] = clamp(p[k] + clamp(s, -26, 26) + (F.hgt[i] - 40) * 0.18, 0, 255); I.data[i * 4 + 3] = 255; }
    g.putImageData(I, 0, 0); F.img = c; F.ik = k; return c;
  }
  function fldDraw(R) {
    const f = R.full, F = f.field, q = cv('cvFld', w => w * F.H / F.W), g = q.g, s = q.w / F.W, fr = f.frames[R.pt], H = []; g.imageSmoothingEnabled = true; g.drawImage(fieldImg(R), 0, 0, q.w, q.h);
    const lg = []; for (const o of F.objs) if (o.nm) lg.push([o.x * s, o.y * s, o.nm, 2]);
    for (const [id, x, y, hp, org, rt] of fr[1]) { const u = f.units[id], m = u.men * hp / 100, w = clamp(5 + Math.sqrt(m) * 0.62, 7, 30) * clamp(q.w / 760, 0.55, 1.2), h = w * 0.52, px = x * s, py = y * s; g.globalAlpha = rt ? 0.4 : 1; g.fillStyle = css('--s' + u.side); if (u.ty === 'c') { g.beginPath(); g.moveTo(px - w / 2, py + h / 2); g.lineTo(px + w / 2, py + h / 2); g.lineTo(px, py - h * 0.75); g.closePath(); } else { g.beginPath(); g.rect(px - w / 2, py - h / 2, w, h); } g.fill(); g.lineWidth = u.gen ? 2.5 : 1; g.strokeStyle = css(u.gen ? '--ink' : '--land'); g.stroke(); if (u.ty === 's') { g.fillStyle = css('--land'); g.fillRect(px - 1.5, py - 1.5, 3, 3); } g.globalAlpha = 1; H.push({ x: px, y: py, t: `<b>${esc(u.ldr)}</b>${u.gen ? ' 본진' : ''}<br>${{ i: '보병대', s: '사격대', c: '기마대', g: '포대' }[u.ty]} ${num(m)}명, 조직력 ${org}%${rt ? '<br>물러나는 중' : ''}` }); }
    label(q, lg); const m = Math.round(f.story.hour0 * 60 + fr[0]); $('pd').textContent = `${Math.floor(m / 60) % 24}시 ${String(m % 60).padStart(2, '0')}분 (${fr[0]}분째)`; hover(q.c, (x, y) => { const o = near(H, x, y, 20); return o && o.t; });
  }
  function axes(q, X, Y, xt, yt, xl) { const { g } = q; g.textBaseline = 'middle'; g.textAlign = 'right'; g.lineWidth = 1; g.strokeStyle = css('--line'); g.fillStyle = css('--mute'); for (const v of yt) { const y = Math.round(Y(v)) + 0.5; g.beginPath(); g.moveTo(X(xt[0]), y); g.lineTo(X(xt[xt.length - 1]), y); g.stroke(); g.fillText(v + '%', X(xt[0]) - 6, y); } g.textAlign = 'center'; g.textBaseline = 'top'; for (const v of xt) g.fillText(xl(v), X(v), Y(yt[0]) + 8); g.textAlign = 'left'; }
  function curve(R) {
    const f = R.full, C = f.curve, q = cv('cvCur', 210), g = q.g, T = C[C.length - 1][0] || 1, X = t => 42 + t / T * (q.w - 60), top = Math.max(100, Math.ceil(Math.max(...C.map(p => Math.max(p[1], p[2]))) / 50) * 50), Y = v => 176 - v / top * 160, st = [15, 30, 60, 120, 240].find(s => T / s <= 6) || 240, xt = []; for (let t = 0; t <= T; t += st) xt.push(t); if (xt[xt.length - 1] < T * 0.94) xt.push(T);
    const dr = hi => { g.clearRect(0, 0, q.w, q.h); axes(q, X, Y, xt, top > 200 ? [0, 100, top] : top > 100 ? [0, 50, 100, top] : [0, 50, 100], v => hm(v)); for (const s of [1, 2]) { g.strokeStyle = css('--s' + s); g.lineWidth = 2; g.lineJoin = 'round'; g.beginPath(); C.forEach((p, i) => i ? g.lineTo(X(p[0]), Y(p[s])) : g.moveTo(X(p[0]), Y(p[s]))); g.stroke(); } if (hi) { g.strokeStyle = css('--mute'); g.lineWidth = 1; g.beginPath(); g.moveTo(X(hi[0]), 16); g.lineTo(X(hi[0]), 176); g.stroke(); for (const s of [1, 2]) { g.fillStyle = css('--s' + s); g.beginPath(); g.arc(X(hi[0]), Y(hi[s]), 4.5, 0, 7); g.fill(); } } };
    dr(); hover(q.c, x => { const p = C.reduce((a, b) => Math.abs(X(b[0]) - x) < Math.abs(X(a[0]) - x) ? b : a); dr(p); return `<b>${hm(p[0])}째</b><br>${esc(nm(R.cfg.id, 1))} ${p[1]}%<br>${esc(nm(R.cfg.id, 2))} ${p[2]}%`; }); const o = q.c.onpointerleave; q.c.onpointerleave = () => { o(); dr(); };
  }
  function lossPlot(R) { // 가로 1편, 세로 2편 손실률. 점 색은 이긴 쪽
    const q = cv('cvLoss', w => clamp(w * 0.72, 220, 380)), g = q.g, P = R.L.map(r => ({ r, a: 100 * r.lost[0] / r.men[0], b: 100 * r.lost[1] / r.men[1] })), top = Math.max(20, Math.ceil(Math.max(...P.map(p => Math.max(p.a, p.b))) / 20) * 20), b0 = q.h - 46, X = v => 44 + v / top * (q.w - 60), Y = v => b0 - v / top * (b0 - 26), tk = []; for (let v = 0; v <= top; v += 20) tk.push(v);
    axes(q, X, Y, tk, tk, v => v + '%'); g.strokeStyle = css('--line'); g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(top), Y(top)); g.stroke(); g.fillStyle = css('--mute'); g.textBaseline = 'top'; g.fillText(`↑ ${nm(R.cfg.id, 2)} 손실률`, 4, 2); g.textAlign = 'right'; g.fillText(`${nm(R.cfg.id, 1)} 손실률 →`, q.w - 4, q.h - 18); g.textAlign = 'left';
    for (const p of P) { p.x = X(p.a); p.y = Y(p.b); g.fillStyle = css(p.r.w ? '--s' + p.r.w : '--mid'); g.strokeStyle = css('--card'); g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, 6, 0, 7); g.fill(); g.stroke(); }
    hover(q.c, (x, y) => { const p = near(P, x, y, 22); return p && `<b>씨앗 ${p.r.seed}</b>, ${p.r.w ? esc(nm(R.cfg.id, p.r.w)) + ' 승' : '무승부'}<br>손실 ${Math.round(p.a)}% 대 ${Math.round(p.b)}%`; });
  }

  /* ---------------- 시작 ---------------- */
  function tab(k) { S.tab = k; save(); $('tWar').setAttribute('aria-selected', k === 'war'); $('tBat').setAttribute('aria-selected', k === 'bat'); drawForm(); draw(); }
  $('tWar').onclick = () => tab('war'); $('tBat').onclick = () => tab('bat');
  let rT = 0, lw = innerWidth; const redo = () => { const y = scrollY; draw(); scrollTo(0, y); };
  addEventListener('resize', () => { if (innerWidth === lw || !W) return; lw = innerWidth; clearTimeout(rT); rT = setTimeout(redo, 200); });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => W && redo()); new MutationObserver(() => W && redo()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  call('meta').then(m => {
    W = m; try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && o.war && scn(o.war.id) && (!o.bat || scn(o.bat.id))) S = o; } catch (e) { /* 처음 값으로 */ }
    if (!S.bat) S.bat = batDefault('rt09'); try { tab(S.tab === 'bat' ? 'bat' : 'war'); } catch (e) { S.war = { id: 'rt09', picks: {}, k: { 1: 1, 2: 1 }, q: { 1: 1, 2: 1 }, ov: {}, n: 10, seed: 1, detail: true, days: 0 }; S.bat = batDefault('rt09'); tab('war'); }
  }, e => { $('setup').innerHTML = `<p class="err">시뮬레이터를 켜지 못했습니다: ${esc(e.message)}</p>`; });
})();
