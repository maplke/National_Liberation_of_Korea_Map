#!/usr/bin/env python3
"""회전 사령부 · 한반도 단일 HTML 조립

사용: python3 assemble.py <mapdata.js> <출력 index.html> [sim]
mapdata.js 는 build/build_maps.py 의 출력
sim 을 주면 「모의전 연구소」 (AI 대 AI 통계·전기, 플레이 화면 없음. src/simcore.js · sim.js · sim_shell.html)
"""
import sys
from pathlib import Path

SRC = Path(__file__).resolve().parent / 'src'
map_path, out_path = sys.argv[1:3]
WORLD = sys.argv[3] if len(sys.argv) > 3 else ''
assert WORLD in ('', 'sim'), WORLD
rd = lambda f: (SRC / f).read_text(encoding='utf-8')
SCENS = ('scen_gj19.js', 'scen_im92.js', 'scen_jy97.js', 'scen_bj36.js', 'scen_dh94.js')
mapdata = Path(map_path).read_text(encoding='utf-8').strip()
assert mapdata.startswith('const MAPDATA = ')

# 회전 전장: 전장 엔진·AI·작전 지시 (src/fl) 를 FL 하나로 묶는다. 전역 엔진은 CSIM 으로 받는다
fl = '/* ===== fl (회전 전장) ===== */\nconst FL = ((CSIM) => {\n' + '\n'.join(rd('fl/' + f) for f in ('engine.js', 'ai.js', 'ops.js', 'tac.js', 'plan.js', 'real.js', 'post.js', 'battle.js')) + '\nreturn BAT;\n})(SIM);'
engine = '\n'.join(rd(f) for f in ('fields.js', 'posts.js', 'water.js', 'gens.js', 'engine.js'))
scen = '\n'.join(rd(f) for f in SCENS)
if WORLD == 'sim':
    out, parts = rd('sim_shell.html'), {'/*CORE*/': '\n'.join([mapdata, engine, rd('ai.js'), scen, fl, rd('simcore.js')]), '/*SIMUI*/': rd('sim.js')}
else:
    out, parts = rd('shell.html'), {'/*MAPDATA*/': mapdata, '/*ENGINE*/': engine, '/*AI*/': rd('ai.js'), '/*TAC*/': fl + '\n' + rd('fbui.js'), '/*SCEN*/': scen, '/*UI*/': rd('ui.js').replace('/*INO*/', rd('base.js'))}
for k, v in parts.items():
    assert out.count(k) == 1, k
    assert '</script' not in v, k
    out = out.replace(k, v)
Path(out_path).write_text(out, encoding='utf-8')
print(out_path, len(out.encode('utf-8')) // 1024, 'KiB')
