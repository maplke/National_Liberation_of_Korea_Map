#!/usr/bin/env python3
"""회전 사령부 단일 HTML 조립

사용: python3 assemble.py <mapdata.js> <출력 index.html> [world]
mapdata.js 는 build/build_maps.py 의 출력 (japan, kyushu 지도)
world 를 sim 으로 주면 「모의전 연구소」 (AI 대 AI 통계·전기, 플레이 화면 없음. src/simcore.js · sim.js · sim_shell.html)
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
assert WORLD in ('', 'ryoto', 'sim'), WORLD

shell = (SRC / 'shell.html').read_text(encoding='utf-8')
mapdata = Path(map_path).read_text(encoding='utf-8').strip()
assert mapdata.startswith('const MAPDATA = ')
# 쓰지 않는 지도는 뺀다
m = re.match(r'const MAPDATA = (.*?);?\s*$', mapdata, re.S)
data = json.loads(m.group(1))
data = {k: v for k, v in data.items() if k in ('japan', 'kyushu')}
mapdata = 'const MAPDATA = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';'

ino = (HERE.parent / 'build' / 'ino.js').read_text(encoding='utf-8')
ui = (SRC / 'ui.js').read_text(encoding='utf-8').replace('/*INO*/', ino)
SCENS = ('scen_ryoto.js',) if WORLD == 'ryoto' else ('scen_honnoji.js', 'scen_sekigahara.js', 'scen_boshin.js', 'scen_seinan.js')
scen = '\n'.join((SRC / f).read_text(encoding='utf-8') for f in SCENS)


def fl_bundle():
    """회전 전장: 「전선 사령부」 엔진·AI·작전 지시 (src/fl) 를 FL 하나로 묶는다. 전역 엔진은 CSIM 으로 받는다"""
    body = '\n'.join((SRC / 'fl' / f).read_text(encoding='utf-8') for f in ('engine.js', 'ai.js', 'ops.js', 'tac.js', 'plan.js', 'real.js', 'post.js', 'battle.js'))
    return '/* ===== fl (전선 사령부 엔진 · 회전) ===== */\nconst FL = ((CSIM) => {\n' + body + '\nreturn BAT;\n})(SIM);'


def field_pack():
    """실제 전장 자료. 열도전 묶음에는 그 세계의 땅에 있는 것만 넣는다"""
    L = (SRC / 'fields.js').read_text(encoding='utf-8').split('\n')
    return '\n'.join(l for l in L if not (WORLD == 'ryoto' and l.startswith('{"id"') and '"w":"j"' in l))


fields = field_pack()
# 사적 포진: 실존 인물의 자리이므로 열도전 묶음에는 넣지 않는다 (지형에서 고른 자리만 쓴다)
posts = 'const POSTS = {};' if WORLD == 'ryoto' else (SRC / 'posts.js').read_text(encoding='utf-8')
parts = {
    '/*MAPDATA*/': mapdata,
    '/*ENGINE*/': fields + '\n' + posts + '\n' + (SRC / 'water.js').read_text(encoding='utf-8') + '\n' + (SRC / 'gens.js').read_text(encoding='utf-8') + '\n' + (SRC / 'engine.js').read_text(encoding='utf-8'),
    '/*AI*/': (SRC / 'ai.js').read_text(encoding='utf-8'),
    '/*TAC*/': fl_bundle() + '\n' + (SRC / 'fbui.js').read_text(encoding='utf-8'),
    '/*SCEN*/': scen,
    '/*UI*/': ui,
}
# 시뮬레이션 갈래: 엔진·AI·시나리오는 플레이 갈래와 같은 파일을 쓰고, 화면만 따로 둔다
if WORLD == 'sim':
    core = '\n'.join([mapdata, parts['/*ENGINE*/'], parts['/*AI*/']] + [(SRC / f).read_text(encoding='utf-8') for f in ('scen_ryoto.js',) + SCENS] + [fl_bundle(), (SRC / 'simcore.js').read_text(encoding='utf-8')])
    out = (SRC / 'sim_shell.html').read_text(encoding='utf-8')
    for k, v in {'/*CORE*/': core, '/*SIMUI*/': (SRC / 'sim.js').read_text(encoding='utf-8')}.items():
        assert out.count(k) == 1 and '</script' not in v, k
        out = out.replace(k, v)
    Path(out_path).write_text(out, encoding='utf-8')
    print(out_path, len(out.encode('utf-8')) // 1024, 'KiB')
    sys.exit()
# 열도전: 화기가 없는 세계. 제목과 안내, 도움말의 화기 대목을 바꾼다
RYOTO_SHELL = [
    ('<title>회전 사령부 · 일본 열도</title>', '<title>열도전 · 안세이 9년</title>'),
    ('content="회전 사령부 일본 열도 세키가하라 보신 전쟁 세이난 전쟁 군세 기동 회전 공성 시뮬레이터 이노 다다타카 지도"',
     'content="열도전 列島戰 메이고쿠 안세이 9년 미노 계승혈전 사사키 후와 나츠메 냉병기 회전 공성 시뮬레이터"'),
    ('content="이노 다다타카의 대일본연해여지전도 위에서 군세를 편성해 가도를 행군하고, 회전과 공성을 벌이는 실시간 전역 시뮬레이션"',
     'content="메이고쿠 안세이 9년, 미노의 계승혈전. 냉병기만으로 군세를 편성해 가도를 행군하고 회전과 공성을 벌이는 실시간 전역 시뮬레이션"'),
    ('<div class="scn-nm" id="hName">회전 사령부</div>', '<div class="scn-nm" id="hName">열도전</div>'),
    ('<h1>回戰 司令部</h1><p>이노 다다타카의 「대일본연해여지전도」 위에서 군세를 이끌고 가도를 행군하십시오.<br>적과 맞닥뜨리면 회전이 벌어지고, 성은 포위하거나 강습해야 떨어집니다.</p>',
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
RYOTO_TAC = [('자리를 지키며 철포·활로 깎고', '자리를 지키며 활로 깎고')]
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
