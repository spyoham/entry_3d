# 엔트리 새 실행 엔진 (entryjs PR #3160) 조사

2026-12-18에 entryjs `develop`에 합쳐진 스크립트 컴파일러를 지금 사이트의 엔진과 나란히 돌려 잰 작업.
글은 `노하우 팁/새 엔진/`(글.txt, 사진, PDF, 게시판에 올리는 도우미 페이지), 글을 만드는 코드는 `article/`. 핵심 값은 `엔트리 최적화 위키/05 실측 교훈 모음.md` 18장에도 있다.

## 엔진 파일 받기 (직접 빌드하지 않음)

`.gitignore`에 있는 폴더들이라 새로 받으려면:

```bash
git clone --filter=blob:none --branch develop https://github.com/entrylabs/entryjs.git entryjs-pr
cd entryjs-pr
mkdir ../dist-release ../dist-develop
git -c core.autocrlf=false archive origin/build dist extern | tar -x -C ../dist-release          # 릴리스 4.0.26 = 사이트가 주는 파일
git -c core.autocrlf=false archive origin/dist/develop dist extern | tar -x -C ../dist-develop   # CI가 develop을 빌드한 것
cd ../npm    # PR 하나가 합쳐진 직후의 빌드들: npm의 @entrylabs/entry, 꼬리표 dev
for v in 4.0.27-dev.2 4.0.27-dev.6 4.0.27-dev.9 4.0.27-dev.10; do
  curl -s -o entry-$v.tgz https://registry.npmjs.org/@entrylabs/entry/-/entry-$v.tgz
  mkdir -p $v && tar -xzf entry-$v.tgz -C $v --strip-components=1 package/dist package/extern
done
```

| 설정 이름 | 엔진 | 뜻 |
|---|---|---|
| `release` | dist-release | 지금 사이트 (4.0.26, 2026-11-23) |
| `npm-dev.2` / `.6` / `.9` / `.10` | npm/4.0.27-dev.N | #3147 / #3149 / #3153 / #3156 이 합쳐진 직후 |
| `dev-turbo` | dist-develop | #3160 뒤, 기본 설정 (= 4.0.27-dev.12) |
| `dev-block` | dist-develop | `useTurboCompiler = false` |
| `dev-off` | dist-develop | 두 컴파일러 모두 끔 |
| `dev-fastmath` | dist-develop | 실험 옵션 `turboFastMath = true` (결과가 달라짐) |
| `dev-nofastcol` | dist-develop | `fastPixelCollision = false` |

사이트가 주는 파일과 릴리스 빌드가 같은지: `curl -s https://playentry.org/lib/entry-js/dist/entry.min.js | sha1sum` 과
`git cat-file -p origin/build:dist/entry.min.js | sha1sum` (2026-12-19에 둘 다 `29c1d867…`).

## 재는 법

모두 로컬 편집기(`entry-vibe-coding`, localhost:3000)를 화면 없는 Chromium으로 열고, `/lib/entry-js/(dist|extern)/` 요청을
고른 엔진 폴더로 돌려 준다(`lib.mjs`).

| 스크립트 | 하는 일 | 결과 |
|---|---|---|
| `runbench.mjs` | `_work/tips/bench.ent`(반복의 쉼, 숨은 쉼표, 숫자 함정)를 설정별로 | `out/bench.<설정>.json` |
| `bench3.mjs` | 블록 한 개의 값. 블록 20개 × 1만 바퀴, 빈 반복을 뺌, 7번 중 최소 | `out/bench3.<설정>.json` (us) |
| `macrun.mjs` | 곱하고 더하기 200만 번(`_work/accel/test/data/macbench.ent`) | `out/mac.json` (백만 번/초) |
| `works.mjs` | 실제 작품을 프레임에 묶인 시계로 N프레임, 두 설정의 마지막 상태를 견줌, 번역되는 스크립트 수 | `out/works.json` |
| `gen.mjs` | 본보기 스크립트의 블록 사진과 생성된 자바스크립트 | `out/gen.json`, `out/blk*.png` |
| `bench4.mjs` | 닿기·색깔 효과·도장 블록 하나의 값과 도장 1,500개 화면의 그리기 시간 (`--gpu`) | `out/bench4.<설정>.<방식>.json` |
| `bench5.mjs` | 값을 돌려주는 함수가 있는 스크립트와 없는 스크립트 | `out/bench5.<설정>.json` (us) |
| `bench6.mjs` | 복제본 30개가 색깔 효과를 바꾸는 장면, 닿기를 묻는 장면의 프레임 시간 (`--gpu`) | `out/bench6.<설정>.<방식>.json` |
| `coltest.mjs` | 닿기 판정 함수를 직접 불러 새 방식과 원래 방식을 견줌, 그림 네 가지 × 놓인 모양 다섯 가지 (`--gpu`) | `out/coltest[.gpu].json` |
| `gpu.mjs` | 브라우저가 그래픽 카드를 쓰는지, 픽셀 읽기가 얼마나 걸리는지 | 화면에 출력 |
| `article/build.mjs` | 글, 사진, PDF, 페이지, 올리기 도우미 | `노하우 팁/새 엔진/`, `article/index.html` |
| `article/boardcheck.mjs` | 게시판용 글과 제목을 엔트리 사이트의 금칙어·금지 문자 검사에 물어봄 | `out/boardcheck.json` |
| `article/rehearse.mjs` | 도우미 페이지를 글쓰기 칸의 로컬 사본(`article/writebox.mjs`)에 27번 붙여넣어 순서를 확인 (`plain`: 글자만) | 화면에 출력 |

