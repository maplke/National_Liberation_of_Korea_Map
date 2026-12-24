/* ===== scen_boshin.js ===== */
'use strict';
/* ============================================================
   1868 보신 전쟁: 도바·후시미에서 아이즈 와카마쓰까지
   ============================================================ */
(() => {
  const D = 24, A = SIM.AIM;
  const byTag = (G, t) => G.armies.find(a => !a.dead && (a.tag === t || (a.gens && a.gens.some(g => g.tag === t))));
  const own = (G, k) => G.PL[k] && G.PL[k].side;
  const NORTH = ['sendai', 'yonezawa', 'nagaoka', 'nihonmatsu', 'morioka', 'akita', 'sendai2'];
  const spawn = (G, d, msg) => { const a = SIM.addArmy(G, d); if (a && msg) SIM.say(G, msg, { kind: 'event', side: d.side, x: a.x, y: a.y }); return a; };
  const gen = (G, side, nm, ldr, men, mix, q, keys, tag) => {
    const k = keys.find(k => own(G, k) === side); if (!k) return null;
    return SIM.addArmy(G, { side, nm, ldr, men, mix, q, at: k, tag: tag || '', sk: 3 });
  };

  SCEN.push({
    id: 'bo68', map: 'japan', era: 'bak', name: '1868 보신 전쟁', op: '도바·후시미에서 아이즈 와카마쓰까지',
    year: 1868, start: [1868, 1, 27, 6], days: 300, minDay: 20, cmb: 1, sgK: 1,
    sides: { 1: { nm: '신정부군', kj: '官軍', c: '#8b2e2a', ink: '#fbf1e6' }, 2: { nm: '구막부·열번', kj: '舊幕府', c: '#2c4d78', ink: '#eef2f8' } },
    dateNote: '양력. 게이오 4년 음력 정월 3일',
    lunar: [[1868, 1, 25, 1], [1868, 2, 23, 2], [1868, 3, 24, 3], [1868, 4, 23, 4], [1868, 5, 22, 4, 1], [1868, 6, 20, 5], [1868, 7, 20, 6], [1868, 8, 18, 7], [1868, 9, 16, 8], [1868, 10, 16, 9], [1868, 11, 14, 10]],
    nengo: [[1868, 1, 1, '게이오 4년'], [1868, 10, 23, '메이지 원년']],
    desc: '게이오 4년 정월 3일 (1868년 1월 27일), 오사카성을 나선 구막부군 1만 5천이 도바 가도와 후시미 가도로 교토를 향합니다. 교토를 지키는 사쓰마·조슈의 신정부군은 그 절반도 되지 않습니다. 그러나 이쪽에는 양식 소총과 대포, 그리고 곧 내걸릴 비단 깃발이 있습니다.',
    goal: {
      1: '처음 며칠 교토를 지키면 비단 깃발이 오르고 요시노부가 오사카를 떠납니다. 그 뒤 동해도·동산도·북륙도로 동쪽을 치고 에도를 받아내십시오. 여름에는 오우에쓰 열번 동맹이 일어섭니다. 시라카와와 나가오카를 넘어 아이즈로 가거나, 센다이와 요네자와를 먼저 떼어 내 아이즈를 홀로 남기십시오.',
      2: '도바와 후시미에서 바라는 것은 교토와 천황입니다. 그러지 못하면 에도와 간토를 지키며 시간을 버십시오. 에도를 잃지 않은 채 열번 동맹이 일어서면 동쪽에 따로 설 수 있습니다. 에도를 잃었다면 시라카와·나가오카에서 관군을 막고, 아이즈와 센다이를 겨울까지 지키십시오.' },
    intro: '게이오 4년 정월 3일 오후, 도바 가도 오에다바시에서 사쓰마 포대가 불을 뿜었습니다. 보신 전쟁이 시작됩니다.',
    sea: [[135.43, 34.66, 139.73, 35.62, 3, 12], [135.43, 34.66, 138.38, 34.99, 3, 12], [139.73, 35.62, 141.0, 38.25, 3, 24], [139.04, 37.92, 139.82, 38.91, 3, 12]],
    places: [
      ['교토', 'town', 1, 0, 10], ['후시미', 'town', 1, 0, 2], ['도바', 'town', 1, 0, 1], ['오쓰', 'town', 1, 0, 1], ['히코네', 'castle', 1, 3, 2, 40], ['나라', 'town', 1, 0, 1],
      ['요도', 'castle', 2, 2, 2, 30], ['히라카타', 'town', 2, 0, 1], ['오사카', 'castle', 2, 5, 8, 90, { cap: 8000 }], ['사카이', 'town', 2, 0, 1], ['효고', 'town', 2, 0, 1],
      ['구와나', 'castle', 2, 2, 2, 30], ['나고야', 'castle', 0, 4, 3, 60], ['오가키', 'castle', 1, 3, 1, 40], ['후쿠이', 'castle', 1, 3, 1, 40], ['가나자와', 'castle', 0, 4, 2, 60],
      ['슨푸', 'castle', 2, 3, 2, 40], ['하코네', 'pass', 2, 0, 1], ['오다와라', 'castle', 2, 4, 2, 40], ['고후', 'castle', 2, 3, 2, 40], ['가쓰누마', 'town', 2, 0, 1],
      ['마쓰모토', 'castle', 0, 3, 1, 40], ['다카사키', 'castle', 2, 2, 1, 30], ['에도', 'castle', 2, 5, 12, 120, { cap: 10000 }], ['요코하마', 'port', 2, 0, 2],
      ['우쓰노미야', 'castle', 2, 3, 2, 40], ['닛코', 'town', 2, 0, 1], ['다카다', 'castle', 1, 3, 1, 40],
      ['시라카와', 'castle', 2, 2, 3, 40], ['다나구라', 'castle', 2, 2, 1, 30], ['다이라', 'castle', 2, 2, 1, 30], ['미하루', 'castle', 2, 2, 1, 30], ['니혼마쓰', 'castle', 2, 3, 2, 40],
      ['보나리 고개', 'pass', 2, 0, 1], ['이나와시로', 'town', 2, 0, 1], ['아이즈와카마쓰', 'castle', 2, 4, 12, 75, { cap: 5000, big: true }], ['후쿠시마', 'castle', 2, 2, 1, 30],
      ['요네자와', 'castle', 2, 3, 3, 50], ['센다이', 'castle', 2, 3, 6, 60], ['야마가타', 'castle', 2, 2, 2, 30], ['쓰루오카', 'castle', 2, 3, 3, 60],
      ['구보타', 'castle', 2, 2, 2, 40], ['모리오카', 'castle', 2, 3, 2, 40],
      ['나가오카', 'castle', 2, 3, 4, 40], ['오지야', 'town', 2, 0, 1], ['가시와자키', 'town', 2, 0, 1], ['니가타', 'port', 2, 0, 3], ['시바타', 'castle', 2, 2, 1, 30],
    ],
    subs: { aizuK: [['히지카타 도시조', 5, '誠']], nagaoka: [['야마모토 다테와키', 3, '山']] },
    armies: [
      // ---------- 신정부군 ----------
      { side: 1, tag: 'toba', nm: '사쓰마 번병 (도바)', ldr: '이지치 마사하루', mon: '薩', sk: 4, men: 2400, mix: 'rifle', q: 1.4, mor: 92, ent: 0.8, at: [135.745, 34.955] },
      { side: 1, tag: 'fushimi', nm: '사쓰마·조슈 (후시미)', ldr: '사이고 다카모리', mon: '薩', sk: 5, men: 1800, mix: 'rifle', q: 1.4, mor: 92, ent: 0.8, at: [135.772, 34.945], hq: true },
      { side: 1, tag: 'tosa', nm: '도사 번병', ldr: '이타가키 다이스케', mon: '土', sk: 4, men: 1000, mix: 'rifle', q: 1.1, at: '교토' },
      { side: 1, tag: 'kgar', nm: '교토 경비 제번', ldr: '어소 경비대', mon: '錦', sk: 2, men: 1500, mix: 'old', q: 0.8, at: '교토' },
      // ---------- 구막부 ----------
      { side: 2, tag: 'takigawa', nm: '막부 보병 (도바 가도)', ldr: '다키가와 도모타카', mon: '葵', sk: 2, men: 6000, mix: 'mixed', q: 0.75, mor: 68, at: [135.72, 34.905], note: '행군 대열 그대로 진군' },
      { side: 2, tag: 'aizuK', nm: '아이즈·신센구미 (후시미 가도)', ldr: '하야시 곤스케', mon: '會', sk: 3, men: 4000, mix: 'mixed', q: 0.95, mor: 72, at: [135.765, 34.91], note: '히지카타 도시조의 신센구미 · 구와나 번병' },
      { side: 2, tag: 'osaka', nm: '오사카성 수비대', ldr: '도쿠가와 요시노부', mon: '葵', sk: 2, men: 5000, mix: 'mixed', q: 0.8, at: '오사카', inPl: true, gar: true, hq: true },
      { side: 2, tag: 'edo', nm: '에도성 수비대', ldr: '가쓰 가이슈', mon: '葵', sk: 3, men: 6000, mix: 'mixed', q: 0.8, at: '에도', inPl: true, gar: true },
      { side: 2, tag: 'otori', nm: '전습대', ldr: '오토리 게이스케', mon: '傳', sk: 3, men: 3000, mix: 'rifle', q: 1.0, at: '에도' },
      { side: 2, tag: 'kofu', nm: '고후성 수비대', ldr: '고후 근번', mon: '甲', sk: 2, men: 800, mix: 'old', q: 0.7, at: '고후', inPl: true, gar: true },
      { side: 2, tag: 'sunpu', nm: '슨푸성 수비대', ldr: '슨푸 근번', mon: '駿', sk: 2, men: 800, mix: 'old', q: 0.7, at: '슨푸', inPl: true, gar: true },
      { side: 2, tag: 'aizu', nm: '아이즈 번병', ldr: '마쓰다이라 가타모리', mon: '會', sk: 3, men: 5000, mix: 'mixed', q: 1.25, at: '아이즈와카마쓰', inPl: true, gar: true },
      { side: 2, tag: 'aizuS', nm: '아이즈 시라카와 방면', ldr: '사이고 다노모', mon: '會', sk: 3, men: 2500, mix: 'mixed', q: 1.1, at: '시라카와' },
      { side: 2, tag: 'shonai', nm: '쇼나이 번병', ldr: '사카이 겐바', mon: '庄', sk: 5, men: 3000, mix: 'rifle', q: 1.35, at: '쓰루오카' },
      { side: 2, tag: 'sendai', nm: '센다이 번병', ldr: '다테 요시쿠니', mon: '仙', sk: 2, men: 8000, mix: 'old', q: 0.75, at: '센다이', lock: { cond: G => G.flags.alliance, why: '열번 동맹이 맺어지기 전에는 움직이지 않습니다' } },
      { side: 2, tag: 'yonezawa', nm: '요네자와 번병', ldr: '우에스기 나리노리', mon: '米', sk: 3, men: 3500, mix: 'old', q: 0.9, at: '요네자와', lock: { cond: G => G.flags.alliance, why: '열번 동맹이 맺어지기 전에는 움직이지 않습니다' } },
      { side: 2, tag: 'nagaoka', nm: '나가오카 번병', ldr: '가와이 쓰구노스케', mon: '長', sk: 5, men: 1500, mix: 'rifle', q: 1.4, at: '나가오카', note: '개틀링 기관포 두 문', lock: { cond: G => G.flags.alliance, why: '무장 중립: 오지야 담판이 깨지기 전에는 움직이지 않습니다' } },
      { side: 2, tag: 'nihonmatsu', nm: '니혼마쓰 번병', ldr: '니와 나가쿠니', mon: '二', sk: 2, men: 1000, mix: 'old', q: 0.85, at: '니혼마쓰', inPl: true, gar: true },
      { side: 2, tag: 'morioka', nm: '모리오카 번병', ldr: '나라야마 사도', mon: '盛', sk: 2, men: 2000, mix: 'old', q: 0.75, at: '모리오카', lock: { cond: G => G.flags.alliance, why: '열번 동맹이 맺어지기 전에는 움직이지 않습니다' } },
      { side: 2, tag: 'akita', nm: '아키타 번병', ldr: '사타케 요시타카', mon: '秋', sk: 2, men: 2000, mix: 'old', q: 0.7, at: '구보타', lock: { cond: G => G.flags.alliance, why: '열번 동맹이 맺어지기 전에는 움직이지 않습니다' } },
    ],
    events: [
      { id: 'nishiki', at: 3 * D, msg: '{D}: 닌나지노미야가 정토 대장군에 올라 비단 깃발을 내걸었습니다. 요도 번이 구막부군에 성문을 닫습니다.',
        run: G => { if (own(G, '교토') === 1) { G.sides[1].adj += 8; G.sides[2].adj -= 10; const p = G.PL['요도']; if (p && !SIM.defenders(G, p).length) p.side = 1; for (const a of G.armies) if (!a.dead && a.side === 2 && a.bat >= 0) a.mor = Math.max(0, a.mor - 15); } } },
      { id: 'flight', when: G => G.t >= 4 * D + 12 && own(G, '교토') === 1 && own(G, '오사카') === 2, msg: '{D}: 도쿠가와 요시노부가 오사카성을 빠져나가 군함 가이요마루로 에도에 돌아갔습니다. 버려진 오사카성이 관군에 넘어가고, 막부 병력은 배로 에도로 물러납니다.',
        run: G => {
          const osaka = G.PL['오사카'];
          for (const a of G.armies) if (!a.dead && a.side === 2 && SIM.hyp(a.x - osaka.x, a.y - osaka.y) < 70) { a.dead = true; a.units = {}; G.sides[2].lost += 0; }
          SIM.capture(G, osaka, 1, '요시노부 퇴거');
          for (const k of ['히라카타', '사카이', '효고', '요도']) if (own(G, k) === 2) G.PL[k].side = 1;
          G.flags.flight = G.t; G.sides[2].adj -= 10;
        } },
      { id: 'flightBack', when: G => G.flags.flight && G.t >= G.flags.flight + 14 * D && own(G, '에도') === 2, msg: '오사카에서 돌아온 막부 보병과 아이즈·구와나 병력이 에도에 다시 모였습니다.',
        run: G => { spawn(G, { side: 2, tag: 'bkret', nm: '귀환 막부 보병', ldr: '마쓰다이라 마사타다', mon: '葵', sk: 2, men: 5000, mix: 'mixed', q: 0.8, at: '에도' }); } },
      { id: 'tokai', at: 30 * D, side: 1, msg: '{D}: 동정 대총독부가 꾸려졌습니다. 사이고 다카모리의 동해도 선봉, 이타가키의 동산도 선봉, 북륙도 선봉이 잇달아 동쪽으로 나아갑니다.',
        run: G => {
          spawn(G, { side: 1, tag: 'tokaido', nm: '동해도 선봉 총독부', ldr: '사이고 다카모리', mon: '薩', sk: 5, men: 8000, mix: 'rifle', q: 1.2, at: '교토' });
          spawn(G, { side: 1, tag: 'tosando', nm: '동산도 선봉 총독부', ldr: '이타가키 다이스케', mon: '土', sk: 4, men: 6000, mix: 'rifle', q: 1.1, at: '오가키' });
          spawn(G, { side: 1, tag: 'hokuriku', nm: '북륙도 선봉 총독부', ldr: '야마가타 아리토모', mon: '長', sk: 4, men: 5000, mix: 'rifle', q: 1.15, at: '후쿠이' });
          const t = byTag(G, 'tosa'); if (t) { t.tag = 'tosa0'; }
        } },
      { id: 'submit', at: 40 * D, side: 1, msg: '{D}: 오와리·가가·마쓰모토 등 길목의 여러 번이 잇달아 신정부에 귀순합니다.',
        run: G => { for (const p of G.places) { const [lon] = G.M.LL(p.x, p.y); if (p.side !== 1 && lon < 138.5 && !SIM.defenders(G, p).length) p.side = 1; } } },
      { id: 'koyo', at: 57 * D, side: 2, msg: '{D}: 곤도 이사미가 고요 진부대를 이끌고 고후성을 향합니다.',
        run: G => { spawn(G, { side: 2, tag: 'koyo', nm: '고요 진부대', ldr: '곤도 이사미', mon: '誠', sk: 3, men: 300, mix: 'sword', q: 1.0, at: [139.32, 35.66] }); } },
      { id: 'edoOpen', when: G => G.t >= 60 * D && own(G, '에도') === 2 && G.armies.some(a => !a.dead && a.side === 1 && SIM.hyp(a.x - G.PL['에도'].x, a.y - G.PL['에도'].y) < 30 && SIM.menOf(a) > 3000),
        msg: '에도 무혈 개성: 가쓰 가이슈와 사이고 다카모리의 담판 끝에 에도성이 신정부에 넘어갑니다. 오토리 게이스케의 전습대는 무기를 들고 북쪽으로 달아나고, 우에노의 쇼기타이가 버팁니다.',
        run: G => {
          const e = G.PL['에도']; for (const a of SIM.defenders(G, e)) { a.dead = true; a.units = {}; }
          SIM.capture(G, e, 1, '무혈 개성'); G.sides[2].adj -= 12; G.sides[1].adj += 6;
          SIM.addArmy(G, { side: 1, tag: 'edoG', nm: '에도 진무 관군', ldr: '가이에다 노부요시', mon: '錦', sk: 3, men: 3000, mix: 'rifle', q: 1.0, at: '에도', inPl: true, gar: true });
          for (const k of ['요코하마', '다카사키', '오다와라', '하코네']) if (own(G, k) === 2) G.PL[k].side = 1;
          spawn(G, { side: 2, tag: 'shogitai', nm: '쇼기타이', ldr: '시부사와 세이이치로', mon: '彰', sk: 2, men: 2500, mix: 'old', q: 0.8, at: [139.775, 35.715] });
          const o = byTag(G, 'otori'); if (o && SIM.hyp(o.x - e.x, o.y - e.y) < 20) SIM.order(G, o, G.PL['우쓰노미야'].v, { force: true });
        } },
      { id: 'alliance', when: G => G.t >= 146 * D || (G.t >= 100 * D && own(G, '시라카와') === 1), side: 2,
        msg: '오우에쓰 열번 동맹: 센다이·요네자와를 중심으로 오우와 에치고의 서른한 번이 동맹을 맺었습니다. 오지야 담판이 깨지자 나가오카의 가와이 쓰구노스케도 동맹에 들어섭니다.',
        run: G => { G.flags.alliance = true; G.sides[2].adj += 10 + Math.max(0, 40 - G.sides[2].will); } },
      { id: 'allyGen', when: G => G.flags.alliance && G.t >= 150 * D, run: G => {
        gen(G, 2, '센다이 증원 번병', '센다이 번', 4000, 'old', 0.75, ['센다이', '후쿠시마']);
        gen(G, 2, '쇼나이 증원', '쇼나이 번', 1500, 'rifle', 1.25, ['쓰루오카']);
        gen(G, 2, '요네자와 증원', '요네자와 번', 2000, 'old', 0.9, ['요네자와']);
      } },
      { id: 'hizen', at: 120 * D, side: 1, msg: '히젠 번이 암스트롱포를 앞세운 병력을 간토로 보냅니다.',
        run: G => { gen(G, 1, '히젠 번병 (암스트롱포)', '오쿠보 다다요시', 3500, { rifle: 2700, art: 800 }, 1.2, ['에도', '오다와라', '슨푸', '교토']); } },
      { id: 'echigo', at: 140 * D, side: 1, msg: '북월 방면 증원: 사쓰마·조슈 병력이 다카다로 들어옵니다.',
        run: G => { gen(G, 1, '북월 증원군', '구로다 기요타카', 5000, 'rifle', 1.15, ['다카다', '후쿠이', '교토']); } },
      { id: 'akita', at: 207 * D, side: 1, msg: '{D}: 아키타 번이 동맹을 버리고 신정부 쪽으로 돌아섰습니다.',
        run: G => { const a = byTag(G, 'akita'); if (a) { a.side = 1; a.lock = null; } const p = G.PL['구보타']; if (p && p.side === 2) p.side = 1; G.sides[2].adj -= 5; } },
    ],
    tick: G => {
      const d = G.t / D;
      // 귀순한 번들이 내놓는 병력
      if (G.t % (10 * D) === 0 && d >= 40 && d <= 240) gen(G, 1, '귀순 제번 병력', '관군 제번', 2500, 'mixed', 0.9, ['에도', '우쓰노미야', '다카다', '교토']);
      if (G.flags.alliance && G.t % (14 * D) === 0 && d <= 250) gen(G, 2, '열번 동원 병력', '열번 동맹', 1800, 'old', 0.8, ['센다이', '요네자와', '쓰루오카', '아이즈와카마쓰', '니가타']);
      if (!G.flags.alliance && G.t % 6 === 0) {
        // 관군이 동맹 쪽 번을 먼저 치면 동맹이 앞당겨진다
        for (const t of NORTH) { const a = byTag(G, t); if (a && a.bat >= 0) { G.flags.alliance = true; SIM.say(G, '관군의 공격에 오우 제번이 들고일어납니다. 열번 동맹이 앞당겨 맺어졌습니다.', { kind: 'event', big: true }); break; } }
      }
    },
    onCapture: (G, p, old) => {
      if (p.key === '아이즈와카마쓰' && p.side === 1) G.sides[2].adj -= 40;
      if (p.key === '교토' && p.side === 2) { G.sides[1].adj -= 25; G.sides[2].adj += 15; }
      if (p.key === '교토' && p.side === 1 && old === 2) { G.sides[1].adj += 15; }
      if ((p.key === '센다이' || p.key === '요네자와') && p.side === 1) G.sides[2].adj -= 12;
    },
    // 에도를 내준 뒤에도 오우에쓰 동맹이 싸움을 잇는다: 동맹이 서고 아이즈가 위태로워야 무너진다
    collapseOK: (G, s) => s === 1 || (G.flags.alliance && G.t >= 200 * D) || own(G, '아이즈와카마쓰') === 1,
    aims: {
      1: [
        { nm: '아이즈를 떨어뜨린다', why: '교토에서 조슈를 몰아낸 아이즈는 신정부가 끝까지 용서하지 않은 상대였습니다. 아이즈가 무너지면 동맹도 묶일 까닭을 잃습니다.', need: [A.own(['아이즈와카마쓰']), { e: (G, s) => { const a = own(G, '센다이') === s, b = own(G, '요네자와') === s, c = G.sides[2].will < 30; return { t: '센다이나 요네자와를 빼앗거나, 동맹의 전의를 30 아래로 꺾는다', ok: a || b || c }; } }], win: '아이즈 쓰루가성이 떨어지고 동맹이 무너졌습니다. 마쓰다이라 가타모리가 성문을 엽니다. 신정부의 승리입니다.' },
        { nm: '동맹을 하나씩 떼어 낸다', why: '실제로도 요네자와와 센다이가 먼저 항복하고, 홀로 남은 아이즈가 그 뒤를 따랐습니다.', need: [A.own(['에도']), A.own(['센다이', '요네자와', '나가오카', '쓰루오카'], 3), A.siege('아이즈와카마쓰')], hold: 5, win: '센다이와 요네자와와 에치고가 차례로 돌아섰습니다. 구원을 바랄 곳이 없는 아이즈가 흰 깃발을 올립니다.' },
        { nm: '해를 넘기지 않는다', out: true, win: '기한이 다 되었습니다. 오우의 동맹은 무너졌고, 신정부가 형세를 쥐었습니다.' },
      ],
      2: [
        { nm: '교토를 쥐고 천황을 받든다', why: '비단 깃발은 천황을 모신 쪽에 오릅니다. 도바와 후시미의 싸움은 그 깃발을 누가 드느냐의 싸움이었습니다.', need: [A.own(['교토'])], hold: 7, win: '구막부군이 교토를 쥐고 조정을 손에 넣었습니다. 사쓰마·조슈는 역적이 되었습니다.' },
        { nm: '동쪽에 따로 선다', why: '열번 동맹은 린노지노미야를 받들고 동쪽에 다른 조정을 세우려 했습니다. 에도와 오우가 이어져 있으면 나라는 둘로 갈라집니다.', from: 150, need: [A.own(['에도', '우쓰노미야', '시라카와', '아이즈와카마쓰', '센다이'])], hold: 14, win: '에도에서 센다이까지 동쪽이 하나로 이어졌습니다. 외국의 공사들이 두 정부를 나란히 대하고, 신정부는 화의를 청합니다.' },
        { nm: '오우의 겨울까지 버틴다', why: '눈이 내리면 남쪽에서 온 군세는 고개를 넘지 못합니다.', end: true, need: [A.own(['아이즈와카마쓰', '센다이'])], win: '해가 저물도록 아이즈는 굳건합니다. 오우의 겨울이 관군을 막았습니다.' },
      ],
    },
    ai: {
      1: G => {
        const d = G.t / D, goals = [{ key: '교토', w: 14, hold: true }];
        if (d < 12) goals.push({ key: '요도', w: 5 }, { key: '히라카타', w: 3 }, { key: '오사카', w: 8 });
        // 동정 대총독부 (30일째) 전에는 기나이·도카이 서쪽을 다진다 (홀로 에도까지 내닫지 않는다)
        else if (d < 29 && own(G, '에도') !== 1) goals.push({ key: '오사카', w: 6 }, { key: '구와나', w: 4 }, { key: '나고야', w: 4 }, { key: '오쓰', w: 2 });
        else if (own(G, '에도') !== 1) goals.push({ key: '에도', w: 16 }, { key: '슨푸', w: 4 }, { key: '오다와라', w: 3 }, { key: '고후', w: 4 }, { key: '구와나', w: 2 }, { key: '나고야', w: 3 }, { key: '우쓰노미야', w: 3 }, { key: '다카사키', w: 2 });
        else goals.push({ key: '에도', w: 8, hold: true }, { key: '우쓰노미야', w: 6 }, { key: '닛코', w: 2 }, { key: '시라카와', w: 10 }, { key: '다나구라', w: 2 }, { key: '다이라', w: 3 }, { key: '미하루', w: 2 }, { key: '니혼마쓰', w: 6 }, { key: '나가오카', w: 10 }, { key: '오지야', w: 3 }, { key: '니가타', w: 6 }, { key: '시바타', w: 2 },
          { key: '보나리 고개', w: d > 180 ? 6 : 1 }, { key: '아이즈와카마쓰', w: d > 180 ? 20 : 3 }, { key: '요네자와', w: d > 200 ? 6 : 1 }, { key: '센다이', w: d > 200 ? 7 : 1 }, { key: '쓰루오카', w: d > 210 ? 5 : 1 }, { key: '후쿠시마', w: 2 }, { key: '구와나', w: 1 });
        return { goals, agg: 1, reach: 45, massK: 1.25, siegeDays: 10, fm: true };
      },
      2: G => {
        const d = G.t / D, post = {}, goals = [];
        if (d < 3) { post.takigawa = { go: '교토' }; post.aizuK = { go: '교토' }; } else if (d < 12 && own(G, '교토') === 1) { post.takigawa = { go: '오사카', enter: true }; post.aizuK = { go: '오사카', enter: true }; }
        goals.push({ key: '에도', w: 14, hold: true }, { key: '아이즈와카마쓰', w: 16, hold: true }, { key: '시라카와', w: 8, hold: true }, { key: '나가오카', w: 8, hold: true }, { key: '니가타', w: 5, hold: true },
          { key: '니혼마쓰', w: 5, hold: true }, { key: '센다이', w: 6, hold: true }, { key: '요네자와', w: 4, hold: true }, { key: '쓰루오카', w: 4, hold: true }, { key: '우쓰노미야', w: 5, hold: true }, { key: '고후', w: 3, hold: true }, { key: '보나리 고개', w: 6, hold: true });
        if (G.flags.alliance) goals.push({ key: '시라카와', w: 6 }, { key: '나가오카', w: 5 }, { key: '구보타', w: 4 });
        post.shogitai = { go: '에도', stay: true };
        post.koyo = { go: '고후' };
        return { goals, post, agg: 0.7, reach: 35, massK: 1.4, siegeDays: 14, fear: 1.5 };
      },
    },
  });
})();
