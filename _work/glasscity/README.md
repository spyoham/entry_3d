# 유리 도시 — 만드는 곳

광선으로 그린 도시에서 차를 몰고 일을 맡는 게임. 엔트리 가속기(`_work/accel`, 확장은 `엔트리 가속기/`)에서만 돈다. 결과물은 저장소 루트의 `유리 도시 v0.5.ent`, 설명서는 `유리 도시 v0.5 설명서.md`(v0.1 ~ v0.4의 것도 루트에 남아 있다). 그리는 부분은 `_work/rt2/`(레이트레이서 v2.0)에서 복사해 와서 고친 것이고, 그 뒤로는 따로 간다.

## 만들기

```
node build.mjs                    # 루트의 유리 도시 v0.5.ent (판 번호는 build.mjs의 VERSION)
node build.mjs out/city.ent       # 시험용 (시험들이 기본으로 여는 파일)
node build.mjs --lint             # 함수마다 쓰는 전역 변수: 매크로 안의 이름이 전역과 겹쳐 조용히 덮어쓰는 것을 찾는다
node build.mjs out/walk.ent --tie; node build.mjs out/brute.ent --brute --tie    # test/brute.mjs용
```

`out/`, `test/shots/`, `.pack/`는 다시 만들 수 있어서 깃에 넣지 않는다. `pic/`은 설명서의 그림이다.

빌드가 끝에 찍는 수 가운데 `json`은 파일 속 project.json의 크기, `full`은 편집기가 저장할 때 보내는 크기(블록마다 기본값을 다시 붙인 것)의 어림이다. **사이트는 약 16.1 MB를 넘는 작품을 받지 않는다**(불러오기는 500 → "앗! 업로드에 실패했어요", 저장은 "값이 너무 많아"). `json`이 `JSON_MAX`(15.5 MB)를 넘으면 빌드가 멈춘다. `full`도 15.5 MB 아래로 두어야 줄여 저장하는 확장 없이 저장된다 - 아래 "작품의 크기".

## 파일