```bash
node bench3.mjs release,npm-dev.2,npm-dev.6,npm-dev.9,npm-dev.10,dev-turbo
node macrun.mjs dev-turbo,dev-fastmath,dev-block,release --verbose
node works.mjs --frames 150 --timeout 420 "../../엔트리 복소함수 그래퍼 v2.1.1.ent"
node bench4.mjs release,npm-dev.10,dev-turbo --gpu
node bench5.mjs release,dev-block,dev-turbo
node coltest.mjs --gpu
node article/build.mjs          # --no-shots: 페이지와 글만, --look: 전체 화면 사진 article/look.png
node article/boardcheck.mjs && node article/build.mjs --no-shots    # 글을 고친 뒤: 사이트 검사, 도우미 페이지에 결과 표시
node article/rehearse.mjs && node article/rehearse.mjs plain
```

`article/`: `data.mjs`가 `out/*.json`을 읽고, `content.mjs`가 글(숫자는 모두 data에서 계산), `charts.mjs`가 SVG 그래프,
`build.mjs`가 페이지·게시판용 글·사진·PDF를 만든다. 측정을 다시 하면 `node article/build.mjs`만 다시 돌리면 된다.
`works.json`은 작품 15개를 한 번에 하나씩 돌려 모은 것이고, 레이트레이서는 지금 엔진이 150프레임을 못 끝내서
`works20.json`(20프레임)을 따로 둔다.

## 엔트리 게시판(노하우&팁)에 올리기

`노하우 팁/새 엔진/올리기 도우미.html`을 크롬에서 열고 "다음 것 복사"와 글쓰기 칸의 Ctrl+V를 27번 번갈아 한다(글 14조각, 사진 13장).
이렇게 된 까닭은 글쓰기 칸(네이버 SmartEditor ONE 2.20.0, 설정은 사이트 스크립트에서 읽음)의 동작이다. `article/board.mjs` 머리말에도 적었다.

- 붙여넣은 글과 서식은 편집기 서비스가 문단으로 바꾼다. 글에 섞인 그림(data: 주소)은 "허용되지 않는다"는 알림과 함께 버려진다.
  그래서 글과 그림을 한 번에 붙일 수 없다.
- 클립보드에 그림만 있으면 올려서 커서 뒤에 넣는다(한 번에 한 장, PNG·JPG, 1 MB까지. 사진 단추는 한 번에 두 장).
  크롬이 클립보드의 PNG를 다시 만들어서 파일이 원본의 1.4배쯤 된다(가장 큰 것이 319 KB).
- 글자만 붙이면 편집기가 주소를 링크로 바꾸는데, 주소 뒤의 글자를 그 줄 끝까지 링크에 넣는다. 그래서 게시판용 글은 주소를 따로 한 줄에 둔다.
- 서버는 금칙어나 금지 문자가 든 글을 거부한다. 금지 문자: µ × ÷ → · … — “ ” ① ■ 등(ASCII와 한글만 쓰면 안전).
  금칙어는 빈칸을 건너 이어 본다("손해이니 미리"에서 걸림. "번호로", "꺼져 있는"도 걸림).
  같은 검사가 로그인 없이 답한다: `POST /graphql/CHECK_PROHIBITED_WORD`, `prohibitedWord(type: "discuss", word)` →
  status 0 통과, -1 금칙어, -2 금지 문자, result에 걸린 낱말. `boardcheck.mjs`가 조각마다, 전체로, 빈칸을 뺀 것으로 묻는다.
