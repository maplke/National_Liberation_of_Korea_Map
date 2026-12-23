/* ===== scen_gj19.js ===== */
'use strict';
/* ============================================================
   1018~1019 귀주대첩 (高麗 顯宗 九~十年): 흥화진에서 개경 문앞까지, 다시 귀주로
   ============================================================ */
(() => {
  const D = 24, { near, byTag, own, held, beat, powNear } = SIM.H;
  const KT = ['sobaeap', 'yayul', 'soguri', 'aguadal', 'gojeong'];
  SCEN.push({
    id: 'gj19', map: 'korea', era: 'rt', name: '1019 귀주대첩', op: '흥화진에서 개경 문앞까지, 다시 귀주로',
    year: 1019, start: [1019, 1, 24, 6], days: 75, minDay: 12, cmb: 1, sgK: 0.8, contact: 3, join: 7,
    sides: { 1: { nm: '고려군', kj: '高麗軍', c: '#2f5d4a', ink: '#eef5ee' }, 2: { nm: '거란군', kj: '契丹軍', c: '#6b3a6e', ink: '#f6eef6' } },
    dateNote: '그레고리력 환산. 현종 9년 음력 12월 10일',
    lunar: [[1018, 12, 16, 11], [1019, 1, 15, 12], [1019, 2, 14, 1], [1019, 3, 16, 2], [1019, 4, 14, 3]],
    nengo: [[1019, 1, 1, '현종 9년'], [1019, 2, 14, '현종 10년']],
    desc: '현종 9년 (1018) 음력 12월, 소배압이 이끄는 거란의 정예가 언 압록강을 건넜습니다. 세 번째 큰 침입입니다. 거란군은 성을 하나씩 치지 않고 곧장 개경을 노립니다. 일흔한 살의 상원수 강감찬이 군사를 영주에 모으고, 흥화진 동쪽 냇물을 쇠가죽으로 막아 두었습니다. 병력은 기록 (거란 10만, 고려 20만 8천)을 싸울 만한 수로 줄였습니다.',
    goal: {
      1: '거란 기병은 들에서 무섭지만 뒤를 이을 군량이 없습니다. 개경을 지키며 들을 비우고 (청야), 굶주려 돌아가는 적의 길목을 막으십시오. 물러나는 거란군을 귀주 들에서 깨뜨리면 이깁니다. 소배압을 놓치면 절반의 승리입니다.',
      2: '성에 매달리면 굶습니다. 흥화진과 통주를 비켜 지나 개경으로 달리십시오. 개경을 빼앗으면 이깁니다. 안 되면 군사를 온전히 이끌고 압록강까지 돌아와야 다음을 기약할 수 있습니다.' },
    intro: '현종 9년 12월 10일, 거란군이 흥화진 앞 냇물을 건넙니다. 상류에서 강감찬의 군사가 가죽 둑을 끊을 때를 기다립니다.',
    supK: { 2: 0.55 },
    places: [
      ['의주', 'castle', 2, 3, 5, 150, { nm: '보주', kj: '保州', cap: 4000, room: 60000 }], ['백마산성', 'castle', 1, 3, 3, 120, { nm: '흥화진', kj: '興化鎭', cap: 4000, steep: 0.8 }], ['용천', 'castle', 1, 2, 1, 60, { nm: '용주', kj: '龍州', cap: 1500 }], ['철산', 'castle', 1, 2, 1, 60, { nm: '철주', kj: '鐵州', cap: 1500 }], ['선천', 'castle', 1, 3, 2, 90, { nm: '통주', kj: '通州', cap: 3000 }], ['곽산', 'castle', 1, 2, 1, 60, { nm: '곽주', kj: '郭州', cap: 1500 }], ['구성', 'castle', 1, 3, 4, 120, { nm: '귀주', kj: '龜州', cap: 4000, big: true }],
      ['정주', 'town', 1, 0, 1], ['태천', 'castle', 1, 2, 1, 60, { nm: '태주', kj: '泰州', cap: 1500 }], ['영변', 'castle', 1, 3, 2, 90, { nm: '연주', kj: '延州', cap: 2500 }], ['안주', 'castle', 1, 3, 4, 180, { nm: '영주', kj: '寧州', cap: 32000, room: 80000 }], ['개천', 'town', 1, 0, 1], ['숙천', 'town', 1, 0, 1], ['순안', 'town', 1, 0, 1], ['덕천', 'town', 1, 0, 1],
      ['평양', 'castle', 1, 4, 7, 150, { nm: '서경', kj: '西京', cap: 10000, steep: 0.4, big: true }], ['성천', 'town', 1, 0, 1], ['황주', 'town', 1, 0, 1], ['봉산', 'town', 1, 0, 1], ['서흥', 'town', 1, 0, 1, 0, { nm: '동주', kj: '洞州' }], ['수안', 'town', 1, 0, 1], ['곡산', 'town', 1, 0, 1], ['신계', 'town', 1, 0, 2, 0, { nm: '신은현', kj: '新恩縣' }], ['평산', 'town', 1, 0, 1, 0, { nm: '평주', kj: '平州' }], ['금천', 'town', 1, 0, 1, 0, { nm: '금교역', kj: '金郊驛' }], ['해주', 'castle', 1, 2, 2, 90],
      ['개성', 'castle', 1, 4, 14, 120, { nm: '개경', kj: '開京', cap: 14000, room: 60000, big: true }], ['한양', 'town', 1, 0, 2, 0, { nm: '양주', kj: '楊州' }], ['철원', 'town', 1, 0, 1, 0, { nm: '동주 철원', kj: '東州' }],
    ],
    subs: { ganggc: [['강민첨', 5, '民'], ['박종검', 3, '朴']], sobaeap: [['소혜덕', 3, '惠']], jowon: [['유참', 3, '柳']] },
    armies: [
      { side: 1, tag: 'ganggc', nm: '상원수 본군', ldr: '강감찬', mon: '姜', sk: 5, men: 24000, mix: 'kr', q: 1.05, mor: 86, at: '안주', inPl: true, hq: true, note: '부원수 강민첨' },
      { side: 1, tag: 'gangmc', nm: '흥화진 매복군', ldr: '강민첨의 별장', mon: '伏', sk: 4, men: 6000, mix: 'krC', q: 1.1, mor: 90, at: '백마산성' },
      { side: 1, tag: 'heunghwaR', nm: '흥화진 수비군', ldr: '흥화진 방어사', mon: '興', sk: 4, men: 3000, mix: 'krB', q: 1.15, at: '백마산성', inPl: true, gar: true },
      { side: 1, tag: 'tongR', nm: '통주 수비군', ldr: '통주 방어사', mon: '通', sk: 3, men: 2000, mix: 'krB', q: 1, at: '선천', inPl: true, gar: true },
      { side: 1, tag: 'guijuR', nm: '귀주 수비군', ldr: '귀주 방어사', mon: '龜', sk: 3, men: 2500, mix: 'krB', q: 1, at: '구성', inPl: true, gar: true },
      { side: 1, tag: 'yeonR', nm: '연주 수비군', ldr: '연주 방어사', mon: '延', sk: 2, men: 1500, mix: 'krB', q: 0.95, at: '영변', inPl: true, gar: true },
      { side: 1, tag: 'jowon', nm: '서경 수비군', ldr: '조원', mon: '趙', sk: 4, men: 9000, mix: 'krB', q: 1, at: '평양', inPl: true },
      { side: 1, tag: 'kaeR', nm: '개경 수비군', ldr: '현종', mon: '王', sk: 3, men: 6000, mix: 'krB', q: 0.85, mor: 78, at: '개성', inPl: true, gar: true },
      { side: 1, tag: 'gimjh', nm: '병마판관 기병', ldr: '김종현', mon: '宗', sk: 5, men: 7000, mix: 'krC', q: 1.2, mor: 88, at: '안주', inPl: true },
      { side: 1, tag: 'dongbuk', nm: '동북면 원군', ldr: '동북면 병마사', mon: '東', sk: 3, men: 3300, mix: 'krC', q: 1, at: '곡산', lock: { until: 24 * D, why: '동북면에서 오는 길입니다' } },
      { side: 2, tag: 'sobaeap', nm: '도통 본군', ldr: '소배압', mon: '蕭', sk: 5, men: 20000, mix: 'kt', q: 1.25, mor: 92, food: 22, at: '의주', hq: true },
      { side: 2, tag: 'yayul', nm: '천운군', ldr: '야율팔가', mon: '耶', sk: 4, men: 12000, mix: 'kt', q: 1.2, food: 22, at: '의주' },
      { side: 2, tag: 'soguri', nm: '우피실군', ldr: '소허열', mon: '虛', sk: 4, men: 10000, mix: 'kt', q: 1.3, food: 22, at: '의주' },
      { side: 2, tag: 'aguadal', nm: '발해군', ldr: '고청명', mon: '高', sk: 3, men: 8000, mix: 'ktF', q: 1, food: 20, at: '의주' },
      { side: 2, tag: 'gojeong', nm: '요련장군', ldr: '아과달', mon: '遙', sk: 3, men: 7000, mix: 'kt', q: 1.1, food: 20, at: '의주' },
      { side: 2, tag: 'bojuR', nm: '보주 수비대', ldr: '보주 방어사', mon: '保', sk: 2, men: 2500, mix: 'ktF', q: 0.95, at: '의주', inPl: true, gar: true },
    ],
    events: [
      { id: 'dam', when: G => G.t >= 1 * D && KT.some(t => near(G, byTag(G, t), '백마산성', 14)), side: 1, msg: '{D}: 흥화진 동쪽 냇물의 가죽 둑이 끊겼습니다. 건너던 거란군이 물살에 휩쓸리고, 숨어 있던 기병 1만 2천이 쏟아져 나옵니다.', run: G => { for (const t of KT) { const a = byTag(G, t); if (a && near(G, a, '백마산성', 14)) { for (const k in a.units) a.units[k] = Math.round(a.units[k] * 0.93); a.mor = Math.max(45, a.mor - 12); a.food *= 0.8; } } } },
      { id: 'jaju', at: 14 * D, side: 1, msg: '{D}: 강민첨이 자주 내구산에서 거란군의 뒤를 쳤습니다.', run: G => { G.sides[2].adj -= 3; } },
      { id: 'cheongya', at: 20 * D, side: 1, msg: '{D}: 임금이 성 밖의 백성을 모두 성안으로 들이고 들을 비웠습니다. 거란군이 거둘 곡식이 없습니다.', run: G => { G.flags.cy = 1; for (const a of G.armies) if (!a.dead && a.side === 2 && a.tag !== 'bojuR') a.food *= 0.65; } },
      { id: 'hope', when: G => G.t > 22 * D && KT.some(t => near(G, byTag(G, t), '신계', 15) || near(G, byTag(G, t), '개성', 40)), side: 2, msg: '{D}: 소배압이 신은현에 이르러 사람을 보내 돌아가겠다고 알리고, 몰래 척후 기병 3백을 금교역으로 보냈습니다.', run: G => { G.flags.near = G.t; } },
      { id: 'wind', when: G => G.t > 25 * D && G.battles.some(B => hypB(G, B, '구성') < 12), side: 1, msg: '{D}: 귀주 들에 비바람이 남쪽에서 몰아쳐 깃발이 북으로 나부낍니다. 김종현의 기병이 뒤에서 나타나고, 고려군이 기세를 타고 떨쳐 일어납니다.', run: G => { for (const a of G.armies) if (!a.dead && SIM.hyp(a.x - G.PL['구성'].x, a.y - G.PL['구성'].y) < 20) a.mor = a.side === 1 ? Math.min(100, a.mor + 15) : Math.max(25, a.mor - 15); } },
    ],
    onBattleEnd: (G, B) => { if (B.assault >= 0) return; const F = G.flags, k = beat(G, B, 2, 'sobaeap'); if (k >= 0.4 || (k >= 0.28 && B.s[2].men0 >= 18000)) F.so = 1; if (beat(G, B, 1, 'ganggc') >= 0.5) { F.gang = 1; G.sides[1].adj -= 15; } },
    onDestroy: (G, a) => { if (a.tag === 'sobaeap') G.flags.so = 1; if (KT.includes(a.tag)) G.sides[2].adj -= 10; },
    win: G => {
      const F = G.flags;
      if (own(G, '개성') === 2) return { side: 2, why: '개경이 떨어졌습니다. 고려는 거란의 신하가 되기를 청합니다.', kind: 'decisive' };
      if (F.so) return { side: 1, why: '소배압의 본군이 무너졌습니다. 거란의 시신이 들을 덮고 살아 돌아간 이가 수천에 지나지 않았습니다.', kind: 'decisive' };
      const a = byTag(G, 'sobaeap'); if (G.t > 35 * D && a && near(G, a, '의주', 4)) return { side: 1, why: '거란군이 압록강 너머로 물러갔습니다. 나라는 지켰으나 적의 군사를 살려 보냈습니다.', kind: 'time' };
      return null;
    },
    timeWin: G => ({ side: 1, why: '봄이 오도록 개경이 버텼습니다. 거란은 다시 큰 군사를 내지 못합니다.', kind: 'time' }),
    ai: {
      1: G => {
        const d = G.t / D, F = G.flags, post = {}, s = byTag(G, 'sobaeap'), goals = [{ key: '개성', w: 14, hold: true }, { key: '평양', w: 8, hold: true }, { key: '안주', w: 5, hold: true }, { key: '구성', w: 4, hold: true }];
        const home = F.turn || (F.near && G.t > F.near + 6 * D) || d > 34, H = ['ganggc', 'gimjh', 'gangmc'];
        if (d < 3) post.gangmc = { go: '백마산성', stay: true }; else if (!home) post.gangmc = { attack: 'gojeong' };
        if (!home) { post.ganggc = { go: '안주', stay: true, enter: true, firm: true }; post.gimjh = d < 12 ? { go: '안주', stay: true, enter: true, firm: true } : { go: '개성', enter: true, stay: true }; post.dongbuk = { go: '개성', enter: true, stay: true }; }
        else {
          const c = s && KT.some(t => { const b = byTag(G, t); return b && near(G, b, '구성', 30); });
          for (const t of H) post[t] = c ? { attack: 'sobaeap' } : { go: '구성', stay: true, firm: true };
        }
        return { goals, post, agg: 0.95, reach: 34, massK: 1.25, siegeDays: 14, strike: 4 };
      },
      2: G => {
        const d = G.t / D, F = G.flags, post = {}, goals = [{ key: '개성', w: 12 }, { key: '의주', w: 8, hold: true }];
        const L = KT.map(t => byTag(G, t)).filter(Boolean), me = L.reduce((t, a) => t + SIM.menOf(a), 0), df = SIM.defenders(G, G.PL['개성']).reduce((t, a) => t + SIM.menOf(a), 0) + powNear(G, 1, '개성', 25);
        const s = byTag(G, 'sobaeap'); if (s && near(G, s, '개성', 9) && !F.at) F.at = G.t;
        if (!F.turn && ((F.at && G.t > F.at + 7 * D && own(G, '개성') === 1) || (F.near && me < df * 1.7) || d > 36 || (s && s.food < 2 && d > 20))) { F.turn = G.t; SIM.say(G, '거란군이 말머리를 돌렸습니다. 귀주를 지나는 안쪽 길로 압록강을 향합니다.', { kind: 'event', big: true, side: 2 }); }
        // 돌아가는 길: 성천 → 덕천 → 영변 → 귀주 → 보주 (서경과 영주의 고려군을 멀리 돈다)
        const W = F.wp || (F.wp = {}), R = ['성천', '덕천', '영변', '구성', '의주'];
        if (F.turn) for (const t of KT) { const a = byTag(G, t); if (!a) continue; let i = W[t]; if (i == null) { i = 0; while (i < 4 && a.y < G.PL[R[i]].y + 5) i++; } while (i < 4 && near(G, a, R[i], 14)) i++; W[t] = i; }
        for (const t of KT) post[t] = F.turn ? { go: R[W[t] || 0], stay: false, assaultK: 60, firm: true } : d < 9 && !F.p1 ? { go: '영변', assaultK: 60, firm: true } : { go: near(G, byTag(G, t), '개성', 45) || F.near ? '개성' : '신계', assaultK: F.near ? 3 : 60, firm: !F.near };
        if (!F.p1 && KT.some(t => near(G, byTag(G, t), '영변', 12))) F.p1 = 1;
        return { goals, post, agg: 1.05, reach: 60, massK: 1.2, siegeDays: 6, strike: 2 };
      },
    },
  });
  function hypB(G, B, k) { const p = G.PL[k]; return SIM.hyp(B.x - p.x, B.y - p.y); }
})();
