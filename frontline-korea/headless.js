// 회전 사령부 헤드리스: AI 대 AI. node headless.js <mapdata.js> <scen id> [seed] [verbose]
const fs = require('fs'), vm = require('vm'), path = require('path');
const ctx = { console, process, Buffer, Math, Date, Set, Map, Float32Array, Float64Array, Int32Array, Int16Array, Uint8Array };
vm.createContext(ctx);
const run = f => vm.runInContext(fs.readFileSync(f, 'utf8').replace(/^const (MAPDATA|SCEN|SIM|AI) =/m, 'var $1 ='), ctx, { filename: f });
run(process.argv[2]);
const src = path.join(__dirname, 'src');
for (const f of ['water.js', 'gens.js', 'engine.js', 'ai.js', ...fs.readdirSync(src).filter(f => f.startsWith('scen_'))]) {
  let t = fs.readFileSync(path.join(src, f), 'utf8').replace(/^const (SCEN|SIM|AI|GEN|WATER) =/m, 'var $1 =').replace(/^const SCEN = \[\];/m, 'var SCEN = [];');
  vm.runInContext(t, ctx, { filename: f });
}
vm.runInContext(`
var MAPS = {}; for (const k in MAPDATA) MAPS[k] = SIM.prepMap(MAPDATA[k]);
`, ctx);
const id = process.argv[3] || 'im92', seed = +(process.argv[4] || 1), verbose = process.argv[5];
ctx.ARGS = { id, seed, verbose };
vm.runInContext(`
(() => {
  const sc = SCEN.find(s => s.id === ARGS.id);
  const t0 = Date.now();
  const G = SIM.newGame(sc, MAPS, { seed: ARGS.seed, player: 0 });
  let li = 0;
  const fmt = t => { const d = SIM.dateOf(sc, t); return (d.getUTCMonth() + 1) + '/' + d.getUTCDate() + ' ' + String(d.getUTCHours()).padStart(2, '0') + 'h'; };
  while (!G.over && G.t < sc.days * 24 + 1) {
    SIM.step(G); AI.tick(G, 1); AI.tick(G, 2);
    for (; li < G.log.length; li++) { const e = G.log[li]; if (ARGS.verbose === 'v' || e.big || e.kind === 'place' || e.kind === 'event' || (e.kind === 'battle' && e.msg.includes('끝'))) console.log(fmt(e.t), e.msg); }
    G.toasts.length = 0;
  }
  console.log('---', G.over ? G.over.why + ' → ' + (G.over.side ? sc.sides[G.over.side].nm : '') : '미결', 'day', (G.t / 24).toFixed(1), 'will', G.sides[1].will.toFixed(0), G.sides[2].will.toFixed(0), 'lost', Math.round(G.sides[1].lost), Math.round(G.sides[2].lost), 'ms', Date.now() - t0);
  if (ARGS.verbose === 'b') for (const B of G.done) if (B.s[1].men0 + B.s[2].men0 > 6000) console.log('  [B]', fmt(B.t0), B.nm, B.hrs + 'h', [1, 2].map(s => [...B.s[s].ids].map(i => G.A.get(i).ldr).join('/') + ' ' + Math.round(B.s[s].men0) + '-' + Math.round(B.s[s].lost)).join(' vs '), 'W' + B.winner);
  const where = a => { const p = SIM.nearPlace(G, a.x, a.y, 12); return p ? p.nm : (a.x|0) + ',' + (a.y|0); };
  for (const a of G.armies) if (!a.dead && (ARGS.verbose === 'v' || a.men0 > 5000)) console.log('  ', sc.sides[a.side].nm, a.nm, Math.round(SIM.menOf(a)), '/', a.men0, a.st, where(a), 'mor', a.mor | 0, 'food', a.food.toFixed(1));
})();
`, ctx);
