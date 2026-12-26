// 화면 없이 AI 대 AI로 시나리오를 돌려 본다: node headless.js ../index.html [시나리오 id] [seed]
'use strict';
const fs = require('fs'), vm = require('vm');
const html = fs.readFileSync(process.argv[2], 'utf8');
const js = html.slice(html.indexOf('<script>\n') + 9, html.lastIndexOf('</script>'));
const core = js.slice(0, js.indexOf('/* ===== ui.js ===== */'));
const ctx = { console, Buffer, atob, Math, Date, JSON, Float32Array, Float64Array, Int32Array, Uint8Array, Uint16Array, Int16Array, Uint32Array, Int8Array, Map, Set, Array, Object, String, Number, Infinity, NaN, isFinite, parseInt, parseFloat, performance: { now: () => Date.now() } };
vm.createContext(ctx);
vm.runInContext(core + '\n;globalThis.__ = { SIM, SCEN, MAPDATA, WAR };', ctx);
const { SIM, SCEN, MAPDATA } = ctx.__;
const MAPS = {}; for (const k in MAPDATA) MAPS[k] = SIM.prepMap(MAPDATA[k]);
const only = process.argv[3], seed = +(process.argv[4] || 12345);
for (const sc of SCEN) {
  if (only && sc.id !== only) continue;
  const t0 = Date.now();
  const G = SIM.newGame(MAPS, sc, 1, { aiSides: [1, 2], seed, dl: 'hist' });
  const n0 = [1, 2].map(s => G.units.filter(u => u.side === s).length);
  const marks = [];
  while (!G.over && G.t < sc.days * 24 + 5) {
    SIM.step(G);
    if (G.t % (24 * 15) === 0) marks.push(`d${G.t / 24}:${Math.round(G.vpFrac * 100)}%`);
  }
  const alive = [1, 2].map(s => G.units.filter(u => u.side === s && !u.dead).length);
  console.log(`${sc.id} ${sc.name}: ${G.result ? `승자 ${G.result.w} (lvl ${G.result.lvl}) ${G.result.why}` : '미결'} · 일수 ${(G.t / 24).toFixed(1)} · 점수 ${Math.round((G.vpFrac || 0) * 100)}% · 부대 ${n0.join('/')}→${alive.join('/')} · ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  console.log('   ' + marks.join(' '));
  if (G.war) console.log('   의지: ' + Object.values(G.war.nat).map(o => `${o.p.id}=${Math.round(o.will)}${o.out ? '(out)' : ''}`).join(' '));
  const ev = G.log.filter(l => l.kind === 'event').map(l => `d${Math.floor((l.t || 0) / 24)} ${String(l.msg).slice(0, 38)}`);
  console.log('   사건: ' + ev.join(' | '));
  if (process.env.VPDUMP) console.log('   VP: ' + Object.entries(G.vpOwner || {}).map(([k, v]) => `${k}:${v}`).join(' '));
}
