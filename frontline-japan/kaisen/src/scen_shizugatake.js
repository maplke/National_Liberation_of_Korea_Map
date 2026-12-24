/* ===== scen_shizugatake.js ===== */
'use strict';
/* ============================================================
   1583 시즈가타케 (天正十一年)
   요고 호숫가의 보루들을 사이에 둔 긴 대치. 기후로 달려간 히데요시가 돌아오는 밤
   ============================================================ */
(() => {
  const D = 24, { near, byTag, own, held, beat, invest } = SIM.H, A = SIM.AIM;
  SCEN.push({
    id: 'sz83', map: 'japan', xr: true, era: 'sen', name: '1583 시즈가타케', op: '기타노쇼에서 요고 호수를 지나 나가하마·기후까지',
    year: 1583, start: [1583, 5, 8, 6], days: 55, minDay: 6, cmb: 1, sgK: 0.7, contact: 1.8, join: 2.4,
    sides: { 1: { nm: '하시바군', kj: '羽柴方', c: '#9a7b2c', ink: '#fdf6e2' }, 2: { nm: '시바타군', kj: '柴田方', c: '#3d5a4f', ink: '#eef5f0' } },
    dateNote: '그레고리력 환산. 덴쇼 11년 음력 3월 17일',
    lunar: [[1583, 4, 22, 3], [1583, 5, 22, 4], [1583, 6, 20, 5], [1583, 7, 19, 6]], nengo: [[1583, 1, 1, '덴쇼 11년']],
    desc: '덴쇼 11년 (1583) 봄, 눈이 녹자 에치젠의 시바타 가쓰이에가 남쪽으로 나와 야나가세에 진을 쳤습니다. 이세에서는 다키가와 가즈마스가 홀로 버티고, 기후의 오다 노부타카는 틈을 봅니다. 히데요시는 기노모토에 이르러 요고 호수 둘레의 산마다 보루를 쌓고 마주 섰습니다. 서로 먼저 움직이기를 기다리는 대치입니다. 누가 어느 보루를, 언제 치느냐에 달렸습니다.',
    goal: {
      1: '보루의 줄을 지키며 가쓰이에가 나오기를 기다리십시오. 기다리는 동안 이세의 가메야마·미네·나가시마와 기후를 눌러 가쓰이에를 홀로 남기는 것도 이기는 길입니다. 앞으로 튀어나온 적은 돌아갈 길을 끊고 치십시오.',
      2: '혼자 이기려 하지 마십시오. 기후의 노부타카와 이세의 다키가와가 버티는 동안만 히데요시의 힘이 갈라집니다. 히데요시가 기노모토를 비우는 때가 기회입니다. 오이와산과 시즈가타케의 보루를 빼앗아 나가하마로 내려가거나, 기후와 길을 이으십시오. 너무 깊이 들어간 군세는 돌아올 때 뒤를 물립니다.' },
    intro: '덴쇼 11년 3월 17일, 히데요시의 군이 기노모토에 이르렀습니다. 요고 호수 북쪽 야나가세에 시바타의 깃발이 섭니다.',
    places: [
      ['나가하마', 'castle', 1, 3, 4, 90, { at: [136.264, 35.378], kj: '長濱', room: 30000 }], ['기노모토', 'town', 1, 0, 3, 0, { kj: '木之本' }], ['시즈가타케', 'castle', 1, 1, 3, 25, { at: [136.1935, 35.5065], kj: '賤ヶ岳', cap: 800, room: 3000, steep: 0.6, note: '구와야마 시게하루의 보루' }],
      ['오이와산', 'castle', 1, 1, 3, 25, { at: [136.204, 35.521], kj: '大岩山', cap: 800, room: 3000, steep: 0.2, note: '나카가와 기요히데의 보루' }], ['히가시노산', 'castle', 1, 2, 3, 40, { at: [136.213, 35.541], kj: '東野山', cap: 3000, room: 9000, steep: 0.4, note: '호리 히데마사의 보루' }],
      ['사카모토', 'castle', 1, 3, 2, 90, { at: [135.883, 35.062], kj: '坂本' }], ['교토', 'town', 1, 0, 6, 0, { nm: '교' }], ['히메지', 'castle', 1, 3, 3, 120], ['구사쓰', 'town', 1, 0, 1], ['미나쿠치', 'town', 1, 0, 1, 0, { at: [136.170, 34.967], kj: '水口' }], ['오가키', 'castle', 1, 3, 3, 90, { cap: 6000, room: 24000 }], ['기요스', 'castle', 1, 3, 3, 90], ['구와나', 'castle', 1, 2, 2, 60],
      ['야나가세', 'castle', 2, 1, 3, 40, { at: [136.182, 35.601], nm: '겐바오·유키이치산 진', kj: '柳ヶ瀨', cap: 6000, room: 20000, steep: 0.5 }], ['시오쓰', 'town', 0, 0, 1, 0, { at: [136.168, 35.525], kj: '鹽津' }],
      ['쓰루가', 'port', 2, 0, 2], ['이마조', 'town', 2, 0, 1], ['후추', 'castle', 2, 2, 3, 90, { at: [136.169, 35.903], kj: '府中', cap: 3000 }], ['기타노쇼', 'castle', 2, 4, 10, 120, { at: [136.216, 36.062], kj: '北ノ庄', cap: 6000, room: 15000 }], ['가나자와', 'castle', 2, 3, 3, 120],
      ['기후', 'castle', 2, 4, 5, 60, { steep: 0.7, cap: 3000 }], ['나가시마', 'castle', 2, 3, 3, 90, { at: [136.700, 35.095], kj: '長島', steep: 0.8, cap: 4000 }], ['가메야마', 'castle', 2, 2, 1, 20, { cap: 1000, steep: 0.4 }], ['미네', 'castle', 2, 2, 1, 35, { at: [136.473, 34.882], kj: '峯', cap: 1500, steep: 0.6 }],
    ],
    subs: {
      hideyoshi: [['구로다 간베에', 4, '黒'], ['하치스카 이에마사', 3, '蜂'], ['나카무라 가즈우지', 3, '中'], ['가토 기요마사', 4, '加'], ['후쿠시마 마사노리', 4, '福'], ['가토 요시아키', 3, '加']],
      katsuie: [['멘주 이에테루', 3, '毛']], morimasa: [['시바타 가쓰마사', 3, '柴']], maeda: [['마에다 도시나가', 3, '長']], kanamori: [['후와 나오미쓰', 3, '不']],
    },
    armies: [
      { side: 1, tag: 'hideyoshi', nm: '하시바 본대', ldr: '하시바 히데요시', mon: '羽', sk: 5, men: 15000, mix: 'senB', q: 1.12, at: '기노모토', hq: true, mor: 90 },
      { side: 1, tag: 'hidenaga', nm: '히데나가 군', ldr: '하시바 히데나가', mon: '秀', sk: 4, men: 10000, q: 1.05, at: '기노모토' },
      { side: 1, tag: 'hori', nm: '히가시노산 수비', ldr: '호리 히데마사', mon: '堀', sk: 4, men: 5000, q: 1.1, at: '히가시노산', inPl: true },
      { side: 1, tag: 'nakagawa', nm: '오이와산 수비', ldr: '나카가와 기요히데', mon: '中', sk: 4, men: 1000, q: 1.1, at: '오이와산', inPl: true, gar: true, note: '이웃 이와사키산은 다카야마 우콘이 지킨다', sub: [['다카야마 우콘', 3, '高']] },
      { side: 1, tag: 'kuwayama', nm: '시즈가타케 수비', ldr: '구와야마 시게하루', mon: '桑', sk: 3, men: 1000, q: 1, at: '시즈가타케', inPl: true, gar: true },
      { side: 1, tag: 'niwa', nm: '니와 군', ldr: '니와 나가히데', mon: '丹', sk: 4, men: 3000, q: 1.08, at: '사카모토', note: '호수 서쪽을 지킨다' },
      { side: 1, tag: 'inaba', nm: '오가키 군', ldr: '이나바 잇테쓰', mon: '稲', sk: 3, men: 4000, q: 1, at: '오가키', inPl: true, note: '기후의 노부타카를 지켜본다' },
      { side: 1, tag: 'nobukatsu', nm: '노부카쓰 군', ldr: '오다 노부카쓰', mon: '織', sk: 2, men: 7000, q: 0.95, at: '미네' },
      { side: 1, tag: 'gamo', nm: '가모 군', ldr: '가모 우지사토', mon: '蒲', sk: 4, men: 4000, q: 1.12, at: '가메야마' },
      { side: 2, tag: 'katsuie', nm: '시바타 본대', ldr: '시바타 가쓰이에', mon: '柴', sk: 5, men: 7000, mix: 'senB', q: 1.15, at: '야나가세', hq: true },
      { side: 2, tag: 'morimasa', nm: '사쿠마 군', ldr: '사쿠마 모리마사', mon: '佐', sk: 4, men: 8000, q: 1.18, at: '야나가세' },
      { side: 2, tag: 'maeda', nm: '마에다 군', ldr: '마에다 도시이에', mon: '前', sk: 4, men: 4000, q: 1.08, at: [136.160, 35.575] },
      { side: 2, tag: 'kanamori', nm: '가나모리·후와 군', ldr: '가나모리 나가치카', mon: '金', sk: 3, men: 3000, q: 1, at: '야나가세' },
      { side: 2, tag: 'kitaR', nm: '기타노쇼 수비대', ldr: '기타노쇼 성병', mon: '柴', sk: 2, men: 2000, q: 0.95, at: '기타노쇼', inPl: true, gar: true },
      { side: 2, tag: 'nobutaka', nm: '노부타카 군', ldr: '오다 노부타카', mon: '織', sk: 3, men: 5000, q: 0.98, at: '기후', inPl: true, lock: { until: 29 * D, why: '지난겨울 화친을 맺고 볼모를 내주었습니다. 6월 6일 (음력 4월 16일)에 다시 일어섭니다' } },
      { side: 2, tag: 'takigawa', nm: '다키가와 군', ldr: '다키가와 가즈마스', mon: '滝', sk: 4, men: 3500, mix: 'senG', q: 1.15, at: '나가시마', inPl: true },
      { side: 2, tag: 'kameR', nm: '가메야마 수비대', ldr: '사지 신스케', mon: '佐', sk: 3, men: 600, q: 1.1, at: '가메야마', inPl: true, gar: true },
      { side: 2, tag: 'mineR', nm: '미네 수비대', ldr: '다키가와 마스시게', mon: '滝', sk: 3, men: 1100, q: 1.1, at: '미네', inPl: true, gar: true },
    ],
    init: G => { invest(G, 'gamo', '가메야마'); invest(G, 'nobukatsu', '미네'); },
    events: [
      { id: 'gifu', at: 29 * D, side: 2, msg: '{D}: 기후의 오다 노부타카가 화친을 깨고 다시 군을 일으켰습니다. 오가키 쪽 마을에 불길이 오릅니다.' },
      { id: 'oiwa', when: G => own(G, '오이와산') === 2, side: 2, msg: '{D}: 오이와산 보루가 떨어졌습니다. 요고 호수 남쪽에 시바타의 깃발이 섰습니다.', run: G => { G.flags.oiwa = G.t; } },
      { id: 'ogaeshi', when: G => { const h = byTag(G, 'hideyoshi'); return G.flags.oiwa != null && h && h.inPl < 0 && !near(G, h, '기노모토', 25) && G.t - G.flags.oiwa < 10 * D; }, side: 1, msg: '{D}: 히데요시가 급보를 듣고 군을 돌립니다. 길가 마을마다 횃불과 주먹밥을 내놓게 하고 밤새 달립니다.', run: G => { const h = byTag(G, 'hideyoshi'); if (h) { h.fat = Math.max(0, h.fat - 25); h.mor = Math.min(100, h.mor + 6); h.food = Math.max(h.food, 6); } } },
    ],
    onBattleEnd: (G, B) => { if (B.assault >= 0) return; const F = G.flags; if (beat(G, B, 2, 'katsuie') >= 0.4) F.katsuie = true; if (beat(G, B, 1, 'hideyoshi') >= 0.4) F.hide = true; if (B.winner && B.s[1].men0 + B.s[2].men0 > 12000) F['w' + B.winner] = (F['w' + B.winner] || 0) + 1; },
    onDestroy: (G, a) => { if (a.tag === 'katsuie') G.flags.katsuie = true; if (a.tag === 'hideyoshi') G.flags.hide = true; if (a.tag === 'morimasa') G.sides[2].adj -= 8; },
    aims: {
      1: [
        { nm: '가쓰이에를 꺾는다', why: '기요스에서 뒷일을 나눈 네 사람 가운데 히데요시와 맞설 힘을 가진 사람은 가쓰이에뿐입니다.', need: [A.flag('katsuie', '가쓰이에의 본대를 크게 깨뜨리거나 가쓰이에를 벤다'), A.own(['기타노쇼'])], k: 1, win: '시바타 가쓰이에가 무너졌습니다. 기타노쇼의 천수각에 불이 오르고, 노부나가의 뒤를 이을 사람은 히데요시로 정해졌습니다.' },
        { nm: '손발을 잘라 홀로 남긴다', why: '가쓰이에가 믿는 것은 기후의 노부타카와 이세의 다키가와입니다. 눈에 갇힌 겨울 동안 히데요시가 먼저 친 것도 이 둘이었습니다.', need: [A.own(['기후', '나가시마']), A.own(['기노모토', '시즈가타케', '오이와산', '히가시노산'], 3, '보루의 줄을 지킨다 (세 곳)')], hold: 3, win: '노부타카와 다키가와가 항복했습니다. 홀로 남은 가쓰이에는 에치젠으로 돌아가고, 북쪽의 장수들이 하나둘 히데요시에게 사자를 보냅니다.' },
        { nm: '보루의 줄을 지킨다', out: true, win: '보루의 줄이 버텼습니다. 병량이 다한 가쓰이에가 에치젠으로 군을 돌리고, 이세와 미노는 히데요시에게 돌아갑니다.' },
      ],
      2: [
        { nm: '히데요시를 꺾는다', why: '히데요시를 따르는 이들은 이기는 쪽을 따를 뿐입니다. 본대가 한 번 무너지면 그 깃발 아래 남을 사람은 많지 않습니다.', need: [A.flag('hide', '히데요시의 본대를 크게 깨뜨리거나 히데요시를 벤다')], win: '히데요시의 본대가 무너졌습니다. 오다 가문의 뒷일은 가쓰이에의 손에 달렸습니다.' },
        { nm: '나가하마를 되찾는다', why: '나가하마는 기요스 회의에서 가쓰이에가 받았다가 겨울에 빼앗긴 성입니다. 에치젠에서 교토로 가는 길의 문이기도 합니다.', need: [A.own(['나가하마'])], win: '나가하마성이 떨어졌습니다. 히데요시는 오미의 발판과 병량 길을 잃었습니다.' },
        { nm: '북쪽과 미노를 잇는다', why: '가쓰이에가 남쪽으로 나온 것은 노부타카·다키가와와 함께 히데요시를 셋으로 에워싸려는 것이었습니다. 보루의 줄을 뚫고 기후와 손을 잡으면 그 그림이 이루어집니다.', need: [A.own(['오이와산', '시즈가타케', '히가시노산', '기노모토'], 3), A.own(['기후'])], hold: 3, win: '보루의 줄이 무너지고 야나가세에서 기후까지 길이 이어졌습니다. 세 갈래에 에워싸인 히데요시가 교토로 물러납니다.' },
        { nm: '보루를 쥐고 버틴다', why: '대치가 길어질수록 이세와 기후에 군을 나눈 히데요시의 힘이 갈라집니다.', end: true, need: [A.own(['시즈가타케', '오이와산', '히가시노산', '기노모토'], 2)], win: '시바타가 요고 호수의 보루들을 쥐었습니다. 히데요시의 아래 있던 이들이 흔들리기 시작합니다.' },
      ],
    },
    ai: {
      1: G => {
        const d = G.t / D, post = {}, goals = [{ key: '오이와산', w: 6, hold: true }, { key: '시즈가타케', w: 6, hold: true }, { key: '히가시노산', w: 6, hold: true }, { key: '기노모토', w: 6, hold: true }, { key: '나가하마', w: 5, hold: true }, { key: '가메야마', w: 5 }, { key: '미네', w: 5 }];
        const F = G.flags, m = byTag(G, 'morimasa'), k = byTag(G, 'katsuie'), lost = ['오이와산', '시즈가타케', '히가시노산'].some(q => own(G, q) === 2), broke = !m || m.st === 'rout' || !k || k.st === 'rout' || (F.w1 || 0) > 0;
        post.hori = { go: '히가시노산', enter: true, stay: true, firm: !broke }; post.hidenaga = { go: '기노모토', stay: true, firm: !broke && !lost };
        if (d < 29) { post.hideyoshi = { go: '기노모토', stay: true, firm: true }; post.inaba = { go: '오가키', enter: true, stay: true }; }
        else if (!lost && !broke && own(G, '기후') === 2 && !(F.back)) { post.hideyoshi = { go: '오가키', enter: true, stay: true }; post.inaba = { go: '오가키', enter: true, stay: true }; }
        else {
          F.back = true; const T = m && m.inPl < 0 && near(G, m, '기노모토', 9) ? 'morimasa' : null;
          if (lost && T) { post.hideyoshi = { attack: T }; post.hidenaga = { attack: T }; } else if (lost) { const q = ['오이와산', '시즈가타케', '히가시노산'].find(q => own(G, q) === 2); post.hideyoshi = { go: q, assaultK: 3 }; post.hidenaga = { go: q, assaultK: 3 }; }
          else { goals.push({ key: '야나가세', w: 9 }, { key: '쓰루가', w: 4 }, { key: '후추', w: 6 }, { key: '기타노쇼', w: 12 }); if (broke) { delete post.hori; delete post.hidenaga; } else post.hidenaga = { go: '기노모토', stay: true }; }
        }
        post.niwa = d < 29 ? { go: '사카모토', stay: true } : lost ? { go: '시즈가타케', enter: true } : { go: '시오쓰', stay: true };
        if (own(G, '가메야마') === 2) post.gamo = { go: '가메야마', assaultK: d > 6 ? 3 : 6 }; if (own(G, '미네') === 2) post.nobukatsu = { go: '미네', assaultK: d > 12 ? 3 : 6 };
        if (own(G, '미네') === 1 && own(G, '가메야마') === 1) goals.push({ key: '나가시마', w: 7 }, { key: '기후', w: 7 });
        return { goals, post, agg: 1, reach: 40, massK: 1.2, siegeDays: 14 };
      },
      2: G => {
        const d = G.t / D, F = G.flags, post = {}, h = byTag(G, 'hideyoshi'), away = !h || !near(G, h, '기노모토', 18) || h.st === 'rout', goals = [{ key: '야나가세', w: 9, hold: true }, { key: '기타노쇼', w: 5, hold: true }, { key: '기후', w: 6, hold: true }, { key: '나가시마', w: 5, hold: true }];
        if (away && F.go == null && d > 5) F.go = G.t;
        const go = F.go != null && G.t - F.go < 14 * D;
        if (go) {
          const o = own(G, '오이와산') === 2;
          post.morimasa = !o ? { go: '오이와산', assaultK: 2 } : away ? { go: '시즈가타케', assaultK: 2.5 } : { go: '야나가세', enter: true, stay: true };
          post.maeda = o && !away ? { go: '야나가세', stay: true } : { go: '오이와산', stay: true }; post.katsuie = { go: '야나가세', stay: true, firm: true }; post.kanamori = { go: '야나가세', enter: true, stay: true };
        } else { post.katsuie = { go: '야나가세', enter: true, stay: true }; for (const t of ['morimasa', 'kanamori', 'maeda']) post[t] = { go: '야나가세', stay: true, firm: d < 29 }; if (d > 40) { goals.push({ key: '오이와산', w: 8 }, { key: '히가시노산', w: 6 }); delete post.morimasa; } }
        post.nobutaka = { go: '기후', enter: true, stay: true }; post.takigawa = { go: '나가시마', enter: true, stay: true };
        return { goals, post, agg: 1.05, reach: 30, massK: 1.2, siegeDays: 8 };
      },
    },
  });
})();
