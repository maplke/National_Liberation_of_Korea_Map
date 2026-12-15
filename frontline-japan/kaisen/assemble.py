#!/usr/bin/env python3
"""회전 사령부 단일 HTML 조립

사용: python3 assemble.py <mapdata.js> <출력 index.html>
mapdata.js 는 build/build_maps.py 의 출력 (japan, kyushu 지도)
"""
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
SRC = HERE / 'src'
map_path, out_path = sys.argv[1:3]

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
scen = '\n'.join((SRC / f).read_text(encoding='utf-8') for f in ('scen_sekigahara.js', 'scen_boshin.js', 'scen_seinan.js'))
parts = {
    '/*MAPDATA*/': mapdata,
    '/*ENGINE*/': (SRC / 'engine.js').read_text(encoding='utf-8'),
    '/*AI*/': (SRC / 'ai.js').read_text(encoding='utf-8'),
    '/*TAC*/': (SRC / 'tactic.js').read_text(encoding='utf-8') + '\n' + (SRC / 'tacui.js').read_text(encoding='utf-8'),
    '/*SCEN*/': scen,
    '/*UI*/': ui,
}
out = shell
for k, v in parts.items():
    assert out.count(k) == 1, k
    assert '</script' not in v, k
    out = out.replace(k, v)
Path(out_path).write_text(out, encoding='utf-8')
print(out_path, len(out.encode('utf-8')) // 1024, 'KiB')
