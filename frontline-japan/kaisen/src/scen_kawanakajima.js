/* ===== scen_kawanakajima.js ===== */
'use strict';
/* ============================================================
   1561 제4차 가와나카지마 (永祿四年)
   사이조산에 오른 겐신, 가이즈성으로 들어가는 신겐. 강 사이의 벌판과 안개
   ============================================================ */
(() => {
  const { menOf } = SIM;
  const D = 24, { near, byTag, own, beat } = SIM.H, A = SIM.AIM;
  SCEN.push({
    id: 'kn61', map: 'japan', xr: true, era: 'sen', name: '1561 가와나카지마', op: '젠코지에서 가이즈성까지, 지쿠마강을 사이에 두고',
    year: 1561, start: [1561, 10, 5, 6], days: 40, minDay: 5, cmb: 1, sgK: 0.7, contact: 2, join: 3.6,
    sides: { 1: { nm: '우에스기군', kj: '上杉方', c: '#35506b', ink: '#eef3f8' }, 2: { nm: '다케다군', kj: '武田方', c: '#8b2e2a', ink: '#fbf1e6' } },
    dateNote: '그레고리력 환산. 에이로쿠 4년 음력 8월 16일',
    lunar: [[1561, 9, 20, 8], [1561, 10, 19, 9], [1561, 11, 17, 10]], nengo: [[1561, 1, 1, '에이로쿠 4년']],
    desc: '에이로쿠 4년 (1561) 가을, 간토 간레이에 오른 우에스기 마사토라 (겐신)가 1만 8천을 이끌고 다시 북시나노로 나왔습니다. 5천을 젠코지에 남긴 겐신은 지쿠마강을 건너 가이즈성이 내려다보이는 사이조산에 진을 쳤습니다. 가이즈성의 고사카 마사노부가 봉화를 올렸고, 고후의 다케다 신겐은 2만을 모아 달려올 채비를 합니다. 두 강 사이의 벌판 하치만바라에는 새벽마다 짙은 안개가 낍니다.',
    goal: {
      1: '신겐이 오기 전에 가이즈를 조이거나, 신겐의 군이 둘로 갈라지는 때를 골라 벌판에서 치십시오. 가이즈가 굳으면 시오자키와 가쓰라오를 되찾아 성을 홀로 남기는 길도 있습니다. 사이조산은 적지 한가운데이니 젠코지로 이어지는 병량 길을 잊지 마십시오.',
      2: '겐신을 쓰러뜨리지 않아도 됩니다. 가이즈를 지키고 있으면 눈이 겐신을 돌려보냅니다. 더 바란다면 사이조산과 젠코지 사이를 끊고, 젠코지와 이이야마를 빼앗아 북시나노를 굳히십시오.' },
    intro: '에이로쿠 4년 8월 16일, 겐신이 사이조산에 깃발을 세웠습니다. 가이즈성에서 고후로 봉화가 이어집니다.',
    places: [
      ['가스가야마', 'castle', 1, 4, 8, 120, { at: [138.205, 37.147], kj: '春日山', cap: 5000 }], ['다카다', 'town', 1, 0, 2, 0, { nm: '에치고 후추', kj: '府中' }], ['젠코지', 'castle', 1, 1, 5, 60, { kj: '善光寺', cap: 5000, room: 9000 }], ['이이야마', 'castle', 1, 2, 2, 50],
      ['사이조산', 'pass', 1, 0, 1, 0, { at: [138.172, 36.5615], kj: '妻女山', site: 'hills' }],
      ['가이즈', 'castle', 2, 3, 8, 50, { steep: 0.7, at: [138.200, 36.566], kj: '海津', cap: 6000, room: 24000 }], ['시오자키', 'castle', 2, 1, 1, 30, { at: [138.108, 36.553], kj: '鹽崎' }], ['가쓰라오', 'castle', 2, 2, 2, 50, { at: [138.185, 36.459], kj: '葛尾' }],
      ['우에다', 'castle', 2, 3, 2, 60, { nm: '도이시', kj: '砥石' }], ['고모로', 'castle', 2, 2, 2, 50], ['마쓰모토', 'castle', 2, 3, 3, 60, { nm: '후카시', kj: '深志' }], ['스와', 'castle', 2, 2, 3, 60], ['고후', 'town', 2, 0, 8, 0, { nm: '쓰쓰지가사키', kj: '躑躅ヶ崎' }],
      ['하치만바라', 'pass', 0, 0, 2, 0, { at: [138.186, 36.5815], kj: '八幡原', site: 'river' }], ['단바지마', 'pass', 1, 0, 1, 0, { at: [138.171, 36.616], kj: '丹波島', site: 'river' }], ['아메노미야', 'pass', 0, 0, 1, 0, { at: [138.137, 36.5485], kj: '雨宮', site: 'river' }], ['자우스산', 'pass', 0, 0, 1, 0, { at: [138.122, 36.592], kj: '茶臼山', site: 'hills' }],
    ],
    subs: {
      kenshin: [['우사미 사다미쓰', 3, '宇'], ['무라카미 요시키요', 4, '村'], ['시바타 나가아쓰', 3, '新']], naoe: [['혼조 사네요리', 3, '本']], kaki: [['다카나시 마사요리', 3, '高']],
      shingen: [['야마모토 간스케', 3, '勘'], ['야마가타 마사카게', 4, '山'], ['다케다 노부카도', 3, '廉'], ['아나야마 노부타다', 3, '穴']], shigeS: [['모로즈미 도라사다', 2, '諸'], ['나이토 마사토요', 4, '内']],
      baba: [['오야마다 노부시게', 3, '小'], ['아마리 마사타다', 2, '甘']],
    },
    armies: [
      { side: 1, tag: 'kenshin', nm: '우에스기 본대', ldr: '우에스기 겐신', mon: '毘', sk: 5, men: 8000, mix: 'senK', q: 1.3, at: '사이조산', hq: true, mor: 92, note: '이때의 이름은 마사토라' },
      { side: 1, tag: 'kaki', nm: '가키자키 군', ldr: '가키자키 가게이에', mon: '柿', sk: 4, men: 3000, mix: 'senK', q: 1.25, at: [138.160, 36.556] },
      { side: 1, tag: 'amakasu', nm: '아마카스 군', ldr: '아마카스 가게모치', mon: '甘', sk: 4, men: 2000, mix: 'sen0', q: 1.15, at: [138.160, 36.556] },
      { side: 1, tag: 'naoe', nm: '젠코지 후비', ldr: '나오에 사네쓰나', mon: '直', sk: 3, men: 5000, mix: 'sen0', q: 1.05, at: '젠코지', note: '병량과 퇴로를 맡는다' },
      { side: 1, tag: 'rusu', nm: '가스가야마 루스이', ldr: '나가오 마사카게', mon: '長', sk: 3, men: 3000, mix: 'sen0', q: 0.95, at: '가스가야마', inPl: true, gar: true, fixed: true },
      { side: 1, tag: 'iiyama', nm: '이이야마 수비대', ldr: '이이야마 성병', mon: '飯', sk: 2, men: 600, mix: 'sen0', q: 0.95, at: '이이야마', inPl: true, gar: true },
      { side: 2, tag: 'shingen', nm: '다케다 본대', ldr: '다케다 신겐', mon: '武', sk: 5, men: 8000, mix: 'senK', q: 1.2, at: '고후', hq: true, mor: 90, lock: { until: 2 * D, why: '고후에서 군을 모으고 있습니다 (10월 7일, 음력 8월 18일 출진)' } },
      { side: 2, tag: 'shigeS', nm: '덴큐 군', ldr: '다케다 노부시게', mon: '典', sk: 4, men: 3000, mix: 'senK', q: 1.15, at: '고후', lock: { until: 2 * D, why: '본대와 함께 출진합니다 (10월 7일)' }, note: '신겐의 아우 · 모로즈미 도라사다 · 나이토 마사토요' },
      { side: 2, tag: 'yoshinobu', nm: '다케다 요시노부 군', ldr: '다케다 요시노부', mon: '義', sk: 3, men: 2000, mix: 'senK', q: 1.1, at: '고후', lock: { until: 2 * D, why: '본대와 함께 출진합니다 (10월 7일)' } },
      { side: 2, tag: 'baba', nm: '바바 군', ldr: '바바 노부하루', mon: '馬', sk: 5, men: 3500, mix: 'sen0', q: 1.15, at: '마쓰모토', lock: { until: 2 * D, why: '후카시에서 군을 모으고 있습니다 (10월 7일 출진)' } },
      { side: 2, tag: 'obu', nm: '오부 군', ldr: '오부 도라마사', mon: '飯', sk: 4, men: 2500, mix: 'senK', q: 1.15, at: '고모로', lock: { until: 1 * D, why: '고모로에서 군을 모으고 있습니다 (10월 6일 출진)' } },
      { side: 2, tag: 'sanada', nm: '사나다 군', ldr: '사나다 유키타카', mon: '六', sk: 4, men: 1500, mix: 'sen0', q: 1.15, at: '우에다' },
      { side: 2, tag: 'kosaka', nm: '가이즈 수비대', ldr: '고사카 마사노부', mon: '高', sk: 4, men: 3000, mix: 'sen0', q: 1.15, at: '가이즈', inPl: true, gar: true },
      { side: 2, tag: 'shiozaki', nm: '시오자키 수비대', ldr: '시오자키 성병', mon: '塩', sk: 2, men: 400, mix: 'sen0', q: 0.9, at: '시오자키', inPl: true, gar: true },
    ],
    events: [
      { id: 'beacon', at: 8, side: 2, msg: '{D}: 가이즈성의 봉화가 산에서 산으로 이어져 하룻밤 사이에 고후에 닿았습니다. 신겐이 출진을 명합니다.' },
      { id: 'kinpei', when: G => { const s = byTag(G, 'shingen'); return s && near(G, s, '가이즈', 9); }, side: 2, msg: '{D}: 신겐의 본대가 가와나카지마에 이르렀습니다. 풍림화산의 깃발이 지쿠마강 가에 섭니다.', run: G => { G.flags.shT = G.t; } },
    ],
    onBattleEnd: (G, B) => {
      const F = G.flags; if (B.assault >= 0) return;
      if (beat(G, B, 1, 'kenshin') >= 0.4) F.kenshin = true; if (beat(G, B, 2, 'shingen') >= 0.4) F.shingen = true;
      if (B.s[1].men0 + B.s[2].men0 > 14000) { F.big = (F.big || 0) + 1; if (B.winner) F['w' + B.winner] = (F['w' + B.winner] || 0) + 1; }
    },
    onDestroy: (G, a) => { if (a.tag === 'kenshin') G.flags.kenshin = true; if (a.tag === 'shingen') G.flags.shingen = true; if (a.tag === 'shigeS') G.sides[2].adj -= 6; },
    aims: {
      1: [
        { nm: '신겐을 꺾는다', why: '겐신은 간토 간레이로서 다시 산을 넘어야 했습니다. 그때마다 등을 찌르는 신겐을 이번에 끝내려 했습니다.', need: [A.flag('shingen', '신겐의 본대를 크게 깨뜨리거나 신겐을 벤다')], win: '신겐의 본진이 무너졌습니다. 시나노의 호족들이 다시 우에스기를 따릅니다.' },
        { nm: '가이즈성을 빼앗는다', why: '가이즈성은 신겐이 가와나카지마를 내리누르려고 쌓은 성입니다. 이 성이 있는 한 북시나노는 다케다의 것입니다.', need: [A.own(['가이즈'])], win: '가이즈성이 떨어졌습니다. 신겐은 북시나노의 발판을 잃었습니다.' },
        { nm: '무라카미의 옛 땅을 되찾는다', why: '겐신이 시나노에 나선 처음 까닭은 가쓰라오에서 쫓겨난 무라카미 요시키요와 북시나노의 호족들이었습니다.', need: [A.own(['젠코지', '시오자키', '가쓰라오'])], hold: 4, win: '무라카미가 가쓰라오로 돌아왔습니다. 가이즈성은 적지에 홀로 남았고, 북시나노의 호족들이 다케다를 떠납니다.' },
        { nm: '눈이 오기 전에 이긴 모습으로 돌아간다', why: '겨울이면 에치고로 가는 고개가 막힙니다. 땅을 얻지 못하더라도 신겐에게 큰 상처를 남기면 북쪽의 호족들이 우에스기를 믿습니다.', end: true, need: [A.own(['젠코지']), A.test('큰 회전에서 더 많이 이긴다', G => (G.flags.w1 || 0) > (G.flags.w2 || 0)), A.num('전의가 상대보다 이만큼 높다', 9, G => Math.max(0, Math.floor(G.sides[1].will - G.sides[2].will)))], win: '눈이 내리기 전에 겐신은 신겐에게 큰 상처를 남기고 돌아갑니다. 벌판의 싸움은 우에스기의 승리로 이야기됩니다.' },
      ],
      2: [
        { nm: '겐신을 꺾는다', why: '겐신이 쓰러지면 북시나노의 호족들은 기댈 곳을 잃고, 에치고까지 길이 열립니다.', need: [A.flag('kenshin', '겐신의 본대를 크게 깨뜨리거나 겐신을 벤다')], win: '겐신의 본대가 무너졌습니다. 에치고로 이어지는 길이 신겐 앞에 열렸습니다.' },
        { nm: '젠코지다이라를 차지한다', why: '젠코지와 이이야마는 겐신의 병량 길이자 마지막 발판입니다. 둘을 끊으면 강 남쪽의 우에스기 군은 돌아갈 곳이 없습니다.', need: [A.own(['젠코지', '이이야마'])], hold: 2, win: '젠코지와 이이야마가 신겐의 손에 들어갔습니다. 북시나노는 다케다의 땅입니다.' },
        { nm: '가스가야마를 친다', why: '신겐은 이해 여름에도 국경의 와리가타케성을 쳐 에치고를 엿보았습니다.', need: [A.own(['가스가야마'])], win: '가스가야마성이 떨어졌습니다. 겐신은 돌아갈 집을 잃었습니다.' },
        { nm: '가이즈를 지키고 겐신을 돌려보낸다', out: true, win: '눈이 오기 전에 우에스기 군이 에치고로 돌아갔습니다. 가이즈성과 북시나노는 다케다의 손에 남았습니다.' },
      ],
    },
    ai: {
      1: G => {
        const s = byTag(G, 'shingen'), k = byTag(G, 'kenshin'), post = {}, goals = [{ key: '젠코지', w: 7, hold: true }, { key: '단바지마', w: 3, hold: true }];
        const F = G.flags, sOut = s && s.inPl < 0 && (near(G, s, '하치만바라', 6) || near(G, s, '단바지마', 6) || near(G, s, '자우스산', 5));
        if (F.shT == null) { // 신겐이 오기 전: 가이즈를 조인다
          if (G.t > 1 * D) for (const t of ['kenshin', 'kaki', 'amakasu']) post[t] = { go: '가이즈', assaultK: 3 }; else for (const t of ['kenshin', 'kaki', 'amakasu']) post[t] = { go: '사이조산', stay: true };
        } else if (sOut) for (const t of ['kenshin', 'kaki', 'amakasu']) post[t] = { attack: 'shingen' };
        else if (G.t < F.shT + 16 * D) { for (const t of ['kenshin', 'kaki', 'amakasu']) post[t] = { go: '사이조산', stay: true }; if (k && k.food < 3) for (const t of ['kenshin', 'kaki', 'amakasu']) post[t] = { go: '단바지마', stay: true }; }
        else for (const t of ['kenshin', 'kaki', 'amakasu']) post[t] = { go: '하치만바라', stay: true };
        if (k && menOf(k) < k.men0 * 0.55) for (const t of ['kenshin', 'kaki', 'amakasu']) post[t] = { go: '젠코지', enter: true, stay: true };
        post.naoe = { go: '젠코지', stay: true };
        return { goals, post, agg: 1.15, reach: 26, massK: 1.05, siegeDays: 7, fear: 2 };
      },
      2: G => {
        const F = G.flags, post = {}, goals = [{ key: '가이즈', w: 10, hold: true }, { key: '우에다', w: 2, hold: true }];
        const all = ['shingen', 'shigeS', 'yoshinobu', 'baba', 'obu', 'sanada'], k = byTag(G, 'kenshin');
        if (F.big && !(k && k.inPl < 0 && near(G, k, '가이즈', 9))) { for (const t of all) post[t] = { go: '가이즈', enter: true, stay: true }; return { goals, post, agg: 0.8, reach: 14, massK: 1.3 }; } // 큰 싸움을 치른 뒤에는 가이즈를 지키며 겐신이 돌아가기를 기다린다
        if (F.shT == null) { for (const t of all) post[t] = { go: own(G, '가이즈') === 2 && !G.PL['가이즈'].sg ? '가이즈' : '아메노미야', enter: true }; post.sanada = { go: '우에다', stay: true }; if (G.t > 4 * D) post.sanada = { go: '가이즈', enter: true }; }
        else if (G.t < F.shT + 5 * D) for (const t of all) post[t] = { go: '가이즈', enter: true, stay: true };
        else if (k && k.inPl < 0 && near(G, k, '사이조산', 3)) { // 둘로 나누어 산을 치고 벌판에서 기다린다
          for (const t of ['baba', 'obu', 'sanada']) post[t] = { attack: 'kenshin' }; for (const t of ['shingen', 'shigeS', 'yoshinobu']) post[t] = { go: '하치만바라', stay: true };
        } else if (k && k.inPl < 0 && near(G, k, '가이즈', 16)) for (const t of all) post[t] = { attack: 'kenshin' };
        else goals.push({ key: '단바지마', w: 6 }, { key: '젠코지', w: 10 });
        return { goals, post, agg: 1, reach: 40, massK: 1.2, siegeDays: 8 };
      },
    },
  });
})();
