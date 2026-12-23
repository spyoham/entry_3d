# 광선 서킷 — 만드는 곳

실제 서킷(라구나 세카, 캘리포니아)을 실존 차로 달리는 레이싱 게임. 유리 도시와 같은 방식으로 광선을 쏘아 그린다: 엔트리 가속기의 `$GPU` 함수(WebGL)가 그리고,
그래픽 카드가 준비되기 전이나 없을 때는 같은 함수를 여러 스레드가 돌린다. **가속기 v1.13이 있어야 한다**(그래픽 카드에만 두는 리스트).

## 자료 (raw/ 는 깃에 넣지 않음, 다시 받는 법)

| 무엇 | 어디서 | 저작권 |
|---|---|---|
| 땅의 높이 1 m 간격(2048 m 사방), 16 m 간격(16 km) | USGS 3DEP (`tools/fetch_geo.py`) | 미국 정부 자료, 저작권 없음 |
| 항공사진 0.5 m, 근적외선 1 m, 멀리 4 m | USDA NAIP (`tools/fetch_geo.py`) | 저작권 없음 |
| 길·방호벽·건물·다리의 자리 | OpenStreetMap | ODbL (이름을 밝혀야 함) |
| 차 모델 | Objaverse에 있는 Sketchfab 모델 (`tools/objsearch.py`, `tools/objget.py`) | CC BY 4.0 (만든이를 밝혀야 함) |
| 텍스처·하늘·식물 | Poly Haven | CC0 |

차: McLaren P1 GTR(Desiccated_Lemon, d805bec0), Porsche 911 (930) Turbo(karolmiklas, 8568d9d1), BMW M3 E30(Lexyc16, 8fa21fe9), Nissan Skyline GT-R R32(Lexyc16, 8810e677),
Chevrolet Corvette C8(Hari31, 790c40cc). 다른 게임에서 꺼낸 것으로 보이는 모델(Huracan GT3 3Duae: 재료 이름이 게임의 것)은 쓰지 않았다.

## 좌표

x 동쪽, z 남쪽, y 위, 단위 m. 원점은 2048 m 상자의 북서쪽 모서리(UTM 10N 610496, 4050544).
길의 자리는 s(m, 결승선에서 달리는 쪽으로)와 la(m, 가운데 선에서 오른쪽으로)로도 적는다.

## 만들기

```
npm install                                             # three, meshoptimizer(tools/car_export.mjs, bake/cars.mjs에서만 씀)
node build.mjs                                          # data/pack.json + src/*.js → ../../광선 서킷 v0.1.ent
node build.mjs out/r.ent                                # 시험용
```

`data/pack.json`(맵·차·텍스처·하늘·소리를 한 글로 압축한 것)이 깃에 있으므로 게임만 고칠 때는 여기까지면 된다. 맵이나 차를 고칠 때는 처음부터(파이썬은 `py -3`, numpy·PIL 필요). OpenStreetMap은 스크립트가 없다: Overpass에서 상자 안의 `highway·barrier·building·leisure·man_made·bridge`를 `out geom`으로 받아 `raw/osm/o1.json`에 둔다.

```
py -3 tools/fetch_geo.py; py -3 tools/geo.py; py -3 tools/fetch_ph.py; py -3 tools/fetch_ph2.py     # 받기 → raw/, out/
py -3 tools/objget.py d805bec0 8568d9d1 8fa21fe9 8810e677 790c40cc; node tools/car_export.mjs d805bec0 8568d9d1 8fa21fe9 8810e677 790c40cc
cd bake; py -3 track.py; py -3 surface.py; py -3 terrain.py; py -3 edges.py; py -3 line.py; py -3 world_dump.py; py -3 tufts.py; py -3 worldtex.py; py -3 sky.py; cd ..
node bake/trees.mjs; node bake/world.mjs; node bake/cars.mjs; cd bake; py -3 planes.py; cd ..; node bake/data.mjs     # → data/pack.json
```

- **길**: OSM의 선을 항공사진에서 보이는 아스팔트의 가운데로 옮기고(`track.py`), 양쪽 가장자리·연석·청록색 띠를 사진에서 2 m마다 읽는다(`edges.py`).
- **땅**: 1 m 측량에서 2 m 격자로. 아스팔트는 가로로 반듯하고 세로로 매끈하게(`terrain.py`). 코크스크루의 낙차도 측량한 그대로다. 먼 산은 32 m 격자.
- **색**: 항공사진에서 그림자를 덜어 낸 것(1 m)에 가까이에서는 Poly Haven의 결을 얹는다. 무엇이 덮였는지(포장·모래·마른풀)는 근적외선 사진으로 가른다(`surface.py`).
- **하늘**: 해를 그림에서 빼서 방향과 세기만 수로 둔다. 하늘의 나머지 빛은 구면조화 9개(`sky.py`). 해 질 녘 하늘은 낮은 해가 서킷의 88 %를 비추도록 돌려 놓았다(`sunturn.py`로 찾음).
- **글 압축**(`tools/codec.mjs` ↔ `src/codec.js`): 확률을 배우는 산술 부호화. 풀 때 나오는 수가 모두 정수라 어디서나 같다.

## 그리기 (`src/render.js`)

