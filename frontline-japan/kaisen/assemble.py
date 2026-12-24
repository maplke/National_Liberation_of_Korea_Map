#!/usr/bin/env python3
"""회전 사령부 단일 HTML 조립

사용: python3 assemble.py <mapdata.js> <출력 index.html> [world]
mapdata.js 는 build/build_maps.py 의 출력 (japan, kyushu 지도)
world 를 sim 으로 주면 「모의전 연구소」 (AI 대 AI 통계·전기, 플레이 화면 없음. src/simcore.js · sim.js · sim_shell.html)
world 를 sengoku 로 주면 「회전 사령부 · 센고쿠」 (1560~1615년 시나리오만. 주지 않으면 막말·메이지 시나리오만)
world 를 ryoto 로 주면 「열도전」 세계관 전용 판 (시나리오 하나, 냉병기만, 제목·안내 교체)
"""
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
SRC = HERE / 'src'
map_path, out_path = sys.argv[1:3]
WORLD = sys.argv[3] if len(sys.argv) > 3 else ''
assert WORLD in ('', 'sengoku', 'ryoto', 'sim'), WORLD

shell = (SRC / 'shell.html').read_text(encoding='utf-8')
mapdata = Path(map_path).read_text(encoding='utf-8').strip()
assert mapdata.startswith('const MAPDATA = ')
# 쓰지 않는 지도는 뺀다
m = re.match(r'const MAPDATA = (.*?);?\s*$', mapdata, re.S)
data = json.loads(m.group(1))
data = {k: v for k, v in data.items() if k in ('japan', 'kyushu')}
mapdata = 'const MAPDATA = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';'

ino = (SRC / 'base.js').read_text(encoding='utf-8')
ui = (SRC / 'ui.js').read_text(encoding='utf-8').replace('/*INO*/', ino).replace('/*REALM*/', (SRC / 'realm.js').read_text(encoding='utf-8'))

SENGOKU = ('scen_okehazama.js', 'scen_kawanakajima.js', 'scen_mikatagahara.js', 'scen_nagashino.js', 'scen_honnoji.js', 'scen_shizugatake.js', 'scen_nagakute.js', 'scen_odawara.js', 'scen_sekigahara.js', 'scen_osaka.js')
MODERN = ('scen_boshin.js', 'scen_seinan.js')
SCENS = {'ryoto': ('scen_ryoto.js',), 'sengoku': SENGOKU, 'sim': ('scen_ryoto.js',) + SENGOKU + MODERN, '': MODERN}[WORLD]
scen = '\n'.join((SRC / f).read_text(encoding='utf-8') for f in SCENS)


def fl_bundle():
    """회전 전장: 「전선 사령부」 엔진·AI·작전 지시 (src/fl) 를 FL 하나로 묶는다. 전역 엔진은 CSIM 으로 받는다"""
    body = '\n'.join((SRC / 'fl' / f).read_text(encoding='utf-8') for f in ('engine.js', 'ai.js', 'ops.js', 'tac.js', 'plan.js', 'real.js', 'post.js', 'battle.js'))
    return '/* ===== fl (전선 사령부 엔진 · 회전) ===== */\nconst FL = ((CSIM) => {\n' + body + '\nreturn BAT;\n})(SIM);'


def field_pack():
    """실제 전장 자료. w 에 적힌 갈래의 것만 넣는다: j 막말·메이지, s 센고쿠, r 열도전 (jr 은 어디에나)"""
    want = {'': 'j', 'sengoku': 'sr', 'ryoto': 'r', 'sim': 'jsr'}[WORLD]
    L = (SRC / 'fields.js').read_text(encoding='utf-8').split('\n')
    return '\n'.join(l for l in L if not l.startswith('{"id"') or set(re.search(r'"w":"(\w+)"', l).group(1)) & set(want))


def kuni_pack():
    """국 경계·석고와 세력. 세력은 그 묶음의 시나리오 것만 넣는다 (열도전에는 실존 가문이 들어가지 않는다)"""
    ids = set(re.findall(r"^\s+id: '(\w+)'", scen, re.M))
    L = (SRC / 'powers.js').read_text(encoding='utf-8').split('\n')
    drop = lambda l: (m := re.match(r"    (\w+): \[", l)) and m.group(1) not in ids and (re.fullmatch(r'[a-z]{2}\d\d', m.group(1)) or WORLD != 'sengoku')
    out = '\n'.join(l for l in L if not drop(l))
    assert all(re.search(rf'^    {i}: \[', out, re.M) for i in ids if re.fullmatch(r'[a-z]{2}\d\d', i)), ids
    return (SRC / 'kuni.js').read_text(encoding='utf-8') + '\n' + out + '\n'


