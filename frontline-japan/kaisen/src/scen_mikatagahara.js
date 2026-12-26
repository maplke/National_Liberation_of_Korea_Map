/* ===== scen_mikatagahara.js ===== */
'use strict';
/* ============================================================
   1572~73 미카타가하라 (元龜三年)
   서쪽으로 나선 신겐의 큰 군세와, 하마마쓰의 이에야스. 후타마타성의 물과 노부나가의 짧은 원군
   ============================================================ */
(() => {
  const D = 24, { near, byTag, own, held, beat, powNear } = SIM.H, A = SIM.AIM;
  // 다케다가 오와리·미노 문 앞에 이르면 노부나가가 기후에서 움직인다
  const west = G => { const F = G.flags; if (!F.west && (own(G, '오카자키') === 2 || Math.max(powNear(G, 2, '기후', 34), powNear(G, 2, '기요스', 34)) > 4000)) F.west = true; return !!F.west; };
  SCEN.push({
    id: 'mk72', map: 'japan', xr: true, era: 'sen', name: '1572 미카타가하라', op: '이누이에서 후타마타·하마마쓰를 거쳐 미카와까지',
    year: 1572, start: [1572, 11, 28, 6], days: 120, minDay: 8, cmb: 1, sgK: 0.32, grit: { 1: 0.45 },
    sides: { 1: { nm: '도쿠가와·오다군', kj: '德川方', c: '#2f5a4a', ink: '#eef6f0' }, 2: { nm: '다케다군', kj: '武田方', c: '#8b2e2a', ink: '#fbf1e6' } },
    dateNote: '그레고리력 환산. 겐키 3년 음력 10월 13일',
    lunar: [[1572, 11, 16, 10], [1572, 12, 15, 11], [1573, 1, 14, 12], [1573, 2, 12, 1], [1573, 3, 14, 2]], nengo: [[1572, 1, 1, '겐키 3년'], [1573, 2, 12, '겐키 4년']],
    desc: '겐키 3년 (1572) 겨울, 다케다 신겐이 호조와 화친을 맺고 2만 5천이 넘는 군세를 이끌어 서쪽으로 나섰습니다. 본대는 신슈에서 이누이로 내려와 도토미의 작은 성들을 하루 만에 삼켰고, 야마가타 마사카게는 미카와로, 아키야마 노부토모는 미노의 이와무라성으로 향합니다. 도쿠가와 이에야스가 하마마쓰에서 움직일 수 있는 군사는 8천 남짓입니다. 노부나가는 아자이·아사쿠라와 혼간지에 묶여 많은 원군을 보낼 수 없습니다. 신겐이 미카와와 히가시미노를 지나 오와리로 들어서면, 노부나가는 앞뒤로 적을 맞습니다. 이 출진이 교토까지 가려는 것이었는지, 도토미와 미카와를 얻으려는 것이었는지는 지금도 의견이 갈립니다.',
    goal: {
      1: '하마마쓰만 지킨다고 끝나는 싸움이 아닙니다. 신겐이 노리는 것은 여러분 너머의 오와리와 미노입니다. 후타마타에서 시간을 벌고, 노다·요시다·오카자키와 이와무라를 이어 서쪽 길을 막으십시오. 기후의 노부나가는 다케다가 문 앞에 이르러야 움직입니다. 신겐이 하마마쓰를 지나쳐 갈 때 뒤를 칠지, 성에 남을지는 여러분이 정합니다.',
      2: '하마마쓰는 길가의 성일 뿐입니다. 서쪽 길에는 두 갈래가 있습니다. 아키야마는 이와무라로, 본대는 후타마타를 거쳐 미카와로 갑니다. 이에야스를 들로 끌어내 꺾어 등 뒤를 비운 다음, 노다와 요시다·오카자키를 열고 오와리나 미노로 군세를 들여보내 오다의 뒤를 치십시오. 서두르면 병량 길이 끊기고, 늦으면 봄이 옵니다.' },
    intro: '겐키 3년 10월 13일, 신겐의 본대가 이누이성에 들었습니다. 다다라이와 이이다의 성은 이미 떨어졌습니다.',
    places: [
      ['하마마쓰', 'castle', 1, 3, 12, 120, { steep: 0.9, cap: 8000, room: 16000 }], ['후타마타', 'castle', 1, 3, 4, 50, { steep: 1.5, kj: '二俣', cap: 1500 }], ['가케가와', 'castle', 1, 3, 3, 90, { steep: 1.2, cap: 2000 }], ['다카텐진', 'castle', 1, 3, 3, 70, { steep: 1, at: [138.036, 34.698], kj: '高天神', cap: 1500 }],
      ['구노', 'castle', 1, 1, 1, 50, { at: [137.935, 34.760], kj: '久野', cap: 600 }], ['요시다', 'castle', 1, 3, 3, 90, { steep: 1.1, cap: 3000 }], ['노다', 'castle', 1, 2, 2, 40, { steep: 0.7, at: [137.4535, 34.880], kj: '野田', cap: 700 }], ['오카자키', 'castle', 1, 3, 5, 90, { steep: 1.2, cap: 3000 }],
      ['이와무라', 'castle', 1, 3, 2, 25, { steep: 0.6, kj: '岩村', cap: 1000 }], ['기요스', 'castle', 1, 3, 2, 60], ['기후', 'castle', 1, 4, 4, 90], ['아라이', 'town', 1, 0, 1], ['신시로', 'town', 0, 0, 1],
      ['미카타가하라', 'pass', 0, 0, 2, 0, { at: [137.7135, 34.7665], kj: '三方ヶ原', site: 'plain' }], ['이이노야', 'town', 0, 0, 1, 0, { at: [137.683, 34.828], kj: '井伊谷' }],
      ['이누이', 'castle', 2, 2, 2, 60, { at: [137.8785, 34.9585], kj: '犬居', cap: 2000 }], ['나가시노', 'castle', 2, 2, 2, 40, { at: [137.5605, 34.9240], kj: '長篠', cap: 700 }], ['쓰쿠데', 'castle', 2, 2, 1, 40, { at: [137.424, 34.975], kj: '作手', cap: 1000 }],
      ['다나카', 'castle', 2, 2, 1, 60, { at: [138.275, 34.873], kj: '田中' }], ['슨푸', 'town', 2, 0, 3], ['이다', 'castle', 2, 2, 2, 90], ['다카토', 'castle', 2, 3, 2, 90], ['고후', 'town', 2, 0, 8, 0, { nm: '쓰쓰지가사키', kj: '躑躅ヶ崎' }],
    ],
    subs: {
      ieyasu: [['혼다 다다카쓰', 4, '本'], ['사카키바라 야스마사', 4, '榊'], ['오쿠보 다다요', 3, '大']], sakai: [['오스가 야스타카', 3, '須']],
      enpei: [['히라테 히로히데', 2, '平'], ['미즈노 노부모토', 3, '水']], shingen: [['나이토 마사토요', 4, '内'], ['쓰치야 마사쓰구', 3, '土'], ['다케다 노부카도', 3, '廉'], ['아나야마 노부타다', 3, '穴']],
      katsuyori: [['사나다 노부쓰나', 3, '真']], baba: [['오야마다 노부시게', 3, '小']],
    },
    armies: [
      { side: 1, tag: 'ieyasu', nm: '도쿠가와 본대', ldr: '도쿠가와 이에야스', mon: '葵', sk: 5, men: 5000, q: 1.2, at: '하마마쓰', inPl: true, hq: true },
      { side: 1, tag: 'ishikawa', nm: '이시카와 군', ldr: '이시카와 가즈마사', mon: '石', sk: 4, men: 2000, q: 1.1, at: '하마마쓰', inPl: true },
      { side: 1, tag: 'sakai', nm: '사카이 군', ldr: '사카이 다다쓰구', mon: '酒', sk: 4, men: 2500, q: 1.1, at: '요시다', inPl: true },
      { side: 1, tag: 'enpei', nm: '오다 원군', ldr: '사쿠마 노부모리', mon: '織', sk: 3, men: 3000, mix: 'senG', q: 1, at: '오카자키', note: '사쿠마 노부모리 · 히라테 히로히데 · 미즈노 노부모토', lock: { until: 40 * D, why: '노부나가의 명을 기다립니다. 원군은 1월 7일 (음력 11월 24일)에야 떠납니다' } },
      { side: 1, tag: 'hamaR', nm: '하마마쓰 수비대', ldr: '도리이 모토타다', mon: '鳥', sk: 3, men: 1200, q: 1.05, at: '하마마쓰', inPl: true, gar: true },
      { side: 1, tag: 'nakane', nm: '후타마타 수비대', ldr: '나카네 마사테루', mon: '中', sk: 3, men: 1200, q: 1.05, at: '후타마타', inPl: true, gar: true },
      { side: 1, tag: 'ienari', nm: '가케가와 수비대', ldr: '이시카와 이에나리', mon: '石', sk: 3, men: 1800, q: 1.05, at: '가케가와', inPl: true, gar: true },
      { side: 1, tag: 'ogasa', nm: '다카텐진 수비대', ldr: '오가사와라 나가타다', mon: '小', sk: 3, men: 1000, q: 1, at: '다카텐진', inPl: true, gar: true },
      { side: 1, tag: 'suganuma', nm: '노다 수비대', ldr: '스가누마 사다미쓰', mon: '菅', sk: 3, men: 500, q: 1.15, at: '노다', inPl: true, gar: true },
      { side: 1, tag: 'nobuyasu', nm: '오카자키 수비대', ldr: '마쓰다이라 노부야스', mon: '葵', sk: 3, men: 2000, q: 1.05, at: '오카자키', inPl: true, gar: true },
      { side: 1, tag: 'iwamura', nm: '이와무라 수비대', ldr: '도야마 가신단', mon: '遠', sk: 2, men: 500, q: 0.9, at: '이와무라', inPl: true, gar: true },
      { side: 1, tag: 'nobunaga', nm: '오다 본대', ldr: '오다 노부나가', mon: '織', sk: 5, men: 9000, mix: 'senG', q: 1.1, at: '기후', inPl: true, note: '오미의 아자이·아사쿠라를 노려보며 기후를 떠나지 못한다', lock: { until: 1e9, cond: west, why: '아자이·아사쿠라와 혼간지에 묶여 있습니다. 다케다가 오와리나 미노로 들어서거나 오카자키가 떨어지면 움직입니다' } },
      { side: 1, tag: 'kiyoR', nm: '기요스 루스이', ldr: '기요스 성병', mon: '織', sk: 3, men: 2000, q: 0.95, at: '기요스', inPl: true, gar: true },
      { side: 2, tag: 'shingen', nm: '다케다 본대', ldr: '다케다 신겐', mon: '武', sk: 5, men: 11000, mix: 'senB', q: 1.2, at: '이누이', hq: true, mor: 92 },
      { side: 2, tag: 'katsuyori', nm: '가쓰요리 군', ldr: '다케다 가쓰요리', mon: '勝', sk: 4, men: 4000, mix: 'senB', q: 1.2, at: '이누이' },
      { side: 2, tag: 'baba', nm: '바바 군', ldr: '바바 노부하루', mon: '馬', sk: 5, men: 4000, mix: 'senB', q: 1.2, at: [137.86, 34.94] },
      { side: 2, tag: 'yamagata', nm: '야마가타 군', ldr: '야마가타 마사카게', mon: '山', sk: 5, men: 5000, mix: 'senB', q: 1.25, at: '나가시노' },
      { side: 2, tag: 'akiyama', nm: '아키야마 군', ldr: '아키야마 노부토모', mon: '秋', sk: 4, men: 3000, q: 1.1, at: '이다' },
      { side: 2, tag: 'hojo', nm: '호조 원군', ldr: '호조 원군', mon: '北', sk: 3, men: 2000, q: 1, at: '다나카' },
      { side: 2, tag: 'amano', nm: '이누이 수비대', ldr: '아마노 가게쓰라', mon: '天', sk: 2, men: 700, q: 0.95, at: '이누이', inPl: true, gar: true },
      { side: 2, tag: 'nagaS', nm: '나가시노 수비대', ldr: '나가시노 스가누마 가', mon: '菅', sk: 2, men: 400, q: 0.95, at: '나가시노', inPl: true, gar: true },
    ],
    events: [
      { id: 'raft', when: G => { const p = G.PL['후타마타']; return p && p.side === 1 && p.sg && G.t - p.sg.t0 > 26 * D; }, side: 2, msg: '{D}: 다케다 군이 덴류강 위쪽에서 뗏목을 떠내려 보내 후타마타성의 물 긷는 망루를 부쉈습니다. 성안의 물이 마릅니다.', run: G => { const p = G.PL['후타마타']; p.food = Math.min(p.food, 6); } },
      { id: 'iwamura', when: G => G.t >= 32 * D && own(G, '이와무라') === 1 && !!G.PL['이와무라'].sg, side: 2, msg: '{D}: 이와무라성의 도야마 가신들이 구원을 단념하고 아키야마 노부토모에게 성문을 열었습니다. 다케다의 군세가 히가시미노에 들어섭니다. 기후까지는 이틀 길입니다.', run: G => { const a = byTag(G, 'iwamura'); if (a) { a.dead = true; a.units = {}; } SIM.capture(G, G.PL['이와무라'], 2, '개성'); G.sides[1].adj -= 4; } },
      { id: 'asakura', at: 49 * D, side: 1, msg: '{D}: 아사쿠라 요시카게가 눈이 깊어지기 전에 오미에서 에치젠으로 군을 물렸습니다. 노부나가는 한숨을 돌리고, 신겐은 다시 나와 달라고 편지를 써 보냅니다.' },
      { id: 'enpei', at: 40 * D, side: 1, msg: '{D}: 노부나가가 보낸 원군 3천이 오카자키를 떠납니다. 사쿠마 노부모리와 히라테 히로히데가 이끕니다.' },
    ],
    onBattleEnd: (G, B) => {
      if (B.assault >= 0) return; const l = beat(G, B, 1, 'ieyasu');
      if (l >= 0.5 && !G.flags.ieB) { G.flags.ieB = true; G.sides[1].adj -= 8; } if (l >= 0.12 && !G.flags.karashi) { G.flags.karashi = true; SIM.say(G, '이에야스가 얼마 안 되는 말 탄 무사에 둘러싸여 하마마쓰로 달립니다. 가신들이 이름을 대신 외치며 막아섭니다.', { kind: 'event', big: true, side: 1, x: B.x, y: B.y }); G.flags.field = true; }
      if (beat(G, B, 2, 'shingen') >= 0.35) G.flags.sh = true;
    },
    onDestroy: (G, a) => { if (a.tag === 'ieyasu') G.flags.ie = true; if (a.tag === 'shingen') G.flags.sh = true; },
    aims: {
      1: [
        { nm: '신겐을 꺾는다', why: '신겐의 병은 깊어지고 있습니다. 본대가 한 번 크게 무너지면 다시 서쪽으로 나올 날은 없습니다.', need: [A.flag('sh', '신겐의 본대를 크게 깨뜨리거나 신겐을 벤다')], win: '신겐의 본진이 무너졌습니다. 서쪽으로 가려던 뜻은 도토미에서 꺾였습니다.' },
        { nm: '돌아갈 길을 끊는다', why: '다케다의 병량은 시나노에서 이누이와 나가시노를 지나 산길로 내려옵니다. 길목의 성을 되찾으면 신겐은 겨울 산을 등지게 됩니다.', need: [A.own(['하마마쓰', '후타마타']), A.own(['이누이', '나가시노'])], hold: 3, win: '이누이와 나가시노의 산길이 막혔습니다. 병량이 끊긴 신겐이 스루가로 돌아 나갑니다.' },
        { nm: '봄까지 버틴다', out: true, win: '봄이 오도록 오다의 뒤는 뚫리지 않았습니다. 병이 깊어진 신겐이 가이로 군을 돌리고, 노부나가는 기나이로 눈을 돌립니다.' },
      ],
      2: [
        { nm: '오다의 뒤를 친다', why: '신겐은 아자이·아사쿠라·혼간지와 손을 잡고 나섰습니다. 히가시미노의 이와무라와 미카와를 지나 오와리와 미노로 들어서면, 기나이에 묶인 노부나가는 등을 찔리고 포위망이 다시 살아납니다.', need: [A.own(['이와무라'], 0, '히가시미노의 길을 연다'), A.own(['노다', '요시다', '오카자키'], 1, '미카와의 길을 연다 (한 곳)'), A.host('군세를 오와리·미노로 들여보낸다', ['기요스', '기후'], 24, 8000)], hold: 7, win: '다케다의 깃발이 오와리와 미노에 섰습니다. 노부나가는 기나이의 군을 거두어 돌아와야 했고, 아사쿠라와 혼간지가 다시 일어섭니다. 포위망이 조여듭니다.' },
        { nm: '기후나 기요스를 빼앗는다', why: '기후는 노부나가의 본거지, 기요스는 오와리의 중심입니다. 하나만 떨어져도 노부나가의 천하는 무너지기 시작합니다.', need: [A.own(['기후', '기요스'], 1)], hold: 5, win: '노부나가의 본거지가 다케다의 손에 떨어졌습니다. 기나이의 다이묘들이 앞다투어 신겐에게 사자를 보냅니다.' },
        { nm: '도쿠가와의 숨통을 끊는다', why: '하마마쓰는 이에야스의 거성입니다. 성이 떨어지거나 이에야스가 죽으면 서쪽 길에 등을 노릴 적이 없습니다.', need: [A.own(['하마마쓰']), A.flag('ie', '이에야스를 벤다')], k: 1, win: '도쿠가와는 끝났습니다. 도토미와 미카와가 다케다 앞에 열렸습니다.' },
        { nm: '도쿠가와를 무릎 꿇린다', why: '신겐은 하마마쓰를 치지 않고 지나쳐 이에야스를 들로 끌어냈습니다. 들에서 이기고 둘레의 성을 거두면 하마마쓰는 저절로 말라 갑니다.', need: [A.flag('field', '이에야스를 들에서 꺾는다'), A.own(['후타마타']), A.own(['가케가와', '다카텐진', '구노', '노다', '요시다', '오카자키'], 4)], hold: 5, win: '들에서 지고 둘레의 성을 모두 잃은 이에야스가 화친을 청했습니다. 신겐은 등 뒤를 걱정하지 않고 서쪽을 봅니다.' },
        { nm: '서쪽으로 갈 발판을 남긴다', why: '이번에 다 이루지 못하더라도, 도토미와 미카와에 성이 남아 있으면 다음에는 그곳에서 떠날 수 있습니다.', end: true, need: [A.own(['후타마타']), A.own(['이와무라', '가케가와', '다카텐진', '구노', '노다', '요시다', '오카자키'], 4)], win: '신겐이 도토미와 미카와의 성들을 차례로 손에 넣었습니다. 이에야스는 하마마쓰에 갇힌 채 봄을 맞고, 서쪽 길의 발판이 놓였습니다.' },
      ],
    },
    ai: {
      1: G => {
        const s = byTag(G, 'shingen'), d = G.t / D, post = {}, goals = [{ key: '하마마쓰', w: 12, hold: true }, { key: '요시다', w: 4, hold: true }, { key: '오카자키', w: 5, hold: true }];
        const e = byTag(G, 'enpei'), ready = G.seed % 2 && e && near(G, e, '하마마쓰', 6), pass = s && s.inPl < 0 && (near(G, s, '미카타가하라', 6) || near(G, s, '이이노야', 6));
        if (ready && pass) for (const t of ['ieyasu', 'ishikawa', 'enpei']) post[t] = { attack: 'shingen' };
        else for (const t of ['ieyasu', 'ishikawa']) post[t] = { go: '하마마쓰', enter: true, stay: true, firm: true };
        if (!(ready && pass)) post.enpei = { go: '하마마쓰', enter: true, stay: true };
        post.sakai = d > 45 ? { go: '요시다', enter: true, stay: true } : { go: '요시다', enter: true, stay: true };
        // 노부나가: 문 앞에 이른 적만 친다. 다케다가 미카와나 미노에서 물러나면 기후로 돌아간다
        const n = byTag(G, 'nobunaga'); if (n) { const L = ['shingen', 'katsuyori', 'yamagata', 'baba', 'akiyama'].map(t => byTag(G, t)).filter(a => a && a.inPl < 0 && a.st !== 'rout' && (near(G, a, '기후', a.tag === 'akiyama' ? 20 : 36) || near(G, a, '기요스', 40) || near(G, a, '오카자키', 14))).sort((a, b) => SIM.hyp(a.x - n.x, a.y - n.y) - SIM.hyp(b.x - n.x, b.y - n.y))[0]; post.nobunaga = L ? { go: near(G, L, '기후', 30) ? '기후' : '기요스', stay: true } : { go: '기후', enter: true, stay: true }; if (L && (SIM.menOf(L) < SIM.menOf(n) * 0.9)) post.nobunaga = { attack: L.tag }; const C = ['기후', '기요스'].find(k => own(G, k) === 2); if (C) post.nobunaga = { go: C, assaultK: 2.5 }; }
        return { goals, post, agg: 0.8, reach: 24, massK: 1.3, fear: 1.5 };
      },
      2: G => {
        const F = G.flags, d = G.t / D, post = {}, F2 = own(G, '후타마타') === 2, goals = [{ key: '이누이', w: 2, hold: true }, { key: '나가시노', w: 2, hold: true }], ie = byTag(G, 'ieyasu');
        const west = G.seed % 3 !== 1, mk = held(G, 2, ['노다', '요시다', '오카자키']); // 셋에 둘은 오다의 뒤를 치러 서쪽으로, 하나는 도토미와 미카와의 성을 거두어 도쿠가와를 꿇린다
        if (!F2) { for (const t of ['shingen', 'katsuyori', 'baba']) post[t] = { go: '후타마타', assaultK: d > 14 ? 3 : 6 }; post.yamagata = d < 6 ? { go: '이이노야' } : { go: '후타마타', assaultK: 4 }; }
        else {
          if (!F.f2) F.f2 = G.t; const q = (G.t - F.f2) / D;
          const all = ['shingen', 'katsuyori', 'baba', 'yamagata', 'hojo'];
          if (ie && ie.inPl < 0 && ie.st !== 'rout' && near(G, ie, '하마마쓰', 14)) for (const t of all) post[t] = { attack: 'ieyasu' };
          else if (q < 8) for (const t of all) post[t] = { go: '미카타가하라', stay: true };           // 끌어낸다
          else if (own(G, '노다') === 1 && q < 30) for (const t of all) post[t] = { go: '노다', assaultK: 4 }; // 미카와로
          else if (west) {
            // 요시다는 바바가 누르고 본대는 오카자키를 거쳐 오와리로 들어선다
            if (own(G, '오카자키') === 1 && q < 44) { for (const t of ['shingen', 'katsuyori', 'yamagata']) post[t] = { go: '오카자키', assaultK: 3 }; post.baba = { go: '요시다', assaultK: 3.5 }; }
            else if (mk >= 1) { for (const t of ['shingen', 'katsuyori', 'yamagata']) post[t] = { go: '기요스', assaultK: 3 }; goals.push({ key: '요시다', w: 6 }); }
            else goals.push({ key: '요시다', w: 9 }, { key: '노다', w: 9 });
          } else goals.push({ key: '요시다', w: 8 }, { key: '구노', w: 6 }, { key: '가케가와', w: 7 }, { key: '다카텐진', w: 6 }, { key: '오카자키', w: 6 });
          post.hojo = { follow: 'shingen' };
        }
        if (!F2) post.hojo = d < 8 ? { go: '다나카', stay: true } : { go: '구노', assaultK: 3 };
        post.akiyama = own(G, '이와무라') === 1 ? { go: '이와무라', assaultK: 4 } : { go: '이와무라', stay: true };
        return { goals, post, agg: 1.1, reach: 44, massK: 1.2, siegeDays: 16 };
      },
    },
  });
})();