`$GPU_trace`(광선: 땅·물체·차, 해 그림자, 유리와 도장의 반사) → `$GPU_show`(앞 그림을 움직인 만큼 옮겨 겹치고 화면 크기로) → `$GPU_tone`(선명하게, 화면 색으로 → `$SCREEN`, 이것만 돌려받음) → `$GPU_keep`(다음 그림을 위해 남김).

- 리스트 이름이 `$GPU`로 시작하는 것은 카드에 머문다(가속기 v1.13). 읽는 리스트를 모두 더해 6700만 칸까지라 거의 꽉 찼다. **더 넣기 전에 `src/load.js`의 합을 볼 것.** 화면 크기의 리스트는 처음에 한 번 가장 큰 크기로 잡는다(`roomFor`).
- `$GPU` 함수 안에서 쓰는 전역 변수는 화소마다 `M_CLEAR()`로 비운다. 안 비우면 "앞 바퀴에서 이어진다"고 거절당한다.
- 그림 읽기는 `surface()` 안의 `texel()` **한 곳**에서만 한다. 자리가 늘면 셰이더가 길어지고 컴파일이 느려진다.
- 움직이는 것의 화소에는 표시가 있어(`$GPU_PU`에 100, `$GPU_NB`에 4를 더함) 앞 그림에서 다른 것의 색을 가져오지 않는다. 빼면 차 옆에 색 띠가 끌린다.
- 난수(`M_RND`)는 2^24보다 작은 정수로만 셈한다. 카드가 32비트라서 그보다 크면 CPU와 다른 무늬가 된다.
- **윈도의 셰이더 컴파일러가 이 프로그램을 틀리게 만든다**(까만 그림, 벽이 사라짐). 가속기 v1.13이 알아채고 다른 꼴로 다시 만든다. 자세한 것은 `_work/accel/README.md`의 "윈도의 컴파일러가 틀리는 것". 셰이딩을 고친 뒤에는 `test/cmp.mjs`로 꼭 확인할 것.

## 달리기

- `src/phys.js`: 바퀴마다 하중·회전·미끄러짐을 따로, 1초에 240번. 무게·토크 곡선·기어비·공기 저항은 그 차의 공개된 제원에 맞췄다.
- `src/race.js`: `line.py`의 주행선을 낼 수 있는 속도로 따라간다. 레이스의 상대는 차종과 상관없이 플레이어의 차(`vK`)의 성능으로 달린다. 꼭대기에서 차가 가벼워지는 것(`lnU`)과 앞뒤 다섯 점에서 가장 급한 굽이를 본다. 안 보면 코크스크루에서 나간다.
- 시험이 쓰는 길: `tsN`(1이면 차를 비움), `tsB`(그 자리에서 레이스 시작), `tsR`(한 프레임에 돌릴 레이스의 걸음), `tsG`(그릴 것), `tsM`(카메라). 게임은 이 변수들을 건드리지 않는다.

## 시험

모두 `node test/이름.mjs out/r.ent …`. 그래픽 카드가 있어야 한다. 여럿을 함께 돌릴 때는 `PROFILE=이름`을 서로 다르게 준다(브라우저 프로필). 속도는 혼자, 빠른 코어에 묶어 잰다:
`cmd //c "start /b /wait /affinity FFF node test/speed.mjs out/r.ent"`.

| 시험 | 보는 것 |
|---|---|
| `cmp.mjs` | 같은 그림을 카드와 CPU로 그려 화소마다 견줌 (철망 가장자리에서 1~2 %까지는 정상) |
| `speed.mjs` | 광선 수마다 fps와 단계별 시간 |
| `inrace.mjs [차] [하늘]` | 차 6대의 진짜 레이스 중에 광선 수마다 fps와 한 프레임의 시간 (설명서의 표) |
| `views.mjs out.png "t0,0,1.6,0,-3,70;…"` | 아무 데서나 본 그림 (t: 길의 s,la,높이,돌림,숙임,화각) |
| `cams.mjs`, `move.mjs` | 차마다 안·앞유리 시점 / 움직이는 동안의 그림과 겹치기 전 그림 |
| `play.mjs [--ext] [--fresh]` | 게임 그대로: 제목, 신호등, 레이스, 시점마다. --ext 확장 폴더로, --fresh 셰이더 기억을 비우고 |
| `flow.mjs` | 모든 키, 멈춤, 도움말, 결승, 다시 제목 |
| `lap.mjs`, `race.mjs` | 자동 운전의 기록과 벗어남 / 레이스 한 판(추월, 부딪힘, 선 차) |
| `snd.mjs` | 차 소리를 받아 크기와 끊김을 봄 |
| `types.mjs` | 가속기가 수로 못 알아본 변수(글 리스트와 이름만 나와야 함) |
| `codec.mjs`, `cpu.mjs` | 압축을 풀면 그대로인지 / 카드 없이 도는지 |
| `dump.mjs`, `dbg.mjs`, `dbg2.mjs`+`ways.mjs`, `fxc.py`, `fxcvar.py` | 셰이더가 이상할 때: 브라우저가 컴파일하는 글, 카드 안의 변수, 글을 바꿔 돌리기, 같은 컴파일러를 밖에서 |

사이트와 tessvm은 유리 도시의 것을 쓴다: `node ../glasscity/test/site.mjs "../../광선 서킷 v0.1.ent"`, `node ../glasscity/test/tess.mjs …`.