fields = field_pack()
# 사적 포진: 실존 인물의 자리이므로 열도전 묶음에는 넣지 않는다 (지형에서 고른 자리만 쓴다)
posts = 'const POSTS = {};' if WORLD == 'ryoto' else (SRC / 'posts.js').read_text(encoding='utf-8')
parts = {
    '/*MAPDATA*/': mapdata,
    '/*ENGINE*/': fields + '\n' + posts + '\n' + (SRC / 'water.js').read_text(encoding='utf-8') + '\n' + (SRC / 'gens.js').read_text(encoding='utf-8') + '\n' + ((SRC / 'xroads.js').read_text(encoding='utf-8') + '\n' if WORLD in ('sengoku', 'sim') else '') + (SRC / 'engine.js').read_text(encoding='utf-8'),
    '/*AI*/': ('' if WORLD == 'sim' else kuni_pack()) + (SRC / 'ai.js').read_text(encoding='utf-8'),
    '/*TAC*/': fl_bundle() + '\n' + (SRC / 'fbui.js').read_text(encoding='utf-8'),
    '/*SCEN*/': scen,
    '/*UI*/': ui,
}
# 시뮬레이션 갈래: 엔진·AI·시나리오는 플레이 갈래와 같은 파일을 쓰고, 화면만 따로 둔다
if WORLD == 'sim':
    core = '\n'.join([mapdata, parts['/*ENGINE*/'], parts['/*AI*/']] + [(SRC / f).read_text(encoding='utf-8') for f in SCENS] + [fl_bundle(), (SRC / 'simcore.js').read_text(encoding='utf-8')])
    out = (SRC / 'sim_shell.html').read_text(encoding='utf-8')
    for k, v in {'/*CORE*/': core, '/*SIMUI*/': (SRC / 'sim.js').read_text(encoding='utf-8')}.items():
        assert out.count(k) == 1 and '</script' not in v, k
        out = out.replace(k, v)
    Path(out_path).write_text(out, encoding='utf-8')
    print(out_path, len(out.encode('utf-8')) // 1024, 'KiB')
    sys.exit()
# 열도전: 화기가 없는 세계. 제목과 안내, 도움말의 화기 대목을 바꾼다
MODERN_INTRO = '<h1>回戰 司令部</h1><p>이노 다다타카의 「대일본연해여지전도」 위에서 군세를 이끌고 가도를 행군하십시오.<br>적과 맞닥뜨리면 회전이 벌어지고, 성은 포위하거나 강습해야 떨어집니다.<br>센고쿠 시대의 싸움은 「<a href="https://claude.ai/artifact/QPKKRGpioJp98v215vQsUm" target="_blank" rel="noopener">회전 사령부 · 센고쿠</a>」에 따로 모았습니다.</p>'
RYOTO_SHELL = [
    ('<title>회전 사령부 · 일본 열도</title>', '<title>열도전 · 안세이 9년</title>'),
    ('content="회전 사령부 일본 열도 보신 전쟁 세이난 전쟁 군세 기동 회전 공성 시뮬레이터 이노 다다타카 지도"',
     'content="열도전 列島戰 메이고쿠 안세이 9년 미노 계승혈전 사사키 후와 나츠메 냉병기 회전 공성 시뮬레이터"'),
    ('content="이노 다다타카의 대일본연해여지전도 위에서 군세를 편성해 가도를 행군하고, 회전과 공성을 벌이는 실시간 전역 시뮬레이션"',
     'content="메이고쿠 안세이 9년, 미노의 계승혈전. 냉병기만으로 군세를 편성해 가도를 행군하고 회전과 공성을 벌이는 실시간 전역 시뮬레이션"'),
    ('<div class="scn-nm" id="hName">회전 사령부</div>', '<div class="scn-nm" id="hName">열도전</div>'),
    (MODERN_INTRO,
     '<h1>列島戰</h1><p>메이고쿠 안세이 9년. 전국대신의 다음 사람을 정하는 법은 어디에도 없습니다.<br>이기는 쪽이 규칙을 씁니다. 조총은 없습니다. 활과 창과 말과 칼로 싸웁니다.</p>'),
    ('<br>병력·날짜는 통설을 따른 근사치입니다. 1600년의 가도는 에도 시대 가도망으로 대신합니다.',
     '<br>세계·가문·석고: 「열도전 통합 설정집」. 병력은 실효 석고 1만석당 250명. 거성 배치·능력치·병종 비율은 게임용 제안치입니다.'),
]
RYOTO_UI = [
    ('처음 두 시간은 철포와 포의 사격이, 그 뒤로는', '처음 한두 시간은 활의 사격이, 그 뒤로는'),
    ('철포·포는 시야가 트인 곳으로 멀리서 쏩니다', '활은 시야가 트인 곳으로 멀리서 쏩니다'),
    ('<b>철포·소총</b>: 한동안 쏘지 않고 아껴 둔 첫 일제 사격이 세다. 근접에는 약하다. <b>활</b>: 아군 머리 위로 넘겨 쏜다. <b>포</b>: 옮긴 뒤 자리를 잡는 데 몇 분 걸리고, 가까운 적에게는 산탄. 근접에 짓밟힌다. <b>검대·사족</b>: 처음 부딪칠 때 발도 돌격이 세다.',
     '<b>활</b>: 아군 머리 위로 넘겨 쏜다. 근접에는 약하다. <b>검사</b>: 처음 부딪칠 때 돌격이 세다. <b>경보병</b>: 가볍게 움직이며 산과 숲에서 잘 싸운다. 이 세계에 조총과 대포는 없다.'),
]
RYOTO_UI += [
    ('전국 시대의 군세는 창·활·철포를 한 장수 아래 섞은 <b>備</b>로 짜이고 (사격대 일부는 앞에 따로 섬), 막부 말·메이지의 양식 보병은 <b>횡대</b>(쏘기 좋음)·<b>종대</b>(빨리 걷고 밀어붙이나 사격에 약함)·<b>방진</b>(기마 돌격을 막으나 느리고 포에 약함)을 형세에 따라 스스로 바꿉니다 (바꾸는 데 몇 분, 그사이 서툼).',
     '열도의 군세는 창·활을 한 장수 아래 섞은 <b>備</b>로 짜입니다 (궁대 일부는 앞에 따로 섬).'),
    ('비에 젖은 화승총은 거의 쏘지 못하고 활은 절반쯤, ', '비가 오면 시위가 젖어 활의 힘이 줄고, '),
]
SENGOKU_SHELL = [
    ('<title>회전 사령부 · 일본 열도</title>', '<title>회전 사령부 · 센고쿠</title>'),
    (RYOTO_SHELL[1][0], 'content="회전 사령부 센고쿠 전국시대 오케하자마 가와나카지마 미카타가하라 나가시노 혼노지 시즈가타케 고마키 나가쿠테 오다와라 세키가하라 오사카 여름의 진 노부나가 히데요시 이에야스 신겐 겐신 회전 공성 전략 시뮬레이터"'),
    (RYOTO_SHELL[2][0], 'content="1560년 오케하자마부터 1615년 오사카 여름의 진까지, 센고쿠의 열 싸움. 이노 다다타카의 지도 위에서 군세를 이끌고 가도를 행군해 회전과 공성을 벌이는 실시간 전역 시뮬레이션"'),
    ('<div class="scn-nm" id="hName">회전 사령부</div>', '<div class="scn-nm" id="hName">회전 사령부 · 센고쿠</div>'),
    (MODERN_INTRO, '<h1>回戰 司令部 · 戰國</h1><p>오케하자마에서 오사카 여름의 진까지, 센고쿠 쉰다섯 해의 열 싸움입니다.<br>군세를 이끌고 가도를 행군하십시오. 적과 맞닥뜨리면 회전이 벌어지고, 성은 포위하거나 강습해야 떨어집니다.<br>막말과 메이지의 싸움은 「<a href="https://claude.ai/artifact/Kb8ibtwFsstjAnV7Bu1AFH" target="_blank" rel="noopener">회전 사령부 · 일본 열도</a>」에 있습니다.</p>'),
    ('1600년의 가도는 에도 시대 가도망으로 대신합니다.', '가도는 에도 시대 가도망으로 대신하고, 싸움터 둘레의 샛길은 옛 역참과 고개를 표고에 맞추어 이었습니다. 보루 둘레와 고개는 게임에 맞게 묶거나 줄인 곳이 있습니다.'),
]
RYOTO_TAC = [('자리를 지키며 철포·활로 깎고', '자리를 지키며 활로 깎고')]
if WORLD == 'sengoku':
    for a, b in SENGOKU_SHELL:
        assert shell.count(a) == 1, a
        shell = shell.replace(a, b)
if WORLD == 'ryoto':
    for a, b in RYOTO_TAC:
        assert parts['/*TAC*/'].count(a) == 1, a
        parts['/*TAC*/'] = parts['/*TAC*/'].replace(a, b)
    for a, b in RYOTO_SHELL:
        assert shell.count(a) == 1, a
        shell = shell.replace(a, b)
    for a, b in RYOTO_UI:
        assert parts['/*UI*/'].count(a) == 1, a
        parts['/*UI*/'] = parts['/*UI*/'].replace(a, b)
out = shell
for k, v in parts.items():
    assert out.count(k) == 1, k
    assert '</script' not in v, k
    out = out.replace(k, v)
Path(out_path).write_text(out, encoding='utf-8')
print(out_path, len(out.encode('utf-8')) // 1024, 'KiB')
