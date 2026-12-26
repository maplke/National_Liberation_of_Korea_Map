/* ===== scen_nagakute.js ===== */
'use strict';
/* ============================================================
   1584 고마키·나가쿠테 (天正十二年)
   고마키산과 가쿠덴의 진지 대치, 미카와로 숨어드는 별동대와 그 뒤를 밟는 이에야스
   ============================================================ */
(() => {
  const D = 24, { near, byTag, own, held, beat } = SIM.H, A = SIM.AIM;
  const CORPS = ['ikeda', 'mori', 'horiC', 'hidetsugu'];
  // 노부카쓰의 마음: 빼앗긴 성이 많을수록 화친에 기울고, 이에야스가 들에서 이기면 버틴다
  const PEACE = A.num('노부카쓰의 성을 빼앗는다 (고마키산은 둘로 치고, 회전에서 더 졌으면 그만큼 뺀다)', 5, G => { const w = (G.flags.w1 || 0) - (G.flags.w2 || 0); return Math.max(0, held(G, 2, ['가가노이', '다케가하나', '마쓰가시마', '미네', '나가시마', '가니에']) + (own(G, '고마키산') === 2 ? 2 : 0) - (w > 1 ? 2 : w > 0 ? 1 : 0)); });
  SCEN.push({
    id: 'nk84', map: 'japan', xr: true, era: 'sen', name: '1584 고마키·나가쿠테', op: '이누야마와 고마키산에서 미카와 오카자키까지',
    year: 1584, start: [1584, 4, 23, 6], days: 65, minDay: 6, cmb: 1, sgK: 0.8, contact: 2.2, join: 4,
    sides: { 1: { nm: '도쿠가와·노부카쓰군', kj: '德川·織田方', c: '#2f5a4a', ink: '#eef6f0' }, 2: { nm: '하시바군', kj: '羽柴方', c: '#9a7b2c', ink: '#fdf6e2' } },
    dateNote: '그레고리력 환산. 덴쇼 12년 음력 3월 13일',
    lunar: [[1584, 4, 11, 3], [1584, 5, 10, 4], [1584, 6, 9, 5], [1584, 7, 8, 6]], nengo: [[1584, 1, 1, '덴쇼 12년']],
    desc: '덴쇼 12년 (1584) 봄, 오다 노부카쓰가 히데요시와 손을 끊고 도쿠가와 이에야스와 손을 잡았습니다. 이에야스가 기요스에 이른 날, 노부카쓰를 따를 줄 알았던 이케다 쓰네오키가 이누야마성을 빼앗고 히데요시 편에 섰습니다. 넓은 벌에 홀로 솟은 고마키산을 누가 먼저 쥐느냐가 첫 고비입니다. 히데요시의 본대는 오사카에서 3만을 넘는 군세를 모으고 있습니다.',
    goal: {
      1: '이 싸움의 이름은 노부카쓰를 돕는다는 것입니다. 이에야스가 지지 않아도 노부카쓰가 화친하면 끝납니다. 고마키산을 먼저 차지해 진지를 쌓고, 이세와 미노 쪽 노부카쓰의 성도 돌보십시오. 적이 미카와로 별동대를 보내면 척후로 찾아 뒤에서 치십시오.',
      2: '병력은 두 배이지만 고마키산의 진지를 정면으로 오르면 크게 다칩니다. 이에야스를 산에 묶어 둔 채 샛길로 빈 미카와를 치거나, 이세와 미노 쪽 노부카쓰의 성을 하나씩 빼앗아 화친하게 하십시오. 노부카쓰가 손을 떼면 이에야스는 싸울 까닭을 잃습니다.' },
    intro: '덴쇼 12년 3월 13일, 이에야스가 기요스에 이르렀습니다. 같은 날 이케다 쓰네오키가 이누야마성을 빼앗았습니다.',
    places: [
      ['기요스', 'castle', 1, 3, 8, 120, { steep: 0.4, cap: 6000, room: 30000 }], ['고마키산', 'castle', 1, 1, 6, 60, { at: [136.9135, 35.291], kj: '小牧山', cap: 5000, room: 26000, steep: 0.8, note: '노부나가의 옛 성터' }], ['오바타', 'castle', 1, 1, 2, 40, { at: [136.982, 35.2035], kj: '小幡', cap: 800, room: 14000 }],
      ['이와사키', 'castle', 1, 1, 2, 25, { at: [137.0480, 35.1505], kj: '岩崎', cap: 400, steep: 0.3 }], ['오카자키', 'castle', 1, 3, 9, 120, { cap: 3000, steep: 1.1 }], ['하마마쓰', 'castle', 1, 3, 3, 120], ['요시다', 'castle', 1, 3, 1, 90],
      ['나가시마', 'castle', 1, 3, 4, 90, { at: [136.700, 35.095], kj: '長島', cap: 4000, steep: 1.4 }], ['가니에', 'castle', 1, 2, 2, 40, { at: [136.790, 35.133], kj: '蟹江', cap: 800, steep: 0.4 }], ['이치노미야', 'town', 1, 0, 1], ['쓰시마', 'town', 1, 0, 1, 0, { at: [136.727, 35.165], kj: '津島' }],
      ['가가노이', 'castle', 1, 2, 2, 25, { at: [136.735, 35.330], kj: '加賀野井', cap: 1500 }], ['다케가하나', 'castle', 1, 2, 2, 40, { at: [136.705, 35.309], kj: '竹ヶ鼻', cap: 1000, steep: 0.5 }], ['마쓰가시마', 'castle', 1, 3, 3, 35, { at: [136.550, 34.600], kj: '松ヶ島', cap: 1500 }], ['미네', 'castle', 1, 2, 1, 25, { at: [136.473, 34.882], kj: '峯', cap: 1000 }],
      ['이누야마', 'castle', 2, 3, 4, 90, { cap: 4000, room: 40000, steep: 0.7 }], ['가쿠덴', 'castle', 2, 1, 3, 60, { at: [136.930, 35.334], kj: '樂田', cap: 4000, room: 40000 }], ['가네야마', 'castle', 2, 3, 2, 60, { at: [137.020, 35.443], kj: '金山', steep: 0.6 }],
      ['기후', 'castle', 2, 4, 4, 120, { room: 40000 }], ['오가키', 'castle', 2, 3, 3, 120, { room: 40000 }], ['나가하마', 'castle', 2, 3, 2, 120, { at: [136.264, 35.378], kj: '長濱' }], ['가메야마', 'castle', 2, 2, 1, 60], ['교토', 'town', 2, 0, 4, 0, { nm: '교' }], ['오사카', 'castle', 2, 5, 8, 240, { big: true, room: 60000 }],
      ['하구로', 'town', 0, 0, 1, 0, { at: [136.946, 35.352], kj: '羽黒' }], ['나가쿠테', 'town', 0, 0, 2, 0, { at: [137.0480, 35.1745], kj: '長久手', site: 'hills' }], ['하쿠산바야시', 'pass', 0, 0, 1, 0, { at: [137.017, 35.204], kj: '白山林', site: 'hills' }],
    ],
    subs: {
      ieyasu: [['혼다 다다카쓰', 5, '本'], ['이시카와 가즈마사', 4, '石']], ikeda: [['이케다 모토스케', 3, '池'], ['이케다 데루마사', 3, '輝']],
      hideyoshi: [['하시바 히데나가', 4, '秀'], ['호소카와 다다오키', 4, '細'], ['구로다 간베에', 4, '黒'], ['하치스카 이에마사', 3, '蜂']], horiC: [['하세가와 히데카즈', 3, '長']], hidetsugu: [['다나카 요시마사', 3, '田']], ise: [['다키가와 가즈마스', 4, '滝'], ['쓰쓰이 준케이', 3, '筒']],
    },
    armies: [
      { side: 1, tag: 'ieyasu', nm: '도쿠가와 본대', ldr: '도쿠가와 이에야스', mon: '葵', sk: 5, men: 8000, mix: 'senB', q: 1.25, at: '기요스', hq: true, mor: 90 },
      { side: 1, tag: 'sakakibara', nm: '사카키바라 군', ldr: '사카키바라 야스마사', mon: '榊', sk: 4, men: 4000, mix: 'senB', q: 1.2, at: '기요스', sub: [['오스가 야스타카', 3, '須']] },
      { side: 1, tag: 'ii', nm: '이이의 붉은 부대', ldr: '이이 나오마사', mon: '井', sk: 4, men: 3000, mix: 'senB', q: 1.28, at: '기요스' },
      { side: 1, tag: 'sakai', nm: '사카이 군', ldr: '사카이 다다쓰구', mon: '酒', sk: 4, men: 4000, mix: 'senG', q: 1.18, at: '기요스' },
      { side: 1, tag: 'nobukatsu', nm: '노부카쓰 군', ldr: '오다 노부카쓰', mon: '織', sk: 2, men: 5000, q: 0.98, at: '기요스', inPl: true },
      { side: 1, tag: 'kiyoR', nm: '기요스 수비대', ldr: '기요스 성병', mon: '織', sk: 3, men: 1800, q: 1, at: '기요스', inPl: true, gar: true },
      { side: 1, tag: 'okaR', nm: '오카자키 수비대', ldr: '이시카와 이에나리', mon: '石', sk: 3, men: 1800, q: 1.05, at: '오카자키', inPl: true, gar: true },
      { side: 1, tag: 'niwaU', nm: '이와사키 수비대', ldr: '니와 우지시게', mon: '丹', sk: 3, men: 300, q: 1.1, at: '이와사키', inPl: true, gar: true },
      { side: 1, tag: 'obaR', nm: '오바타 수비대', ldr: '오바타 성병', mon: '本', sk: 3, men: 500, q: 1.05, at: '오바타', inPl: true, gar: true },
      { side: 1, tag: 'nagaR', nm: '나가시마 수비대', ldr: '나가시마 성병', mon: '織', sk: 3, men: 2500, q: 1, at: '나가시마', inPl: true, gar: true }, { side: 1, tag: 'kaniR', nm: '가니에 수비대', ldr: '사쿠마 마사카쓰', mon: '佐', sk: 2, men: 500, q: 0.95, at: '가니에', inPl: true, gar: true },
      { side: 1, tag: 'kagaR', nm: '가가노이 수비대', ldr: '가가노이 성병', mon: '加', sk: 2, men: 1200, q: 0.95, at: '가가노이', inPl: true, gar: true }, { side: 1, tag: 'takeR', nm: '다케가하나 수비대', ldr: '후와 히로쓰나', mon: '不', sk: 3, men: 700, q: 1, at: '다케가하나', inPl: true, gar: true },
      { side: 1, tag: 'matsuR', nm: '마쓰가시마 수비대', ldr: '다키가와 가쓰토시', mon: '滝', sk: 3, men: 1200, q: 1, at: '마쓰가시마', inPl: true, gar: true }, { side: 1, tag: 'mineR', nm: '미네 수비대', ldr: '미네 성병', mon: '佐', sk: 2, men: 600, q: 0.95, at: '미네', inPl: true, gar: true },
      { side: 2, tag: 'ikeda', nm: '이케다 군', ldr: '이케다 쓰네오키', mon: '池', sk: 4, men: 6000, q: 1.05, at: '이누야마', inPl: true },
      { side: 2, tag: 'mori', nm: '모리 군', ldr: '모리 나가요시', mon: '森', sk: 4, men: 3000, q: 1.12, at: '가네야마', note: '오니 무사시' },
      { side: 2, tag: 'horiC', nm: '호리 군', ldr: '호리 히데마사', mon: '堀', sk: 4, men: 3000, mix: 'senG', q: 1.12, at: '나가하마', lock: { until: 6 * D, why: '히데요시의 명을 기다립니다 (4월 29일 출진)' } },
      { side: 2, tag: 'hidetsugu', nm: '히데쓰구 군', ldr: '하시바 히데쓰구', mon: '次', sk: 2, men: 8000, q: 0.95, at: '오사카', lock: { until: 8 * D, why: '본대와 함께 떠납니다 (5월 1일, 음력 3월 21일)' } },
      { side: 2, tag: 'hideyoshi', nm: '하시바 본대', ldr: '하시바 히데요시', mon: '羽', sk: 5, men: 27000, mix: 'senB', q: 1.08, at: '오사카', hq: true, lock: { until: 8 * D, why: '기슈 사이카 무리의 움직임을 살피며 오사카에서 군을 모읍니다 (5월 1일, 음력 3월 21일 출진)' } },
      { side: 2, tag: 'ise', nm: '이세 방면군', ldr: '가모 우지사토', mon: '蒲', sk: 4, men: 9000, q: 1.05, at: '가메야마' },
    ],
    events: [
      { id: 'hidari', at: 10 * D, side: 1, msg: '{D}: 사카키바라 야스마사가 고마키에 방을 붙여 히데요시를 "주인의 집안을 치는 자"라 꾸짖었습니다. 히데요시가 크게 노합니다.' },
      { id: 'naka', when: G => { const n = CORPS.map(t => byTag(G, t)).filter(a => a && a.inPl < 0 && (near(G, a, '하쿠산바야시', 7) || near(G, a, '나가쿠테', 8))); return n.length >= 1 && G.t > 12 * D; }, side: 1, msg: '{D} : 시노기의 농부가 고마키산에 알려 왔습니다. "하시바의 큰 군세가 밤길로 미카와를 향하고 있습니다."', run: G => { G.flags.naka = G.t; } },
    ],
    onBattleEnd: (G, B) => {
      if (B.assault >= 0) return; const F = G.flags;
      if (beat(G, B, 1, 'ieyasu') >= 0.4) F.ie = true; if (beat(G, B, 2, 'hideyoshi') >= 0.3) F.hide = true;
      if (B.winner && B.s[1].men0 + B.s[2].men0 > 9000) F['w' + B.winner] = (F['w' + B.winner] || 0) + 1;
    },
    onDestroy: (G, a) => { const F = G.flags; if (a.tag === 'ieyasu') F.ie = true; if (a.tag === 'hideyoshi') F.hide = true; if (CORPS.includes(a.tag)) G.sides[2].adj -= 7; },
    aims: {
      1: [
        { nm: '히데요시를 꺾는다', why: '히데요시는 관직도 이름도 아직 다 갖추지 못했습니다. 본대가 무너지면 시코쿠·기이·엣추의 반대편이 한꺼번에 일어섭니다.', need: [A.flag('hide', '히데요시의 본대를 크게 깨뜨리거나 히데요시를 벤다')], win: '히데요시의 본대가 무너졌습니다. 이에야스와 노부카쓰가 서쪽으로 나아갑니다.' },
        { nm: '기소강 너머로 밀어낸다', why: '이누야마는 싸움이 시작되자마자 이케다에게 빼앗긴 오와리의 문입니다. 이누야마와 가쿠덴을 되찾으면 히데요시는 오와리에 발붙일 곳이 없습니다.', need: [A.own(['이누야마', '가쿠덴']), A.own(['고마키산'])], hold: 3, win: '히데요시의 군세가 기소강 너머로 물러났습니다. 오와리는 노부카쓰의 땅으로 남았습니다.' },
        { nm: '노부카쓰가 버티게 한다', out: true, win: '히데요시는 끝내 고마키를 넘지 못했고, 노부카쓰도 홀로 화친하지 않았습니다. 이에야스는 천하의 큰 군세와 맞서 지지 않은 사람으로 이름을 남깁니다.' },
      ],
      2: [
        { nm: '이에야스를 꺾는다', why: '이에야스가 무너지면 노부카쓰를 도울 사람은 없습니다.', need: [A.flag('ie', '이에야스의 본대를 크게 깨뜨리거나 이에야스를 벤다')], win: '이에야스의 본대가 무너졌습니다. 도카이의 다섯 나라가 히데요시 앞에 열렸습니다.' },
        { nm: '빈 미카와를 친다', why: '이에야스가 고마키산에 군을 모으면 본거지 미카와가 빕니다. 이케다 쓰네오키가 밤길로 오카자키를 치자고 한 까닭입니다.', need: [A.own(['오카자키'])], win: '오카자키성이 떨어졌습니다. 이에야스는 돌아갈 길을 잃었습니다.' },
        { nm: '노부카쓰를 떼어 낸다', why: '이에야스는 노부카쓰를 돕는다는 이름으로 싸웁니다. 노부카쓰가 화친하면 싸울 까닭이 사라집니다. 히데요시는 실제로 이 길로 싸움을 끝냈습니다.', from: 40, need: [PEACE, A.siege('나가시마')], hold: 7, win: '이세와 미노의 성을 거의 다 잃은 노부카쓰가 홀로 히데요시와 화친했습니다. 싸울 이름을 잃은 이에야스는 군을 거둡니다.' },
        { nm: '기요스를 빼앗는다', why: '기요스는 노부카쓰의 거성이자 고마키산의 병량이 나오는 곳입니다.', need: [A.own(['기요스'])], win: '기요스성이 떨어졌습니다. 노부카쓰가 화친을 청하고, 이에야스는 싸울 까닭을 잃었습니다.' },
        { nm: '화친을 끌어낸다', why: '성을 하나씩 잃으면 노부카쓰의 마음도 하나씩 무너집니다. 큰 회전에서 지면 그만큼 늦어집니다.', end: true, need: [PEACE], win: '이세와 미노의 성을 거의 다 잃은 노부카쓰가 홀로 히데요시와 화친했습니다. 이에야스는 군을 거둡니다.' },
      ],
    },
    ai: {
      1: G => {
        const d = G.t / D, F = G.flags, post = {}, goals = [{ key: '고마키산', w: 9, hold: true }, { key: '기요스', w: 8, hold: true }, { key: '오카자키', w: 6, hold: true }];
        const main = ['ieyasu', 'ii', 'sakakibara', 'sakai'];
        for (const t of main) post[t] = { go: '고마키산', enter: true, stay: true, firm: true }; post.nobukatsu = d < 6 ? { go: '기요스', enter: true, stay: true } : { go: '고마키산', enter: true, stay: true };
        // 하구로에 나온 모리를 새벽에 친다
        const m = byTag(G, 'mori'); if (d < 9 && m && m.inPl < 0 && near(G, m, '하구로', 4)) { post.sakai = { attack: 'mori' }; post.sakakibara = { attack: 'mori' }; }
        // 미카와로 숨어든 별동대의 뒤를 밟는다
        const c = CORPS.map(t => byTag(G, t)).filter(a => a && a.inPl < 0 && a.st !== 'rout' && (near(G, a, '나가쿠테', 9) || near(G, a, '하쿠산바야시', 6) || near(G, a, '이와사키', 14)));
        if (F.naka != null && c.length) { const o = c.sort((a, b) => a.y - b.y)[0]; for (const t of ['ieyasu', 'ii', 'sakakibara']) post[t] = { attack: o.tag }; }
        if (F.naka != null && !c.length && G.t - F.naka > 5 * D) F.naka = null;
        return { goals, post, agg: 0.8, reach: 26, massK: 1.3 };
      },
      2: G => {
        const d = G.t / D, F = G.flags, post = {}, h = byTag(G, 'hideyoshi'), up = h && near(G, h, '가쿠덴', 6); if (up && !F.up) F.up = G.t;
        const goals = [{ key: '이누야마', w: 7, hold: true }, { key: '가쿠덴', w: 5, hold: true }, { key: '미네', w: 5 }, { key: '마쓰가시마', w: 7 }];
        post.hideyoshi = { go: '가쿠덴', enter: true, stay: true, firm: true }; const u = F.up ? (G.t - F.up) / D : -1, dead = CORPS.filter(t => !byTag(G, t)).length;
        if (d < 5) { post.ikeda = { go: '이누야마', enter: true, stay: true }; post.mori = { go: '하구로', stay: true, firm: true }; } else post.mori = { go: '가쿠덴', stay: true };
        if (d >= 5) for (const t of ['ikeda', 'horiC', 'hidetsugu']) post[t] = { go: '가쿠덴', enter: true, stay: true, firm: true };
        if (u > 5 && dead <= 1 && !F.nkEnd && G.seed % 5 < 3) { // 나카이리: 샛길로 오카자키를 친다
          if (!F.nk) F.nk = G.t; for (const t of CORPS) post[t] = own(G, '이와사키') === 1 ? { go: '이와사키', assaultK: 2 } : { go: '오카자키', assaultK: 3 };
          if (G.t - F.nk > 16 * D) F.nkEnd = true;
        } else if (F.nkEnd || dead > 1 || u > 5) { for (const t of CORPS) delete post[t]; goals.push({ key: '가가노이', w: 9 }, { key: '다케가하나', w: 9 }); if (d > 34 && h && own(G, '가가노이') === 1) post.hideyoshi = { go: '가가노이', assaultK: 3 }; else if (d > 34 && own(G, '다케가하나') === 1) post.hideyoshi = { go: '다케가하나', assaultK: 3 }; }
        if (own(G, '미네') === 1) post.ise = { go: '미네', assaultK: 3 }; else if (own(G, '마쓰가시마') === 1) post.ise = { go: '마쓰가시마', assaultK: 3 }; else goals.push({ key: '나가시마', w: 7 }, { key: '가니에', w: 6 });
        return { goals, post, agg: 1, reach: 40, massK: 1.3, siegeDays: 14 };
      },
    },
  });
})();
