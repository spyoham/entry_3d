# 광선 서킷 — 만드는 곳

실제 서킷 셋(라구나 세카, COTA, 레드불 링)을 실존 차로 달리는 레이싱 게임. 유리 도시와 같은 방식으로 광선을 쏘아 그린다: 엔트리 가속기의 `$GPU` 함수(WebGL)가 그리고,
그래픽 카드가 준비되기 전이나 없을 때는 같은 함수를 여러 스레드가 돌린다. **가속기 v1.13이 있어야 한다**(그래픽 카드에만 두는 리스트).

## 자료 (raw/ 는 깃에 넣지 않음, 다시 받는 법)

| 무엇 | 어디서 | 저작권 |
|---|---|---|
| 땅의 높이 1 m 간격(2048 m 사방), 16 m 간격(16 km) | USGS 3DEP (`tools/fetch_geo.py <맵>`) | 미국 정부 자료, 저작권 없음 |
| 오스트리아: 땅과 그 위의 것의 높이 1 m, 항공사진 0.25 m, 근적외선 | BEV의 공개 파일 (`tools/fetch_at.py <맵>`, rasterio 필요) | CC BY 4.0 (BEV를 밝혀야 함) |
| 항공사진 0.5 m, 근적외선 1 m, 멀리 4 m | USDA NAIP (`tools/fetch_geo.py`) | 저작권 없음 |
| 길·방호벽·건물·다리의 자리 | OpenStreetMap (`tools/fetch_osm.py <맵>`) | ODbL (이름을 밝혀야 함) |
| 차 모델 | Objaverse에 있는 Sketchfab 모델 (`tools/objsearch.py`, `tools/objget.py`) | CC BY 4.0 (만든이를 밝혀야 함) |
| 텍스처·하늘·식물 | Poly Haven | CC0 |

차: McLaren P1 GTR(Desiccated_Lemon, d805bec0), Porsche 911 (930) Turbo(karolmiklas, 8568d9d1), BMW M3 E30(Lexyc16, 8fa21fe9), Nissan Skyline GT-R R32(Lexyc16, 8810e677),
Chevrolet Corvette C8(Hari31, 790c40cc), Lamborghini Countach LPI 800-4(Lexyc16, d76b9488), Nissan Z Proto(Lexyc16, db9a5f7a), Porsche 911 Turbo S 2020(zh.200.c, 68d8ef21), Audi e-Tron GT(gbarzu, a48a8c4a), Hyundai i30 N(TrzaskaKatarzyna, 82f2c746). 다른 게임에서 꺼낸 것으로 보이는 모델(Huracan GT3 3Duae: 재료 이름이 게임의 것)은 쓰지 않았다.

## 좌표

x 동쪽, z 남쪽, y 위, 단위 m. 원점은 2048 m 상자의 북서쪽 모서리(상자의 가운데가 `maps/<맵>.json`의 `cx`, `cy`, UTM).
길의 자리는 s(m, 결승선에서 달리는 쪽으로)와 la(m, 가운데 선에서 오른쪽으로)로도 적는다.

## 만들기

```
npm install                                             # three, meshoptimizer(tools/car_export.mjs, bake/cars.mjs에서만 씀)
node build.mjs                                          # data/pack.json + src/*.js → ../../광선 서킷 v0.3.ent
node build.mjs out/r.ent                                # 시험용
```

`data/pack.json`(맵·차·텍스처·하늘·소리를 한 글로 압축한 것)이 깃에 있으므로 게임만 고칠 때는 여기까지면 된다. 맵이나 차를 고칠 때는 처음부터(파이썬은 `py -3`, numpy·PIL 필요).

```
# 모든 맵이 함께 쓰는 것 (→ out/)
py -3 tools/fetch_ph.py; py -3 tools/fetch_ph2.py; py -3 tools/fetch_ph3.py
CARS="d805bec0 8568d9d1 8fa21fe9 8810e677 790c40cc d76b9488 db9a5f7a 68d8ef21 a48a8c4a 82f2c746"; py -3 tools/objget.py $CARS; node tools/car_export.mjs $CARS
py -3 bake/worldtex.py; py -3 bake/sky.py; node bake/trees.mjs; node bake/cars.mjs; py -3 bake/planes.py
# 맵 하나 (→ out/<맵>/). 오스트리아는 fetch_geo 대신 fetch_at
py -3 tools/fetch_osm.py cota; py -3 tools/fetch_geo.py cota; py -3 tools/geo.py cota
sh bake/map.sh cota                                     # 길 → 땅 → 주행선 → 색 → 물건 (1분쯤). 중간부터: sh bake/map.sh cota surface
node bake/data.mjs                                      # 모두 묶기 → data/pack.json
```

