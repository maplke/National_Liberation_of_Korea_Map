'use strict';
// 도시 시뮬레이션. 하루 = 1틱
const PW = 60, PX = W / PW, PY = H / PW;
let poll = new Float32Array(PX * PY), R = {}, agents = [], trams = [], train = null;
const dateOf = day => { const d = new Date((S && S.y0) || 1923, 3, 1); d.setDate(d.getDate() + day); return d; };
const dstr = day => { const d = dateOf(day); return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`; };
const rand = Math.random;
const zcap = b => ZONES[b.z].cap * (b.w / C) * (b.d / C) * (1 + .4 * (b.lv - 1));
const pollAt = (x, y) => poll[clamp(y / PW | 0, 0, PY - 1) * PX + clamp(x / PW | 0, 0, PX - 1)];

function news(t, key, gap = 90) {
  if (key) { if (S.day - (S.flags[key] ?? -999) < gap) return; S.flags[key] = S.day; }
  S.news.unshift({ d: S.day, t }); S.news.length = Math.min(S.news.length, 40); onNews(t);
}
let onNews = () => {}, onMile = () => {}, onCity = () => {};

function newSim() { poll = new Float32Array(PX * PY); agents = []; trams = []; train = null; R = { used: {}, cap: {} }; stats(); }

function stats() {
  const r = { pop: 0, homes: 0, jobs: 0, jc: 0, ji: 0, jo: 0, power: [0, 0], water: [0, 0], sew: [0, 0], hap: 0, res: [], work: [], station: 0, hall: 0, nb: 0, up: {}, tram: 0, tb: 0 };
  const oc = outComp(), sup = new Map(), sget = c => sup.get(c) || sup.set(c, { p: 0, w: 0, s: 0, up: 0, uw: 0 }).get(c);
  for (const b of S.blds.values()) {
    if (b.k) { const D = SERV[b.k]; if (b.c) { const s = sget(b.c); s.p += D.power || 0; s.w += D.water || 0; s.s += D.sew || 0; if (b.k === 'station') r.station = 1; if (D.hall) r.hall = 1; } r.up[D.cat] = (r.up[D.cat] || 0) + D.up; continue; }
    const Z = ZONES[b.z]; r.nb++;
    if (Z.res) { r.pop += b.occ; r.homes += zcap(b); r.hap += b.hp * b.occ; r.res.push(b); } else { const j = zcap(b); r.jobs += j; r.work.push(b); if (b.z === 3) r.jc += j; else if (b.z === 5) r.ji += j; else r.jo += j; }
    if (b.c) { const s = sget(b.c); s.up += b.occ * Z.pw; s.uw += b.occ * (Z.res ? .5 : .4); }
    const e = S.edges.get(b.e); if (e && e.tOn) r.tb += Z.res ? b.occ : 0;
  }
  r.hap = r.pop ? r.hap / r.pop : 60; r.workers = r.pop * .56; r.fill = r.jobs ? Math.min(1, r.workers / r.jobs) : 1; r.unemp = r.workers > 20 ? Math.max(0, 1 - r.jobs / r.workers) : 0;
  let road = 0, n = 0, l = 0; for (const e of S.edges.values()) { if (!e.lock) road += e.len * ROADS[e.type].up * (e.tram ? 1.6 : 1); if (e.tOn) r.tram += e.len; if (e.n > .5) { n += e.n; l += e.n * flow(e); } }
  r.up.road = road; r.flow = n ? l / n : 1; r.sup = sup; const s = sup.get(oc) || { p: 0, w: 0, s: 0, up: 0, uw: 0 };
  r.power = [s.up, s.p]; r.water = [s.uw, s.w]; r.sew = [s.uw, s.s]; r.oc = oc;
  S.pop = Math.round(r.pop); R = Object.assign(r, { month: R.month }); 
  // 수요
  const tx = S.tax, base = r.pop < 200 ? 85 : 34, un = S.mile, bal = (r.jobs - r.workers) / Math.max(r.workers, 80);
  const vac = r.homes ? 1 - r.pop / r.homes : 0;
  const dr = clamp(base + bal * 110 + (r.hap - 52) * 1.3 - (tx.r - 10) * 5 - Math.max(0, vac - .12) * 160, 0, 100);
  const need = (have, want, t) => clamp((want - have) / Math.max(want, 25) * 190 - (t - 10) * 5, 0, 100);
  S.dem = [0, dr, un >= 2 ? dr * clamp(r.pop / 5000 + .25, 0, 1) : 0, r.pop < 40 ? 0 : need(r.jc, r.pop * (.16 + r.station * .025), tx.c), un >= 3 ? need(r.jo, r.pop * .11, tx.o) : 0, r.pop < 15 ? 45 : need(r.ji, 25 + r.pop * ((un >= 3 ? .28 : .37) + r.station * .03), tx.i)];
}

function tryGrow(z) {
  const L = front[z]; if (!L || !L.length) return false; const Z = ZONES[z], c = L[rand() * L.length | 0];
  if (c.b || c.z !== z || S.nodes.get(c.e.a).c !== R.oc) return false;
  const cols = c.e.cells[c.si], ok = (i, d) => cols[i] && cols[i][d] && !cols[i][d].b && cols[i][d].z === z;
  let w = c.q === 1 ? Z.w[0] : c.q === 2 ? Z.w[1] + 1 : Z.w[0] + (rand() * (Z.w[1] - Z.w[0] + 1) | 0), d = c.q === 1 ? Z.d[0] : c.q === 2 ? 4 : Z.d[0] + (rand() * (Z.d[1] - Z.d[0] + 1) | 0), i0 = c.i, i1 = c.i;
  while (i1 - i0 + 1 < w) { if (ok(i1 + 1, 0)) i1++; else if (ok(i0 - 1, 0)) i0--; else break; } w = i1 - i0 + 1;
  let dd = 0; while (dd < d) { let all = true; for (let i = i0; i <= i1; i++) if (!ok(i, dd)) { all = false; break; } if (!all) break; dd++; } d = dd;
  if (w < Z.min || d < Z.min) return false;
  const a = cols[i0][0], b = cols[i1][0], ax = a.x - Math.cos(a.a) * C / 2, ay = a.y - Math.sin(a.a) * C / 2, bx = b.x + Math.cos(b.a) * C / 2, by = b.y + Math.sin(b.a) * C / 2, ang = Math.atan2(by - ay, bx - ax);
  const o = [-Math.sin(ang) * c.sd, Math.cos(ang) * c.sd], n = { id: S.nid++, z, a: ang, sd: c.sd, w: w * C, d: d * C, lv: 1, occ: 0, hp: 55, bad: 0, day: S.day, x: (ax + bx) / 2 + o[0] * (d - 1) * C / 2, y: (ay + by) / 2 + o[1] * (d - 1) * C / 2 };
  if (Math.abs(b.a - a.a) > .01) for (const q of blds4(n.x, n.y)) if (rectHit(n, q)) return false;
  if (samples(n).some(p => !roadClear(p[0], p[1], -.8))) return false;
  S.blds.set(n.id, n); for (let i = i0; i <= i1; i++) for (let k = 0; k < d; k++) cols[i][k].b = n.id; markCells(n, n.id); attach(n); cover(n); return true;
}
function rebuildFront() { front = [[], [], [], [], [], []]; for (const c of cells) if (c.d === 0 && c.z && !c.b) front[c.z].push(c); frontDirty = false; }

function evalB(b) {
  const e = S.edges.get(b.e), Z = ZONES[b.z], s = R.sup.get(b.c), u = (b.id * 37 % 100) / 100, k = b.cv, w = b.why = [];
  b.np = !s || u >= s.p / (s.up || 1); b.nw = !s || u >= s.w / (s.uw || 1); b.ns = !s || u >= s.s / (s.uw || 1);
  const add = (t, v) => { if (Math.abs(v) >= .6) w.push([t, v]); return v; };
  const p = pollAt(b.x, b.y), noise = e ? clamp(e.load * .8 + ROADS[e.type].rank * .08, 0, 1) : 0, res = Z.res;
  let h = 58 - S.mile * 2.2;
  h += add('전기 없음', b.np ? -26 : 0) + add('물 없음', b.nw ? -26 : 0) + add('하수 처리 부족', b.ns ? -12 : 0);
  h += add('의료', k.health * (res ? 9 : 2)) + add('교육', k.edu * (res ? 9 : b.z === 4 ? 12 : 3)) + add('치안', k.police * 7) + add('소방', k.fire * 6) + add('공원', k.park * (res ? 12 : 5));
  h += add('매연', -p * (b.z === 5 ? 2 : res ? 34 : 14)) + add('도로 소음', -noise * (res ? 9 : 0)) + add('교통 정체', -(1 - R.flow) * 16);
  const t = Z.res ? S.tax.r : b.z === 3 ? S.tax.c : b.z === 5 ? S.tax.i : S.tax.o; h += add('세금', -(t - 10) * 2.4) + add('시청', R.hall ? 4 : 0) + add('전차 이용', e && e.tOn ? 5 : 0);
  if (res) h += add('실업', -R.unemp * 26); else h += add('일손 부족', -(1 - R.fill) * 18);
  b.hp = lerp(b.hp, clamp(h, 0, 100), .35);
  b.lv0 = clamp(.2 + k.park * .25 + k.edu * .15 + k.health * .1 + k.police * .1 + (T.land(b.x, b.y) < 220 ? .12 : 0) + (e ? ROADS[e.type].rank * .04 : 0) - p * .5, 0, 1);
  const cap = zcap(b), okk = b.c === R.oc && !b.np && !b.nw;
  if (res) { const goal = !b.c || b.c !== R.oc ? 0 : b.hp > 24 ? cap * clamp(.5 + S.dem[b.z === 1 ? 1 : 2] / 60, .6, 1) : cap * .3; b.occ = goal > b.occ ? Math.min(goal, b.occ + cap * .2 + .5) : lerp(b.occ, goal, .1); }
  else b.occ = lerp(b.occ, okk ? cap * R.fill : 0, .3);
  // 발전과 폐가
  const score = b.hp + b.lv0 * 22; b.bad = b.hp < 24 || !b.c || b.c !== R.oc ? b.bad + 1 : Math.max(0, b.bad - 2);
  if (b.bad > 22) { b.dead = 1; b.occ = 0; }
  if (b.lv < 5 && okk && !b.ns && score > 64 + b.lv * 7 && S.day - b.day > 70 + b.lv * 45 && rand() < .3) { b.lv++; b.day = S.day; b.sh = null; onCity(); }
}
function tickDay() {
  S.day++; if (frontDirty) rebuildFront(); stats();
  const urge = Math.max(1, Math.min(6, 1 + S.pop / 2500)); let grew = false;
  for (let z = 1; z < 6; z++) { const n = S.dem[z] / 100 * urge * 1.3; for (let k = 0; k < n; k++) if (rand() < n - k) for (let t = 0; t < 5; t++) if (tryGrow(z)) { grew = true; break; } }
  if (grew) { onCity(); if (S.day % 4 === 0) frontDirty = true; }
  for (const b of S.blds.values()) if (!b.k && (b.id + S.day) % 6 === 0) { evalB(b); if (b.dead && rand() < .12) { removeB(b); onCity(); news('빈 건물이 헐렸습니다. 공터가 된 자리를 다시 살펴보세요.', 'dead', 200); } }
  if (S.day % 12 === 0) { pollution(); fires(); }
  if (S.day % 5 === 0) advise();
  const m = MILES[S.mile + 1]; if (m && S.pop >= m.pop) { S.mile++; S.money += m.gift; news(`${S.name}, 인구 ${won(m.pop)}명을 넘어 ${m.name}${jo(m.name)} 승격. 장려금 ${won(m.gift)}원.`); onMile(m); }
  if (dateOf(S.day).getDate() === 1) month();
}
const jo = w => { const c = (w.charCodeAt(w.length - 1) - 0xAC00) % 28; return c === 0 || c === 8 ? '로' : '으로'; };
const iga = w => (w.charCodeAt(w.length - 1) - 0xAC00) % 28 ? '이' : '가';
function month() {
  const t = S.tax, k = (R.hall ? 1.05 : 1) * .74, f = R.fill, inc = { r: R.pop * t.r * .15 * k, c: R.jc * f * t.c * .3 * k, i: R.ji * f * t.i * .24 * k, o: R.jo * f * t.o * .36 * k, tram: Math.min(R.tb, R.tram * 1.2) * .55 };
  const out = { road: R.up.road || 0, util: R.up.util || 0, pub: R.up.pub || 0, park: R.up.park || 0, tran: R.up.tran || 0, loan: S.loan * .008, adm: Math.pow(R.pop, 1.5) * .006 };
  const sum = o => Object.values(o).reduce((a, b) => a + b, 0), net = sum(inc) - sum(out);
  R.month = { inc, out, net }; S.money += net; S.hist.push([S.pop, Math.round(S.money)]); if (S.hist.length > 240) S.hist.shift();
  if (S.money < 0) news('시 금고가 바닥났습니다. 세율을 올리거나 시 채권을 발행하세요.', 'broke', 120);
  const y = dateOf(S.day).getFullYear(); if (y !== S.flags.year) { if (S.flags.year) { const e = eraOf(y); if (e !== eraOf(y - 1)) news(`시가도 개정판 발행. ${ERAS[e].name} 판식으로 바뀌었습니다.`); } S.flags.year = y; }
}
function pollution() {
  const n = new Float32Array(PX * PY);
  for (const b of S.blds.values()) { const p = b.k ? SERV[b.k].pol || 0 : b.z === 5 ? b.occ / 90 : 0; if (p) { const i = clamp(b.x / PW | 0, 1, PX - 2), j = clamp(b.y / PW | 0, 1, PY - 2); poll[j * PX + i] += p * .16; } }
  for (let j = 1; j < PY - 1; j++) for (let i = 1; i < PX - 1; i++) { const k = j * PX + i; n[k] = Math.min(1.4, (poll[k] * 4 + poll[k - 1] + poll[k + 1] + poll[k - PX] + poll[k + PX]) / 8 * .9); } poll = n;
}
function fires() {
  const L = [...S.blds.values()].filter(b => !b.k); if (L.length < 25 || rand() > .1) return;
  const b = L[rand() * L.length | 0], c = b.cv.fire, e = S.edges.get(b.e), at = e ? e.name : '시가지';
  if (rand() < .25 + c * .72) { if (c > .25) news(`${at}에 불. 소방서가 곧바로 출동해 껐습니다.`, 'fireok', 240); }
  else { b.burn = 40; removeB(b); onCity(); ruins.push({ x: b.x, y: b.y, t: 1 }); news(`${at}에 불이 나 건물 한 채가 탔습니다. 근처에 소방서가 필요합니다.`, 'fire', 60); }
}
let ruins = [];
function advise() {
  if (S.pop < 30) return; const lack = (p, n) => p[0] > p[1] * n;
  if (lack(R.power, 1)) news('전력이 모자라 일부 거리가 정전입니다. 발전소를 더 지으세요.', 'pw', 60); else if (lack(R.power, .88)) news('전력 여유가 얼마 남지 않았습니다.', 'pw2', 150);
  if (lack(R.water, 1)) news('물이 모자랍니다. 급수탑이나 정수장이 필요합니다.', 'wt', 60);
  if (lack(R.sew, 1)) news('하수가 넘칩니다. 물가에 하수 시설을 더 지으세요.', 'sw', 60);
  if (R.flow < .6) news('길이 막힙니다. 교통 주제도에서 붉은 도로를 확인하세요.', 'jam', 120);
  if (R.unemp > .15 && S.pop > 200) news('일자리를 찾는 주민이 늘었습니다. 상업지나 공업지를 넓히세요.', 'un', 120);
  if (R.fill < .75 && R.jobs > 100) news('공장과 점포에 일손이 모자랍니다. 주택지를 넓히세요.', 'fl', 120);
  if (S.pop > 500 && ![...S.blds.values()].some(b => b.k === 'school')) news('학부모들이 초등학교를 지어 달라고 청원했습니다.', 'sch', 200);
  if (S.pop > 800 && ![...S.blds.values()].some(b => b.k === 'clinic' || b.k === 'hosp')) news('아픈 주민이 갈 의원이 없습니다.', 'cl', 200);
}

// ---- 차량. 출발지와 목적지를 잡고 실제 경로를 달리며, 도로별 밀도가 속도를 정한다 ----
function pick(L) { for (let i = 0; i < 6; i++) { const b = L[rand() * L.length | 0]; if (b.e && S.edges.has(b.e) && rand() < b.occ / 60 + .1) return b; } return null; }
function spawn(w) {
  if (!R.res || !R.res.length) return; let a = pick(R.res), b = R.work.length && rand() < .8 ? pick(R.work) : pick(R.res); if (!a) return;
  const ext = rand() < .16; let on = null; if (ext) { for (const n of S.nodes.values()) if (n.out) on = n; if (rand() < .5) a = R.work.length ? pick(R.work) || a : a; } else if (!b || a === b) return;
  const ea = S.edges.get(a.e); if (!ea) return;
  if (!ext) { const eb = S.edges.get(b.e); if (!eb) return; if (ea.tOn && eb.tOn && rand() < .6) return; if (hyp(a.x - b.x, a.y - b.y) < 160) return; if (rand() < .5) [a, b] = [b, a]; }
  if (ext && rand() < .5) { const p = trip(null, on, a, null); if (p) add(p, w); } else { const p = ext ? trip(a, null, null, on) : trip(a, null, b, null); if (p) add(p, w); }
}
function trip(a, an, b, bn) {
  let from, to, path = [], s0, s1;
  const ea = a && S.edges.get(a.e), eb = b && S.edges.get(b.e); if (ea && eb && ea === eb) return null; if ((a && !ea) || (b && !eb)) return null;
  from = a ? (a.s < ea.len / 2 ? ea.a : ea.b) : an.id; to = b ? (b.s < eb.len / 2 ? eb.a : eb.b) : bn.id;
  const r = from === to ? [] : route(from, to); if (!r) return null; path = r;
  if (a && !(path[0] && path[0].e === ea)) { path.unshift({ e: ea, dir: from === ea.b }); s0 = from === ea.b ? a.s : ea.len - a.s; } else if (a) s0 = path[0].dir ? a.s : ea.len - a.s;
  if (b) { const l = path[path.length - 1]; if (!(l && l.e === eb)) path.push({ e: eb, dir: to === eb.a }); const q = path[path.length - 1]; s1 = q.dir ? b.s : eb.len - b.s; }
  return path.length ? { path, s: s0 || 0, end: s1 } : null;
}
function add(p, w) { agents.push({ ...p, i: 0, w, c: rand() < .22 ? 1 : 0, v: .8 + rand() * .35 }); p.path[0].e.n += w; }
function moveCars(dt) {
  const want = Math.min(420, S.pop * .045), w = Math.max(1, S.pop * .045 / 420);
  for (let k = 0; k < 3 && agents.length < want; k++) if (rand() < .6) spawn(w);
  for (let k = agents.length - 1; k >= 0; k--) {
    const a = agents[k], q = a.path[a.i], e = q.e; let dead = !S.edges.has(e.id);
    if (!dead) { a.s += dt * ROADS[e.type].sp * flow(e) * a.v; if (a.i === a.path.length - 1 && a.s >= (a.end ?? e.len)) dead = true; else if (a.s >= e.len) { a.s -= e.len; e.n -= a.w; a.i++; const n = a.path[a.i].e; n.n += a.w; continue; } }
    if (dead) { e.n -= a.w; agents[k] = agents[agents.length - 1]; agents.pop(); }
  }
  const f = Math.min(1, dt * .12); for (const e of S.edges.values()) { if (e.n < .01) e.n = 0; e.load = lerp(e.load, Math.min(1.4, e.n * 15 / (Math.max(e.len, 45) * ROADS[e.type].lanes)), f); }
  // 전차
  const on = R.tram ? [...S.edges.values()].filter(e => e.tOn) : [], tn = Math.min(40, Math.ceil(R.tram / 450));
  trams = trams.filter(t => S.edges.has(t.e.id) && t.e.tOn); while (trams.length < tn && on.length) trams.push({ e: on[rand() * on.length | 0], dir: rand() < .5, s: 0, wait: 0 }); if (trams.length > tn) trams.length = tn;
  for (const t of trams) { if (t.wait > 0) { t.wait -= dt; continue; } t.s += dt * 30; if (t.s >= t.e.len) { const n = S.nodes.get(t.dir ? t.e.b : t.e.a), o = n.e.map(i => S.edges.get(i)).filter(e => e.tOn && e !== t.e); const e = o.length ? o[rand() * o.length | 0] : t.e; t.dir = e === t.e ? !t.dir : e.a === n.id; t.s = 0; t.e = e; t.wait = .8; } }
  if (!train) { if (rand() < dt * .05) train = { x: rand() < .5 ? -120 : W + 120, stop: 0 }, train.v = train.x < 0 ? 1 : -1; }
  else if (train.stop > 0) train.stop -= dt; else { train.x += train.v * 75 * dt; if (!train.did) for (const b of S.blds.values()) if (b.k === 'station' && Math.abs(b.x + 60 * train.v - train.x) < 6) { train.stop = 5; train.did = 1; } if (train.x < -200 || train.x > W + 200) train = null; }
}

// 시작용 작은 읍. 실제 도구와 같은 함수로 짓고 미리 몇 해를 돌린다
function starter() {
  const x0 = T.start.x + 420, y0 = T.start.y, bx = 174, by = 142; S.money = 1e6;
  // 물길 쪽으로 휘어 가는 본길을 따라 뒷길과 샛길이 붙은 옛 읍 모양
  const my = x => y0 + 52 * smooth(0, 260, x0 - x) * Math.sin((x0 - x) / 270), X = [0, 178, 340, 531, 700, 880], sk = [0, 13, -9, 16, -14, 6];
  const cy = (x, j) => my(x) + j * 147 + 9 * j * Math.sin(x / 150 + j), cx = (i, j) => x0 - X[i] + sk[i] * j + 5 * j * j * (i % 2 ? 1 : -1);
  const rowR = (j, a, b, t, n) => { const u = cx(a, j), w = cx(b, j), k = Math.ceil((u - w) / 22), o = []; for (let i = 0; i <= k; i++) { const x = lerp(u, w, i / k); o.push([x, cy(x, j)]); } addRoad(o, t, n); };
  const colR = (i, a, b) => { const o = []; for (let j = a; j <= b + .01; j += .125) { const x = cx(i, j); o.push([x, cy(x, j)]); } addRoad(o, 'street'); };
  rowR(0, 0, 5, 'avenue', '중앙대로'); rowR(-1, 1, 4, 'street'); rowR(1, 1, 5, 'street'); rowR(-2, 2, 4, 'street'); rowR(2, 1, 3, 'street');
  colR(1, -1, 2); colR(2, -2, 2); colR(3, -2, 2); colR(4, -2, 1); colR(5, 0, 1);
  const wx = cx(5, 0), wy0 = cy(wx, 0); let q = null;
  for (let x = wx; x > wx - 900; x -= 10) if (T.land(x, y0) < 60) { q = x; break; }
  const end = [q ?? wx - 200, y0 + 10], c1 = [lerp(wx, end[0], .4), wy0 - 40], cv = []; for (let t = 0; t <= 1.001; t += .1) cv.push([lerp(lerp(wx, c1[0], t), lerp(c1[0], end[0], t), t), lerp(lerp(wy0, c1[1], t), lerp(c1[1], end[1], t), t)]);
  addRoad(cv, 'street', '나루로'); rebuildNet();
  for (const c of cells) { const dy = c.y - my(c.x); if (c.x > x0 - X[1] - 4) { if (c.e.type !== 'high') c.z = 5; } else if (Math.abs(dy) < 78 && c.x > x0 - 620) c.z = 3; else if (c.x > x0 - X[5] + 20 && dy < 150) c.z = 1; }
  const put = (k, x, y) => { let b = build(k, x, y); for (let i = 0; b.bad && i < 110; i++) b = build(k, x + (rand() - .5) * (60 + Math.min(i, 40) * 8), y + (rand() - .5) * (60 + Math.min(i, 40) * 8)); return !b.bad; };
  put('outfall', end[0], end[1] + 22); put('psmall', x0 - bx * .5, y0 + 40); put('wtower', x0 - bx * 4.5, y0 - 35); put('school', x0 - bx * 2.5, y0 - by * 2 - 45); put('plaza', x0 - bx * 3 + 30, y0 + 30); put('clinic', x0 - bx * 2.4, y0 + by - 26);
  newSim(); for (let i = 0; i < 400 && (i < 40 || R.homes < 270); i++) tickDay(); for (let i = 0; i < 6; i++) pollution();
  S.day = 0; for (const b of S.blds.values()) b.day = -40 - (b.id * 13 % 40); S.money = 42000; S.loan = 0; S.mile = Math.min(S.mile, S.pop >= 400 ? 1 : 0); S.news = []; S.hist = []; S.flags = {}; S.last = null; stats();
  news(`${S.name} 시가도 제1판 발행. 이제 이 도시는 당신이 그립니다.`);
}
