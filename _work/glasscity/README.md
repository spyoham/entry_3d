# 유리 도시 — 만드는 곳

광선으로 그린 도시에서 차를 몰고 일을 맡는 게임. 엔트리 가속기(`_work/accel`, 확장은 `엔트리 가속기/`)에서만 돈다. 결과물은 저장소 루트의 `유리 도시 v0.2.ent`, 설명서는 `유리 도시 v0.2 설명서.md`(v0.1의 것도 루트에 남아 있다). 그리는 부분은 `_work/rt2/`(레이트레이서 v2.0)에서 복사해 와서 고친 것이고, 그 뒤로는 따로 간다.

## 만들기

```
node build.mjs                    # 루트의 유리 도시 v0.2.ent (판 번호는 build.mjs의 VERSION)
node build.mjs out/city.ent       # 시험용 (시험들이 기본으로 여는 파일)
node build.mjs --lint             # 함수마다 쓰는 전역 변수: 매크로 안의 이름이 전역과 겹쳐 조용히 덮어쓰는 것을 찾는다
node build.mjs out/walk.ent --tie; node build.mjs out/brute.ent --brute --tie    # test/brute.mjs용
```

`out/`, `test/shots/`, `.pack/`는 다시 만들 수 있어서 깃에 넣지 않는다. `pic/`은 설명서의 그림이다.

## 파일

| 파일 | 내용 |
|---|---|
| `build.mjs` | 소스 + 메시 리스트 + 색 바꾸기 표를 묶어 `.ent`로. 버전, 작품 속도(30), 글상자들(`tip`, `hudA1` …), `main` |
| `mesh.mjs` | 삼각형 물체 25가지(스포츠카는 `assets/sportsCar.obj`, 나머지 차·사람·자전거·오토바이·헬리콥터·굴착기·낙하산·빛기둥·불꽃은 코드로)와 그 BVH를 리스트로. 삼각형마다 "종류"(칠, 유리, 타이어, 전조등, 경광등 …) |
| `src/scene.js` | 상수, 도시 만들기, 격자(`gridBuild`), 움직이는 물체를 칸에 넣기(`instBucket`) |
| `src/trace.js` | `trace`(가장 가까운 것), `occl`(가리는 것이 있는지). 격자 걷기 `M_WALK`, 모두 검사 `M_BRUTE` |
| `src/shade.js` | 닿은 곳의 겉면(`surf`: 길·보도·외벽·차), 하늘, 가로등·전조등, 광선 하나의 빛(`radiance`), 이웃 화소에게서 물려받기(`M_HSUN`, `M_HMIR`) |
| `src/site.js` | 쓰는 자리(`addUse`: 계산대·승강기·침대 …), 유리 조각, 따로 지은 곳(편의점, 총포사와 사격장, 로비, 내 집), 공사장(`genSite`), 길가의 물건(`genStreet`) |
| `src/rooms.js` | 도시의 보통 건물 1층에 만드는 방(`planIn` → `hollow` → `shopRoom`: 편의점·식당·카페·옷가게·약국·총포사·오락실·로비) |
| `src/world.js` | 각도, 건물과 부딪치기(`hitWorld`), 길가의 아무 자리(`rndKerb`), 빛기둥(`bkSet`) |
| `src/cars.js` | 차의 종류와 움직임(`carStep`), 차끼리·건물과 부딪치기, 교통과 경찰의 운전(`aiPlan`, `aiDrive`), 세워 둔 차 |
| `src/people.js` | 걷는 사람, 플레이어의 걷기·타기·내리기·운전 |
| `src/heli.js` | 헬리콥터(나는 법, 회전 날개, 헬기 택시) |
| `src/guns.js` | 총 세 가지와 주먹, 조준, 경찰의 총, 총포사 |
| `src/use.js` | F로 쓰는 것(계산대마다 하는 일, 승강기, 잠, 사격장), 계산대 털기, 유리 조각 |
| `src/fx.js` | 차의 불과 폭발(`burnStep`, `boom`), 경찰 헬기(`phStep`) |
| `src/jobs.js` | 돈, 수배(`heatStep`), 일 다섯 가지(`msStart`, `msStep`), 정비소, 붙잡힘·병원 |
| `src/hud.js` | 글줄, 작은 지도(`miniDraw`), 큰 지도(`mapDraw`), 도움말 |
| `src/render.js` | 게임의 그림(`moveStart`, `moveWork`: 세 단계), 비(`rainDraw`), 사진 모드의 그림(`stillWork`) |
| `src/main.js` | 빛(`setLight`), 날씨(`weatherStep`), 한 프레임(`gameStep`), 카메라(`camSet`), 키, 글상자 스크립트 |
| `ejs.mjs`, `inline.mjs`, `pack.mjs`, `paged.mjs` | JS 부분집합 → 엔트리 블록(다른 작품의 것을 복사) |

## 고친 뒤 돌릴 것