- **맵을 더할 때**: `maps/<이름>.json`을 만들고 `bake/data.mjs`의 `MAPS`에 넣는다. `look`은 게임이 읽는 것(풀 그림, 나무·풀·띠의 색, 아스팔트의 밝기, 하늘마다 돌릴 각도, 상대의 빠르기 `rivals`)이다. 하늘의 각도는 `MAP=이름 py -3 bake/sunturn.py`로 찾는다. 맵 하나가 압축해서 1.4~1.55 M 글자다. 지금 저장 크기가 15.96 MB(사이트 편집기가 보내는 크기, `site.mjs`가 잼; 한도 약 16.1 MB)라 **아무것도 더 안 들어간다**.
- **크기를 줄이는 곳**: 블록 하나가 약 237 B(`build.mjs`가 적는 `full`), 글 한 글자가 1 B. 그림의 양자화(`bake/data.mjs`의 `colour`·`plane`에 주는 수)를 10 % 올리면 30만 글자쯤 준다. 확률의 문맥을 더 나누는 것은 1 %밖에 안 줄고 블록이 더 든다(재 봄).
- **리스트 하나는 5000칸까지다.** 사이트의 편집기가 그 뒤를 말없이 자른다. 재질 표 `MT`가 6064칸이 되어 걸렸다(재질마다 16칸에서 12칸으로). 이제 `build.mjs`가 멈춘다.
- 라구나 세카의 길·땅·주행선은 v0.1의 것을 그대로 쓴다. `map.sh laguna`는 `surface`부터 돌릴 것.
- **맵의 물건**은 삼각형이 아니라 부품(상자, 네모, 세모, 바퀴, 나무)으로 적는다(`bake/ops.mjs`). 게임이 불러올 때 삼각형과 상자 나무를 만든다(`src/world.js`). 14만 삼각형이 25만 글자다.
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
- **`$GPU` 리스트 하나는 2^24(1677만) 칸을 넘으면 안 된다.** 자리 번호가 32비트 소수라서 그 뒤의 칸은 이웃 칸이 읽힌다. v0.1은 그림이 2800만 칸이라 광고판의 글자가 깨졌다. 그래서 그림이 `$GPU_C`(함께 쓰는 것)와 `$GPU_M`(맵의 것) 둘로 나뉜다. 넘으면 `data.mjs`가 멈춘다.
- 난수(`M_RND`)는 2^24보다 작은 정수로만 셈한다. 카드가 32비트라서 그보다 크면 CPU와 다른 무늬가 된다.
- **윈도의 셰이더 컴파일러가 이 프로그램을 틀리게 만든다**(까만 그림, 벽이 사라짐). 가속기 v1.13이 알아채고 다른 꼴로 다시 만든다. 자세한 것은 `_work/accel/README.md`의 "윈도의 컴파일러가 틀리는 것". 셰이딩을 고친 뒤에는 `test/cmp.mjs`로 꼭 확인할 것.

## 달리기

- `src/phys.js`: 차마다 여섯 방향으로 움직이는 강체(1초에 480번, 부딪힘은 240번). 상태는 리스트 `PS`(차마다 36칸)와 `PW`(바퀴마다 16칸), 칸의 뜻은 파일 머리에. `eN` `eG` `vU` 같은 변수는 `phOut`이 화면·소리에 주는 사본이라 **거기에 써도 차는 안 바뀐다**(기어는 `PS[20]`).
- **출발**: 1단의 힘은 타이어가 견디는 것의 두 배가 넘어, 그대로 두면 바퀴가 0.01초 만에 클러치가 붙는 회전수까지 헛돌고 엔진의 관성이 1초 넘게 그것을 붙든다. 그래서 보조가 켜져 있으면 바퀴의 하중 × 마찰 × 1.02까지만 준다. 1.1 이상으로 올리면 다시 헛돈다.
- **부딪힘**: 차 둘레의 자리 16개(`PPX`…)가 벽·다른 차를 만나면 `PCR`(들어간 깊이, m)이 늘며 힘을 먹는다. 미는 힘은 다가오는 것을 멈추는 만큼까지만(`phLev`), 문지르는 힘은 위아래로도 건다(안 걸면 정면충돌 뒤 1.3 m 떠오른다). 벽은 이어진 조각이라, 차의 가운데에서 그 자리로 그은 선이 조각을 지날 때만 닿은 것으로 친다.
- **찌그러짐**(`src/mesh.js`의 `dent…`): `PCR`이 보이는 깊이 `PCM`보다 2.5 cm 넘게 깊어지면 차체의 꼭짓점을 옮기고, 법선을 돌리고, 상자 나무를 고친다(16장에 나눠 37 ms). 꼭짓점 번호의 비트 20~23에 "얼마나 맞았나"(0~15)를 적어 셰이더가 칠을 벗긴다. `dmM`: 1 실제처럼, 2 모습만, 3 끔.
- 게임이 쓰는 시간 `dt`는 고르게 편 값이다(`dtS`, `dtR`). 브라우저가 주는 프레임 간격은 조금씩 흔들려서, 그대로 쓰면 시속 200 km에서 카메라가 떨린다.
- `src/race.js`: `line.py`의 주행선을 낼 수 있는 속도로 따라간다. 레이스의 상대는 차종과 상관없이 플레이어의 차(`vK`)의 성능으로 달린다. 꼭대기에서 차가 가벼워지는 것(`lnU`)과 앞뒤 다섯 점에서 가장 급한 굽이를 본다. 안 보면 코크스크루에서 나간다.
- 시험이 쓰는 길: `tsN`(1이면 차를 비움), `tsB`(그 자리에서 레이스 시작), `tsR`(한 프레임에 돌릴 레이스의 걸음), `tsG`(그릴 것), `tsM`(카메라). 게임은 이 변수들을 건드리지 않는다.