- 목록(글머리표)은 꺼져 있다. 첨부 파일은 ent, eo, hwp, ppt(x), doc(x), png, jpg, pdf를 10 MB까지.
- 확인하지 못한 것: 실제 편집기 서비스가 굵은 글씨와 글자 크기를 어떻게 옮기는지(로그인한 화면에서만 볼 수 있음). 이상하면 도우미의 "글자만"을 쓴다.
  `rehearse.mjs`의 변환은 흉내라서 클립보드에 담기는 것과 들어가는 순서만 본다.
- 다른 글도 같은 도구로 올린다(둘째 글: `_work/accel/article/`, 엔트리 가속기 소개). 그 글부터 생긴 것:
  - 올릴 때에야 정해지는 주소: 글의 조각에 `only: ['S', 'SG']`처럼 경우를 달고, `addr` 조각의 주소를 `{STORE}` 같은 표시로 둔다.
    `writeHelper(doc, dest, { allText: {경우: 글}, choice })`가 도우미 페이지에 주소 칸과 스위치를 만들고, 복사할 때 표시를 넣은 주소로 바꾼다.
    `choice`가 없으면 예전과 똑같은 페이지가 나온다(첫 글의 조각이 한 글자도 다르지 않음을 확인함).
  - `steps` 조각(번호 붙은 줄), `pdf: false`(PDF 안내 빼기).
  - `sitecheck.mjs`: 사이트 검사를 묻는 부분을 따로 뺀 것. 두 글의 `boardcheck.mjs`가 같이 쓴다.
  - `rehearse.mjs --helper <도우미 파일> [--set 칸id=값] [--off 스위치id] [plain]`: 다른 글의 도우미로, 경우를 바꿔 가며 예행연습.
  - `macrun.mjs --out <파일>`: 결과를 `out/mac.json`이 아닌 곳에(첫 글의 값을 덮어쓰지 않게).

## 알아 둘 것

- 초시계 블록은 틱 사이에만 값이 바뀌므로 `prepare()`가 실제 시계를 읽게 바꾼다. 시계 눈금이 0.1 ms라 새 엔진에서는
  한 번 재는 일의 양이 커야 한다(bench3이 bench보다 10~100배 많이 돌리는 이유).
- 화면 없는 Chromium(headless shell)은 그래픽 카드를 쓰지 않는다(SwiftShader). 그래픽 카드를 쓰게 하려면
  `chromium.launch({ channel: 'chromium', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] })`
  (`--gpu`가 이것이다. `gpu.mjs`로 확인: ANGLE … RTX 4070 … D3D11).
- 그래픽 카드를 써도 이 컴퓨터에서는 #3156(닿기 범위 줄이기)과 색깔 효과의 새 경로가 시간 차이를 내지 않았다. PR이 잰 곳은 맥이다.
- 값을 돌려주는 함수는 몸체가 비어 있으면 호출마다 한두 프레임을 쉰다. `bench5.mjs`의 값 함수에 문장이 하나 들어 있는 이유.
- 지금 엔진에서 macrun은 한 틱이 25~34초이고, 세 번째 바퀴에서 페이지가 응답을 멈췄다(두 번). 두 바퀴의 최소값을 적었다.
- `works.mjs`는 가짜 시계를 고정된 날짜에서 시작한다. 실제 시각에서 시작하면 현재 초를 읽는 작품(FPS 표시 등)이 두 엔진에서 갈린다.
- `Entry.engine.update`를 바꿔 끼울 때는 엔진이 시작할 때 만든 `setInterval`이 옛 함수를 들고 있으므로 `Entry.engine.ticker`를 다시 만들어야 한다.
- `git archive`는 `core.autocrlf=true`이면 줄끝을 바꾼다(entry.min.js가 1바이트 커짐). 위 명령처럼 끄고 받는다.
  이번 측정에 쓴 `dist-release`는 그 1바이트가 붙은 사본이었다(그 CR 하나를 빼면 사이트 파일과 SHA-1이 같음을 확인).
- PDF를 MiKTeX의 `pdftoppm`으로 그리면 점 둘레가 톱니처럼 보이는데 그리는 쪽의 문제다. 크롬의 PDF 보기에서는 깨끗하다.