```
node build.mjs out/city.ent
node build.mjs --lint | less      # 뜻하지 않은 전역 쓰기가 없는지
node test/smoke.mjs               # 시작이 되는지
node test/play.mjs                # 대본대로: 걷기·운전·교통·경찰·일·정비소·지도·하루·날씨 (1분 남짓; --only walk,jobs)
node test/play2.mjs               # 가게·계단·뛰기·낙하산·헤엄·총·사격장·두 바퀴·헬리콥터·유리 조각
node test/play3.mjs               # 방 137곳의 문, 계산대마다 F, 로비의 승강기, 계산대 털기, 주먹, 불과 폭발, 경찰 헬기
node test/rooms.mjs               # 방을 종류마다 하나씩 밖과 안에서 찍음(test/shots/room_*)
node test/speed.mjs               # 실제 시계로: 장면마다 그림 크기, 화소당 광선, 가장 긴 프레임 (--set qual=1 … 3: 화질 단계)
node test/types.mjs out/city.ent  # 가속기가 수로 못 알아본 것 ($SCREEN과 글 변수·이름 리스트만 나와야 함)
node test/sizes.mjs out/city.ent  # 시작할 때 5,000칸을 넘는 리스트가 없는지
node build.mjs out/walk.ent --tie; node build.mjs out/brute.ent --brute --tie; node test/brute.mjs    # 격자와 모두 검사의 그림이 같은지
node test/web.mjs                 # 실제 재생 화면(Chromium). --ext 확장 폴더의 재생기, --mode entry 엔트리 연산
```

그림 보기: `node test/shot.mjs --only street,plaza --samples 16 --hour 18 --wet 1 --cloud 1 --tag _x`(사진 모드의 그림), 게임 화면은 `test/speed.mjs`와 `test/web.mjs`가 `test/shots/`에 남긴다.

어디서 시간이 드는지: `node --cpu-prof --cpu-prof-dir=out/prof test/speed.mjs --secs 5` 뒤 `node test/prof.mjs out/prof`(함수별), `node test/proflines.mjs out/prof f18`(그 함수의 줄별). 손잡이를 바꿔 재기: `node test/speed.mjs --set userD=0,nearC=60`.

시험이 쓰는 손잡이(작품 안의 변수): `lvFix`(그림 크기 고정, 16×9의 배수), `tFix`(시계 멈춤), `wxFix`(날씨 멈춤) + `cloud`·`rain`·`wet`, `todH`, `redo`·`stMax`(사진 모드), `gTMin`·`gFar`·`nearC`·`hTol`(그림의 문턱값).

## 구조에서 알아 둘 것

- **한 프레임**: `main`의 반복 한 바퀴. 그림이 끝난 프레임에 세상을 한 걸음 움직이고(`gameStep`), 카메라를 놓고, 새 그림을 시작한다. 그림은 `moveWork(now + FRAME)`가 초시계로 끊어 가며 그린다. 걸린 시간으로 다음 그림의 크기(`lv`)를 맞춘다.
- **그림의 세 단계**(`render.js`): ① 4×4마다 한 화소는 모두 계산 ② 2×2의 나머지 화소는 주 광선만 쏘고, 해가 닿는지와 거울에 비친 빛은 둘레의 ① 화소가 같은 물체이고 서로 같으면 물려받음 ③ 사이 화소는 이웃이 같은 물체·비슷한 색이면 평균, 아니면 ②처럼. 화소마다 남기는 것: 색(`MVR…`), 물체(`MVI`), 해(`MSV`), 거울 빛(`MRW`, `MRR…`).
- **자기 차는 카메라를 가리지 않는다**: `camSet`이 `MBI[i] = rayN + 1`로 표시해 다음 `trace` 한 번만 건너뛰게 한다.
- **반사 광선의 길이는 1이어야 한다**: 유리창의 기울기·젖은 길의 물결로 법선이 1이 아니게 되므로 반사 방향을 정규화한다. 안 하면 공의 교차 식이 먼 곳에서 가짜로 맞는다(`test/brute.mjs`가 잡아냄).
- **빈 글줄**: 글 변수의 처음 값은 0이다. 글상자는 `t == '' || t == 0`일 때 숨는다.
- **화질**(`qual` 0 ~ 3): 그림 한 장에 프레임 1·2·4·8개(`QFR`). 그림이 느려도 세상이 제 속도로 가도록 `main`이 걸음을 35 ms 조각으로 쪼개 `gameStep`을 여러 번 부른다. 한 번 눌린 키는 첫 조각에만 준다.
- **들어가는 방**: 건물 상자를 `hollow`가 "4.6 m 위의 상자 + 둘레의 상자 + 방"으로 쪼갠다. 도시를 만드는 `rnd()`의 순서는 건드리지 않고 방은 따로 섞은 수(`qh`)로 정한다(방을 고쳐도 도시가 안 바뀜). 방 안의 좌표는 `opt(u, v)`(u 문이 난 벽을 따라, v 안쪽으로).
- **남는 물체 자리**(`I_XT0 + k`): 1 낙하산, 2 3 회전 날개, 4 5 경찰 헬기와 날개, 6 7 불꽃, 8 폭발.
- **차·사람의 번호**: 차 1 ~ `NCAR`(세워 둔 차, 교통, 경찰, 일의 차 둘), 사람, 플레이어(`I_PLAYER`), 빛기둥(`I_BK0 + k`).