## 화면의 글과 계기 (`src/hud.js`)

붓으로 그린다. 글상자 복제본 하나(`main$me > NTX`)가 프레임마다 `eraseAll` 뒤에 모두 다시 그린다.

- 나중에 만든 복제본이 위에 온다. 그래서 **그리는 복제본을 맨 먼저 만든다**(글이 그 위에). 한 복제본 안에서는 채우기와 붓 중 먼저 쓴 쪽이 아래라, 처음에 `fillStart(); fillStop();`을 한 번 부른다.
- 연기는 옅은 원 일곱을 크기와 자리를 달리해 겹친 것이다(가운데가 같으면 동심원으로 보인다).
- `key()`의 답에 `* 1`을 하면 수가 되지 않는다. `keysRead`처럼 `if (key(…))`로 읽을 것.

## 시험

모두 `node test/이름.mjs out/r.ent …`. 그래픽 카드가 있어야 한다. 여럿을 함께 돌릴 때는 `PROFILE=이름`을 서로 다르게 준다(브라우저 프로필). 속도는 혼자, 빠른 코어에 묶어 잰다:
`cmd //c "start /b /wait /affinity FFF node test/speed.mjs out/r.ent"`.

맵은 환경 변수로 고른다: `MAPN=2 node test/lap.mjs …` (1 라구나 세카, 2 COTA, 3 레드불 링). `views.mjs`는 `--map 2`.

| 시험 | 보는 것 |
|---|---|
| `world.mjs [2,3,1]` | 게임이 만든 삼각형이 `ops.mjs`의 것과 같은지, 상자 나무가 옳은지, 맵을 차례로 바꿔도 남는 것이 없는지 |
| `cmp.mjs` | 같은 그림을 카드와 CPU로 그려 화소마다 견줌 (철망 가장자리에서 1~2 %까지는 정상) |
| `speed.mjs` | 광선 수마다 fps와 단계별 시간 |
| `inrace.mjs [차] [하늘]` | 차 6대의 진짜 레이스 중에 광선 수마다 fps와 한 프레임의 시간 (설명서의 표) |
| `views.mjs out.png "t0,0,1.6,0,-3,70;…"` | 아무 데서나 본 그림 (t: 길의 s,la,높이,돌림,숙임,화각) |
| `cams.mjs`, `move.mjs` | 차마다 안·앞유리 시점 / 움직이는 동안의 그림과 겹치기 전 그림 |
| `play.mjs [--ext] [--fresh]` | 게임 그대로: 제목, 신호등, 레이스, 시점마다. --ext 확장 폴더로, --fresh 셰이더 기억을 비우고 |
| `flow.mjs [menu\|drive]` | 모든 키, 멈춤, 도움말, 결승, 다시 제목. 두 부분은 `PROFILE`을 달리해 함께 돌릴 수 있다 |
| `crash.mjs [wall\|cars\|fall\|setting]` | 벽·차에 부딪힘, 떨어짐, 뒤집힘, 파손 설정 셋: 튕김, 떠오름, 없던 힘이 생기는지 |
| `dent.mjs [차]`, `mesh.mjs [차들]` | 찌그러뜨린 뒤 상자 나무가 옳은지, 고치면 그대로인지 / 차의 모양을 푼 것이 구운 것과 같은지 |
| `lap.mjs`, `race.mjs` | 자동 운전의 기록과 벗어남 / 레이스 한 판(추월, 부딪힘, 선 차) |
| `snd.mjs` | 차 소리를 받아 크기와 끊김을 봄 |
| `types.mjs` | 가속기가 수로 못 알아본 변수(글 리스트와 이름만 나와야 함) |
| `codec.mjs`, `cpu.mjs` | 압축을 풀면 그대로인지 / 카드 없이 도는지 |
| `dump.mjs`, `dbg.mjs`, `dbg2.mjs`+`ways.mjs`, `fxc.py`, `fxcvar.py` | 셰이더가 이상할 때: 브라우저가 컴파일하는 글, 카드 안의 변수, 글을 바꿔 돌리기, 같은 컴파일러를 밖에서 |

사이트와 tessvm은 유리 도시의 것을 쓴다: `node ../glasscity/test/site.mjs "../../광선 서킷 v0.3.ent"`, `node ../glasscity/test/tess.mjs …`.
