# 회전 사령부 · 한반도

「회전 사령부 (일본 열도)」를 한반도로 옮긴 판입니다. 김정호의 「대동여지도」를 본뜬 지도 위에서 군세를 이끌고 옛 10대로를 행군하고, 성을 에워싸고, 회전을 직접 지휘합니다.
`index.html` 한 파일로 돌아갑니다. 브라우저로 열면 됩니다. `simulator.html` 은 같은 엔진으로 AI 대 AI 전쟁을 여러 판 돌려 승률과 손실을 보는 「모의전 연구소」입니다.

## 시나리오

| 시나리오 | 두 편 | 기한 | 줄거리 |
|---|---|---|---|
| 1019 귀주대첩 | 고려 · 거란 | 75일 | 소배압이 성을 비켜 개경으로 달린다. 청야로 굶기고, 돌아가는 길을 귀주에서 막는다 |
| 1592 임진왜란 | 조선·명 · 왜 | 380일 | 동래에서 한성·평양까지, 의병과 한산도, 겨울의 명군 |
| 1597 정유재란 | 조선·명 · 왜 | 160일 | 남원·황석산·직산, 명량 뒤의 반격과 울산왜성 |
| 1636 병자호란 | 조선 · 청 | 62일 | 남한산성을 에워싼 청군과 팔도의 근왕군 |
| 1894 동학농민전쟁 | 농민군 · 관군·일본군 | 62일 | 논산에서 공주로, 우금치 |

병력과 날짜는 통설을 따른 근사치입니다. 귀주대첩과 임진왜란 삼도 근왕군은 기록보다 줄였습니다. 장수 능력치는 게임을 위해 매긴 어림입니다.

## 지도와 전장

- 산줄기: 표고에서 물을 가르는 선(분수령)을 뽑아 이었습니다. 길에는 10리마다 눈금을 두었습니다.
- 길: 10대로를 뼈대로 경유지 사이를 표고에 맞추어 이은 어림입니다. 고려와 조선 중기도 조선 후기의 길로 대신합니다.
- 실측 전장 15곳: 귀주, 탄금대, 벽제관, 행주산성, 공주 우금치, 직산, 남한산성, 쌍령, 진주성, 이치, 울산, 남원, 황토현, 평양, 상주 북천. 표고와 물길은 오늘날의 것이고 옛길과 마을 자리에는 어림이 섞여 있습니다.
- 사적 포진 8곳: 두 편이 그날 선 자리. 들 가운데 자리는 어림입니다.

## 다시 만들기

| 파일 | 하는 일 |
|---|---|
| `build/krdata.py` | 고을 249곳, 길, 도, 바다, 산 이름 |
| `build/build_maps.py` | 경계·표고 자료 → `MAPDATA` (`roadnet.py`, `coast.py` 를 부른다) |
| `build/build_water.js` | 조운로와 강 수운 → `src/water.js` |
| `build/fields_spec.py`, `build_fields.py` | 실측 전장 → `src/fields.js` |
| `src/scen_*.js` | 시나리오 |
| `src/gens.js`, `src/posts.js` | 장수, 사적 포진 |
| `assemble.py` | 모두 묶어 HTML 한 파일로 |
| `headless.js` | 화면 없이 AI 대 AI 로 끝까지 |

```sh
python3 build/build_maps.py <자료 폴더> map.js
python3 assemble.py map.js index.html
python3 assemble.py map.js simulator.html sim
node headless.js map.js im92 1      # 시나리오, 시드
```

`map.js` 는 저장소에 넣지 않았습니다. 지도를 고치지 않을 때는 `index.html` 안의 `const MAPDATA = …;` 줄을 그대로 떼어 써도 됩니다.

## 자료

통계청 SGIS 경계 (southkorea-maps) · Natural Earth · Mapzen/AWS Terrain Tiles · SRTM (NASA) · 물길 © OpenStreetMap 기여자 (ODbL, Overture Maps)