| 파일 | 내용 |
|---|---|
| `build.mjs` | 소스 + 메시 리스트 + 색 바꾸기 표를 묶어 `.ent`로. 버전, 작품 속도(60), 글상자들(`tip`, `hudA1` …), `main` |
| `mesh.mjs` | 삼각형 물체 61가지(스포츠카는 `assets/sportsCar.obj`, 나머지 차·사람·자전거·오토바이·헬리콥터·굴착기·낙하산·빛기둥·불꽃·드론·야자수의 잎은 코드로; v0.4에서 비행기·보트·지프·경주차·팔다리·길가의 물건이 늘었다; 긴 리스트는 묶여 있어 5,000칸 한도와 무관)와 그 BVH를 리스트로. 삼각형마다 "종류"(칠, 유리, 타이어, 전조등, 경광등 …) |
| `squeeze.mjs` | 긴 숫자 리스트와 이름표를 더 작게 묶기: 앞에 나온 것을 가리키고(LZ) 남은 것을 확률로 적는다(range coder). 작품 안의 풀이는 `main`의 맨 앞에서 한 번 |
| `bake.mjs` | 세상을 빌드할 때 짓는다: `genAll()`(gen/all.js)을 Node에서 돌려 바뀐 리스트와 변수만 작품에 넣고, 그 뒤로 안 불리는 함수(도시를 만드는 코드 모두)는 뺀다 |
| `gen/all.js`, `gen/east.js`, `gen/land.js`, `gen/places.js` | 빌드할 때만 도는 보통의 JS: 순서와 길의 칸(`RGN`·`RGI`) / 도시 동쪽(주택·공장·마트·운동장) / 땅의 높이(`HTV`)·길·나무 / 공항·항구·묘기 공원·경주장·농장·산·섬 |
| `src/phys.js` | **물리 엔진**: 상자와 공인 강체, 바퀴, 헬기·비행기·보트의 힘, 닿은 점과 그 풀이(`solve`) |
| `src/things.js` | 부딪치면 빠지는 물건(`free`), 쓰러지는 사람(`ragNew`·`ragStep`), 폭발, 집어 던지기, 탈것 부르기, 점프 보너스 |
| `src/wild.js` | 도시 밖: 경주의 상대(`aiRace`), 시골길의 교통(`landSpawn`·`aiLand`), 일 네 가지(묘기 대회·서킷·하늘길·섬 바퀴) |
| `src/god.js` | **신 모드**: 날기(`flyStep`), 벼락·들어 던지기·로켓(`godStep`), 충격파, 순간 이동(`godJump`·`godPut`) |
| `src/map.js` | **큰 지도**: 그리기(`mapShow`: 먼저 거칠게, 그다음 광선으로 찾은 색 `mapFine`), 확대·옮기기·찍기(`mapStep`), 목표와 길 찾기(`navSet`·`navPath`: 8 m 칸의 너비 우선), `tgtStep` |
| `src/scene.js` | 상수, 도시 만들기, 격자(`gridBuild`), 움직이는 물체를 칸에 넣기(`instBucket`) |
| `src/trace.js` | `trace`(가장 가까운 것), `occl`(가리는 것이 있는지). 격자 걷기 `M_WALK`, 모두 검사 `M_BRUTE` |
| `src/shade.js` | 닿은 곳의 겉면(`surf`: 길·보도·외벽·차), 하늘, 가로등·전조등, 광선 하나의 빛(`radiance`), 이웃 화소에게서 물려받기(`M_HSUN`, `M_HMIR`) |
| `src/site.js` | 쓰는 자리(`addUse`: 계산대·승강기·침대 …), 유리 조각, 따로 지은 곳(편의점, 총포사와 사격장, 로비, 내 집), 공사장(`genSite`), 길가의 물건(`genStreet`) |
| `src/floors.js` | 로비가 있는 집의 여러 층: 승강기의 차림(`liftOpen`, `liftMove`, `liftGo`), 들어선 층 하나를 빈자리에 만들기(`floorMake`, `floorClear`, `floorStep`), 층의 종류(`flFit`), 계단(`flStairs`) |
| `src/roads.js` | 길의 높이(`M_ROADY`, `roadY`), 대로의 화단, 운하의 다리(`bridge`), 고가도로(`flyover`) |
| `src/beach.js` | 해변: 물가의 선(`M_SHORE`), 야자수·매점·파라솔·망루·부두·등대·뗏목·방파제(`genBeach`) |
| `src/rooms.js` | 도시의 보통 건물 1층에 만드는 방(`planIn` → `hollow` → `shopRoom`: 편의점·식당·카페·옷가게·약국·총포사·오락실·로비) |
| `src/world.js` | 각도, 건물과 부딪치기(`hitWorld`), 길가의 아무 자리(`rndKerb`), 빛기둥(`bkSet`) |
| `src/cars.js` | 차의 종류와 움직임(`carStep`), 차끼리·건물과 부딪치기, 교통과 경찰의 운전(`aiPlan`, `aiDrive`), 세워 둔 차 |
| `src/people.js` | 걷는 사람, 플레이어의 걷기·타기·내리기·운전 |
| `src/heli.js` | 헬리콥터(나는 법, 회전 날개, 헬기 택시) |
| `src/guns.js` | 총 네 가지와 주먹, 조준, 저격총의 조준경·흔들림·날아가는 총알(`bulFire`, `bulStep`, `scAim`, `scopeDraw`), 경찰의 총, 총포사 |
| `src/use.js` | F로 쓰는 것(계산대마다 하는 일, 승강기, 잠, 사격장), 계산대 털기, 유리 조각, 드론 격추 의뢰(`snStart`, `drStep`, `droneHit`) |
| `src/fx.js` | 차의 불과 폭발(`burnStep`, `boom`), 경찰 헬기(`phStep`) |
| `src/jobs.js` | 돈, 수배(`heatStep`), 일 다섯 가지(`msStart`, `msStep`), 정비소, 붙잡힘·병원 |
| `src/hud.js` | 글줄, 작은 지도(`miniDraw`), 도움말 |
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
node test/play3.mjs               # 방 129곳의 문, 계산대마다 F, 로비의 승강기(옥상 왕복), 계산대 털기, 주먹, 불과 폭발, 경찰 헬기
node test/play4.mjs               # v0.3: 저격총과 드론, 층(승강기 차림·계단), 도로(다리·고가·3분 교통), 해변 (--only sniper,drones,floors,roads,beach)
node test/phys.mjs                # v0.4: 물리 - 서기·주행·벽·차끼리·점프·물건·비행·물·경주·쓰러지기·교통 (--only leap,race; -v)
node test/play5.mjs               # v0.5: 신 모드, 지도의 확대·목표·길, 비행 속도, 사진 카메라 (--only zoom,target,god,godcar,flight,photo)
node test/truth.mjs               # 물려받은 그림이 모두 새로 쏜 그림과 얼마나 다른지 (서기·돌기·운전·비·비행)
node test/rooms.mjs               # 방을 종류마다 하나씩 밖과 안에서 찍음(test/shots/room_*)
node test/speed.mjs               # 실제 시계로: 장면마다 그림 크기, 화소당 광선, 가장 긴 프레임 (--set qual=1 … 3: 화질 단계; --only farm,beach: 장면 고르기; --threads 12: 여러 스레드. 서로 느려지게 하니 하나씩, 아래 "속도를 잴 때"처럼)
node test/bench.mjs --browser     # 정해진 그림을 정해진 크기로: 장면마다 한 프레임의 ms와 그림의 해시 (--src 옛가속기,../accel: 가속기 둘을 견줌, --rounds 2)
node test/types.mjs out/city.ent  # 가속기가 수로 못 알아본 것 ($SCREEN과 글 변수·이름 리스트만 나와야 함)
node test/sizes.mjs out/city.ent  # 시작할 때 5,000칸을 넘는 리스트가 없는지, 묶어 둔 리스트가 시작한 뒤 빌드의 수와 같은지
node build.mjs out/walk.ent --tie; node build.mjs out/brute.ent --brute --tie; node test/brute.mjs    # 격자와 모두 검사의 그림이 같은지 (--views 1,2: 나눠서 함께)
node test/web.mjs                 # 실제 재생 화면(Chromium). --ext 확장 폴더의 재생기, --mode entry 엔트리 연산
node test/site.mjs                # 실제 엔트리 사이트(로그인 없이, 저장 안 함): 불러오기 주소가 파일을 받는지, 편집기에 넣었다 꺼낸 블록이 같은지, 저장할 때 보낼 크기
node test/pics5.mjs               # v0.5 설명서의 그림(게임 화면 960×540)을 pic/에 (--only map,bolt --out test/shots)
node test/pics4.mjs               # v0.4 설명서의 그림(사진 모드)을 pic/에 (--only leap,race --out test/shots)
node test/pics3.mjs               # v0.3 설명서의 그림(게임 화면 960×540)을 pic/에 다시 만듦 (--only beach,pier --out test/shots)
```

그림 보기: `node test/_pic.mjs 이름 x y z yaw pitch [시각] [크기]`(사진 모드의 카메라를 아무 데나 놓고 한 장, `test/shots/이름.png`), `node test/shot.mjs --only street,plaza --samples 16 --hour 18 --wet 1 --cloud 1 --tag _x`(사진 모드의 그림), 게임 화면은 `test/speed.mjs`와 `test/web.mjs`가 `test/shots/`에 남긴다.

어디서 시간이 드는지: `node --cpu-prof --cpu-prof-dir=out/prof test/speed.mjs --secs 5` 뒤 `node test/prof.mjs out/prof`(함수별), `node test/proflines.mjs out/prof f18`(그 함수의 줄별). 손잡이를 바꿔 재기: `node test/speed.mjs --set userD=0,nearC=60`.

시험이 쓰는 손잡이(작품 안의 변수): `lvFix`(그림 크기 고정, 16×9의 배수), `tFix`(시계 멈춤), `wxFix`(날씨 멈춤) + `cloud`·`rain`·`wet`, `todH`, `redo`·`stMax`(사진 모드), `gTMin`·`gFar`·`nearC`·`hTol`(그림의 문턱값), `FRAME`(그림 한 장에 쓰는 초), `gStp`(칸의 간격 고정), `refM`(1이면 물려받지 않음: `truth.mjs`의 기준 그림).

play·phys 시험은 `bash test/par.sh play:walk play2:heli phys:leap …`로 부분을 나눠 함께 돌리면 1분쯤에 끝난다(부분끼리 기대지 않는다). 빌드도 여럿을 함께 돌려도 된다(`.pack/` 안에 저마다의 폴더를 쓴다. 전에는 한 폴더를 같이 써서, 동시에 돌리면 하나가 조용히 실패하고 **옛 파일이 남아** 엉뚱한 비교를 했다).

### 속도를 잴 때

2026-12-23에 이것을 게임의 문제로 잘못 짚었다. i5-13600KF처럼 **빠른 코어와 절전 코어가 섞인 컴퓨터**에서는, 앞에서 다른 프로그램을 쓰면 윈도우가 터미널에서 도는 시험을 도중에 절전 코어로 옮길 수 있다. 그러면 그림 한 장이 34 → 66 ms가 되고 그림의 폭이 절반이 되어, 게임에 성능 문제가 있는 것처럼 보인다. 빠른 코어(논리 번호 0 ~ 11)에 묶어서 잰다.

```
cmd //c "start /b /wait /affinity FFF node test/speed.mjs out/city.ent --threads 12"      # Git Bash에서
```

값이 뚝 떨어지면 먼저 게임과 상관없는 계산을 같은 때에 재 본다(그것도 25% 느려졌으면 코어가 바뀐 것). 두 판은 번갈아 두 번 넘게 재서 견준다.

## v0.5에서 달라진 것

- **1초에 60장**(`SPEED` 60). 그림 한 장에 `FRAME` 12.8 ms. 화질 `qual` 0 ~ 3은 프레임 1·2·4·8개 그대로라 60·30·15·8장이 된다.
- **앞 그림에서 물려받기**(`render.js`의 `moveRowB`): 칸의 모서리(`gSt` 4, 큰 그림에서는 6)만 광선을 쏘고, 나머지는 앞 그림의 자리로 되짚어 가서 같은 물체·비슷한 거리이면 그 색을 쓴다. 오래된 색은 버리는데, 한꺼번에 버리면 그림마다 값이 8/11 ms로 들쭉날쭉해져서 줄마다 나눠 버린다(`lfD`).
- **`lfD`처럼 줄마다 다른 전역은 줄의 맨 앞에서 정한다.** 안 그러면 가속기의 스레드끼리 서로 읽은 것이 되어 다시 한다.
- **그림의 크기는 꼭 필요할 때만 바꾼다**(`main.js`의 `sizeNext`). 크기가 바뀌면 물려받을 것이 없다. 전에는 1초에 24번 바뀌고 있었다.
- **`trim`**(`build.mjs`): 읽기만 하는 매개변수의 사본(`let x = ax * 1`)을 없애고, 안 쓰는 이름을 지우고, `a < b && a > 0 - b`를 `Math.abs`로 바꾼다. **단 합과 돌려주는 값의 `* 1`은 남긴다**: 모두 지웠더니 가속기가 수인지 알지 못해 10 ~ 20배 느려졌다.
- 휠의 부호: `$SCROLL_Y`는 **양수가 위로(가까이)**다. 짧게 누른 키는 `on('key:NN', 'main', … keyHit(slot))`로만 잡힌다(새 키를 넣으면 이것도 넣을 것).
- 지도의 길 찾기는 비스듬한 걸음의 값을 2로 쳐서 지그재그를 막고, 섬의 다리(z 1640, x 680 ~ 1024)는 따로 이어 준다.

## v0.4에서 달라진 것

- **세상은 빌드할 때 짓는다**(`bake.mjs`). 작품에는 결과(물체 18,923개의 리스트, 땅의 높이 289×289, 길 토막)만 글자로 묶여 들어가고, 땅의 칸마다의 물체(`PT` 8, 삼각형 둘)와 격자는 시작할 때 만든다(0.6 ~ 0.9초). 수의 자릿수는 `bake.mjs`의 `STEPS`(높이 2 mm, 땅 위의 자리 1 cm), 메시는 0.2 mm. 줄이면 글자 하나씩이 준다.
- **넓이**: `WORLD` 2304(칸 8 m, 큰 칸 32 m). 시가지는 x 0 ~ 1552, z 0 ~ 976이고(`M_TOWN`) 그 밖은 땅이다. 땅의 높이는 `landY`·`gndY`, 무엇이든 딛는 높이는 `floorAt`.
- **번호**: 차 1 ~ 133(세워 둔 64, 교통 40, 경찰 6, 특별한 탈것 19 = 헬기 2·두 바퀴 3·비행기 2·보트 4·지프 4·경주차 4, 부른 것 2, 일의 차 2), 사람 24, 플레이어 158, 남는 자리 171 ~ 191, **빠진 물건 40자리**(`I_PR0` = 191), 쓰러진 사람의 팔다리 40, 세상 자신이 272(`WB`: 움직이지 않는 몸).
- **물리는 가까운 것만**: 플레이어에게서 `PHR`(78 m) 안의 차와 빠진 물건이 몸이 된다(`BON`: 0 아님, 1 깨어 있음, 2 잠, 3 손에 듦). 먼 차는 전처럼 식으로 움직인다(`carStep`의 `BON[c] == 0` 갈래). 한 걸음을 11 ms로 쪼개고 닿은 점은 여덟 번 돌려 푼다.
- **시골길의 교통**: 도시 밖에서는 교통의 차 40대 가운데 14대가 포장도로(`RSK` 1)의 토막을 따라간다(`VDR` 4 앞으로, 5 거꾸로, `VNI` 토막의 번호).
- **그리는 값은 하나로**: `trace`와 `occl`을 `cast(o, d, tmax, any)` 하나로, 셰이더의 알갱이 무늬 여섯 곳을 `grain`으로, 물체의 바탕색 아홉 곳을 맨 앞 한 줄로. 앞뒤의 그림이 열두 곳에서 화소 하나 다르지 않다.
- 운전자가 보이는 탈것(오토바이·자전거·지프·보트)은 탄 모양의 메시를 따로 둔다(`TYM2`).

## 작품의 크기

v0.5: project.json 4.34 MB, 저장할 때 15.50 MB로 어림(실제 편집기에서 **15.38 MB**). v0.4도 15.39 MB였다. 신 모드와 지도의 자리는 `trim`, `squeeze.mjs`, 전역의 `+=`를 "변수에 더하기" 블록으로 바꾸기(`changeGlobals`)로 벌었다. 남은 것이 거의 없으니, 다음 판에 무엇을 더하려면 또 먼저 줄여야 한다.


v0.3을 처음 냈을 때 project.json이 19.6 MB(블록 72,851개)여서 사이트의 불러오기가 실패했다(v0.2는 15.49 MB로 우연히 한도 바로 아래였다). 지금은 파일 4.2 MB, 편집기가 저장할 때 보내는 크기 15.15 MB(`test/site.mjs`가 실제 편집기에서 잰 값; 빌드의 `full`은 0.1 MB쯤 크게 어림한다). 셋으로 줄였다.

- **블록의 기본값을 파일에 쓰지 않는다**(`pack.mjs` `slimScripts`; `SLIM=0`이면 다 씀). 엔트리는 빠진 값을 열 때 채운다. 블록의 id도 뺀다. 함수 지역 변수 블록(get/set_func_variable)만 id를 남기고 1 ~ 3자로 다시 붙인다(편집기가 그 id로 함수를 찾고, 편집기가 새로 주는 id는 늘 4자라 겹치지 않는다). 규칙은 `_work/vox/legacy.mjs`·`slim-ext`와 같다. 리스트 항목의 id도 뺀다(15자씩). 19.6 → 5.6 MB. 단 편집기는 저장할 때 기본값을 다시 붙이므로 **저장 크기는 이것으로 줄지 않는다**.
- **여러 번 붙던 매크로를 함수로**: `M_NOISE`(46곳) → `noise`, `M_HASH`(35곳) → `hash`, `M_LINE`(27곳) → `lineDraw`, `M_SKY`(3곳) → `sky`(결과는 `skOR skOG skOB`), `M_ROADY`(4곳) → `roadY`. 매크로 이름은 함수를 부르는 한 줄로 남겼다. 블록 72,851 → 63,413개. 가속기는 기다림 없는 함수를 보통의 JavaScript 함수로 만들어서 느려지지 않았고, `surf`가 작아져(만든 JavaScript 176,000 → 121,000자) 그림이 0 ~ 12% 커졌다. **매개변수는 `x = ax * 1`로 받아 쓴다**: 매개변수에 바로 `+`를 하면 가속기가 수인지 알 수 없어 느린 길(`h_plusB`)로 가고, 그 값이 들어간 리스트까지 "수가 아님"이 된다(`test/types.mjs`로 본다).
- **긴 숫자 리스트는 글자로 묶는다**(`build.mjs` `packLists`; `NOPACK=1`이면 안 묶음): 64칸 넘는 숫자 리스트(메시 22개와 밝기 표)는 비워 두고, 수를 (소수면 백만 배 한) 정수 − 최솟값의 64진 고정폭 글자로 `PKS`에 둔다. `main`이 맨 먼저 `unpackLists()`로 푼다. 빌드가 모든 칸이 원래 수로 돌아오는지 보고, `test/sizes.mjs`가 푼 리스트를 빌드의 수와 견준다.

어디가 큰지는 함수별 블록 수로 본다(모두 64,112개. 가장 큰 것: `surf` 8,600, `radiance` 2,600, `genShops` 2,100, `trace`·`occl` 2,050씩). 아직 두 번 붙는 큰 매크로는 `M_WALK`(`trace`와 `occl`, 2,200마디씩)와 `M_ROAD`(`surf`에 두 번)다. `surf`의 무늬 매크로들은 `surf`의 지역 변수를 함께 쓰기 때문에 함수로 바꾸려면 값을 전역으로 넘겨야 한다.

## 구조에서 알아 둘 것

- **한 프레임**: `main`의 반복 한 바퀴. 그림이 끝난 프레임에 세상을 한 걸음 움직이고(`gameStep`), 카메라를 놓고, 새 그림을 시작한다. 그림은 `moveWork(now + FRAME)`가 초시계로 끊어 가며 그린다. 걸린 시간으로 다음 그림의 크기(`lv`)를 맞춘다.
- **그림의 세 단계**(`render.js`): ① 4×4마다 한 화소는 모두 계산 ② 2×2의 나머지 화소는 주 광선만 쏘고, 해가 닿는지와 거울에 비친 빛은 둘레의 ① 화소가 같은 물체이고 서로 같으면 물려받음 ③ 사이 화소는 이웃이 같은 물체·비슷한 색이면 평균, 아니면 ②처럼. 화소마다 남기는 것: 색(`MVR…`), 물체(`MVI`), 해(`MSV`), 거울 빛(`MRW`, `MRR…`).
- **자기 차는 카메라를 가리지 않는다**: `camSet`이 `MBI[i] = rayN + 1`로 표시해 다음 `trace` 한 번만 건너뛰게 한다.
- **반사 광선의 길이는 1이어야 한다**: 유리창의 기울기·젖은 길의 물결로 법선이 1이 아니게 되므로 반사 방향을 정규화한다. 안 하면 공의 교차 식이 먼 곳에서 가짜로 맞는다(`test/brute.mjs`가 잡아냄).
- **빈 글줄**: 글 변수의 처음 값은 0이다. 글상자는 `t == '' || t == 0`일 때 숨는다.
- **화질**(`qual` 0 ~ 3): 그림 한 장에 프레임 1·2·4·8개(`QFR`). 그림이 느려도 세상이 제 속도로 가도록 `main`이 걸음을 35 ms 조각으로 쪼개 `gameStep`을 여러 번 부른다. 한 번 눌린 키는 첫 조각에만 준다.
- **들어가는 방**: 건물 상자를 `hollow`가 "4.6 m 위의 상자 + 둘레의 상자 + 방"으로 쪼갠다. 도시를 만드는 `rnd()`의 순서는 건드리지 않고 방은 따로 섞은 수(`qh`)로 정한다(방을 고쳐도 도시가 안 바뀜). 방 안의 좌표는 `opt(u, v)`(u 문이 난 벽을 따라, v 안쪽으로).
- **남는 물체 자리**(`I_XT0 + k`, `NXT = 22`): 1 낙하산, 2 3 회전 날개, 4 5 경찰 헬기와 날개, 6 7 불꽃, 8 폭발, 9 ~ 14 드론, 15 16 층에 있는 사람, 22 벼락(`XT_BOLT`).
- **물체의 종류**(`PT`): 1 상자, 2 공, 3 기둥, 4 ~ 7 윗면이 기운 상자(+x, −x, +z, −z 쪽으로 높아짐; 낮은 끝의 높이는 `PSD`). `addWedge`로 넣는다. `trace.js`의 `M_PRIM`, `shade.js`의 `surf`, `world.js`의 `hitWorld`·`floorAt`이 모두 안다.
- **층**(`floors.js`): 물체 리스트 끝의 빈자리 `NDYN = 120`개(`dyn0`)와 쓰는 자리 `NDU = 6`개를 돌려쓴다. `floorMake`가 층의 물체를 쓰고, 그 층이 걸치는 격자 칸의 목록만 새로 써서 `GS`·`GN`을 돌려놓으며, 자리를 차지하던 건물 상자는 땅 밑으로 치운다. `floorClear`가 되돌린다. 층은 플레이어가 차에 타거나 30 m 넘게 멀어지거나 높이가 6 m 넘게 달라지면 지워진다.
- **길의 종류**(`scene.js`의 `LCX`·`LCZ`: 선마다 0 보통, 1 대로, 2 골목; 반폭 `HWX`·`HWZ`, 가로등의 자리 `LPX`·`LPZ`): 길바닥의 식(`M_GROUND`, `M_ROAD`), 신호등, 길가의 물건, 세워 둔 차(`rndKerb`), 교통(`aiDrive`의 차로·속도·정지선), 작은 지도가 모두 이것을 읽는다. 상수 8(반폭)을 새로 쓰지 말 것.
- **길의 높이**(`M_ROADY`): 다리의 솟은 곳과 고가도로. 교통의 차와 걷는 사람은 이 식으로, 플레이어의 차는 `floorAt`으로 높이를 얻는다. `carWorld`는 충돌 원마다 그 밑의 높이를 쓴다.
- **해변**(`BTY` 8, 남쪽 줄의 블록 2 ~ 7): 길바닥 식의 `M_BEACH`가 그리고, `floorAt`이 물가(`M_SHORE`)에서부터 깊어지는 바닥을 준다. 걷는 사람과 교통은 들어가지 않는다(`pedGoal`의 모퉁이, `rndKerb`, `trafSpawn`).
- **차·사람의 번호**: 차 1 ~ `NCAR`(세워 둔 차, 교통, 경찰, 일의 차 둘), 사람, 플레이어(`I_PLAYER`), 빛기둥(`I_BK0 + k`).
