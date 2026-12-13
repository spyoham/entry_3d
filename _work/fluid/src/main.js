// ============================================================
// main.js - the loop: the pointer and keys, a step of the fluid, the picture
// ============================================================
const HELP = '엔트리 유체 시뮬레이터                                   (아무 데나 누르면 닫힙니다)\n\n격자(행렬) 위에서 비압축성 유체의 식을 풉니다. 한 걸음마다 ① 속도와 연기를 흐름을 따라 옮기고(이류)\n② 부력·분사구·마우스의 힘을 더한 뒤 ③ 압력의 행렬 방정식을 풀어 어느 칸에도 유체가 쌓이지 않게 합니다.\n\n2D / 3D   평면과 입체 바꾸기              ◀ ▶   준비된 장면 (장면 이름을 누르면 처음부터, R)\n멈춤 (Space) · 한 걸음 (S) · 지우기: 연기만 지움 (C) · 다시: 유체를 처음 상태로\n\n설정   바람: 왼쪽에서 불어 오는 세기 (0이면 수조)      부력: 연기가 뜨는(+) / 가라앉는(-) 힘\n       점성: 끈적임      소멸: 연기가 사라지는 빠르기      격자: 칸 수 (많을수록 정밀하고 느림)\n       압력 반복: 많을수록 정확      이류: 정밀(맥코맥) / 빠름      벽: 닫힘 / 위 열림\n       연기 줄: 바람에 실려 오는 색 줄      보기(2D): 연기 · 속도 · 압력 · 와도(소용돌이)\n물체   원(공) · 상자 · 분사구를 더하고, 고른 물체의 크기 · 회전 · 세기 · 방향 · 색을 바꿉니다.\n       물체를 누르면 고르고 끌면 옮깁니다. 움직이는 물체는 유체를 밀어냅니다. 삭제 (Delete)\n\n2D   빈 곳을 끌면 유체를 젓고 연기를 풉니다.\n3D   빈 곳을 끌거나 방향키로 돌려 보고, Z X 로 멀리 / 가까이.\n\n모든 계산은 정수(4096 = 1)로 합니다. tessvm 최적화 판에서 초당 60장으로 돌도록 만들었습니다.';

// the test build: the tunnel's grids and scenes in place of the tank's, and a closer look
function carInit() {
  let r = 1;
  while (r <= 4) { RW3[r] = CARG[r * 3 - 2]; RH3[r] = CARG[r * 3 - 1]; RD3[r] = CARG[r * 3]; r = r + 1; }
  SCN3 = [];
  SCN3.push('스포츠카 풍동'); SCN3.push('스포츠카 옆바람'); SCN3.push('빈 풍동');
  res3 = CARRES;
  camAz = -30; camEl = 15; camZoom = 0.34; dens = 5;
}

const HELPCAR = '엔트리 유체 시뮬레이터 · 스포츠카 풍동 시험판              (아무 데나 누르면 닫힙니다)\n\n길이 10 m 풍동에 4.5 m 스포츠카를 세우고 바람을 붑니다. 가장 고운 격자는 84×28×32칸(한 칸 12 cm, 7만 칸)이고\n초당 10장 남짓으로 돕니다. 차는 곡선으로 만든 모양을 빌드할 때 격자의 칸으로 바꾼 것입니다(실제 차가 아닙니다).\n\n◀ ▶   스포츠카 풍동 · 스포츠카 옆바람(차를 12° 돌림) · 빈 풍동      (장면 이름을 누르면 처음부터, R)\n멈춤 (Space) · 한 걸음 (S) · 지우기: 연기만 지움 (C) · 다시: 유체를 처음 상태로\n\n설정   바람: 풍속 (5 = 한 걸음에 0.9칸)      격자: 가로 칸 수 42 / 54 / 66 / 84 (42는 초당 60장, 84는 10장 남짓)\n       압력 반복: 많을수록 정확하고 느림      이류: 정밀(맥코맥) / 빠름      연기 줄: 가운데 면의 색 줄 다섯\n       연기 농도: 연기가 빛을 가리는 정도      부력 · 점성 · 소멸: 연기와 흐름의 성질\n물체   분사구를 더하면 연기만 내는 "연기 막대"가 차 앞에 생깁니다. 끌어서 옮기고, 세기를 올리면 바람도 붑니다.\n       공 · 상자는 차 뒤에 생깁니다. 물체를 누르면 고르고 끌면 옮깁니다. 삭제 (Delete)\n\n보기   빈 곳을 끌거나 방향키로 돌려 보고, Z X 로 멀리 / 가까이.\n2D     위의 2D 단추를 누르면 평면 시뮬레이터로 바뀝니다(본 작품과 같습니다).\n\n초당 10장이라 누른 것이 조금 늦게 반응합니다. 모든 계산은 정수(4096 = 1)로 합니다.';

function viewInit() {
  if (dim == 2) { viewInit2(); }
  camGen = camGen + 1;
}

function fpsCount() {
  let sec = dateSec();
  fpsN = fpsN + 1;
  if (sec != fpsSec) { fpsSec = sec; fps = fpsN; fpsN = 0; infoSync(); }
}

function frame() {
  uiStep();
  if (dirty == 1) { rebuild(); buildLines(); }
  if (running == 1 || oneStep == 1) {
    if (dim == 2) { step2(); } else { step3(); }
    stepN = stepN + 1; oneStep = 0;
  }
  if (dim == 2) { render2(); } else { render3(); }
  fpsCount();
  if (uiDirty == 1) { uiDirty = 0; panelSync(); uiGen = uiGen + 1; }
}

on('start', 'pen', function () {
  hide();
  // (the layer of the fills is made first, so the lines are drawn over them)
  fillColorHex('#0b0e16');
  allocAll();
  palInit();
  init3();
  uiBuild();
  dim = DIM0;
  if (CAR == 1) { carInit(); }
  itI = 4;
  if (dim == 3) { itI = IT3; }
  iters = ITL[itI];
  loadScene(START);
  panelSync();
  ready = 1;
  for (;;) { frame(); }
});

// (events, for what is over before the next frame looks: uiStep)
on('click', 'pen', function () { clkX = mouseX(); clkY = mouseY(); clkN = clkN + 1; });
on('key:32', 'pen', function () { kEv = 32; kEvN = kEvN + 1; });
on('key:83', 'pen', function () { kEv = 83; kEvN = kEvN + 1; });
on('key:82', 'pen', function () { kEv = 82; kEvN = kEvN + 1; });
on('key:67', 'pen', function () { kEv = 67; kEvN = kEvN + 1; });
on('key:72', 'pen', function () { kEv = 72; kEvN = kEvN + 1; });
on('key:46', 'pen', function () { kEv = 46; kEvN = kEvN + 1; });
on('key:8', 'pen', function () { kEv = 46; kEvN = kEvN + 1; });

on('start', 'ui', function () {
  let shown = -1;
  hide();
  fillColorHex('#121826');
  for (;;) {
    if (ready == 1 && uiGen != shown) { shown = uiGen; uiDraw(); }
  }
});

on('start', 'help', function () {
  let was = -1;
  if (CAR == 1) { write(HELPCAR); } else { write(HELP); }
  for (;;) {
    if (helpOn != was) {
      was = helpOn;
      if (was == 1) { show(); } else { hide(); }
    }
  }
});

on('start', 'btn', function () {
  let k = 1;
  hide();
  for (;;) {
    if (ready == 1 && k == 1) {
      while (k <= BTI.length) { cloneSelf(); k = k + 1; }
    }
  }
});
on('clone', 'btn', function () {
  btnBorn = btnBorn + 1;
  btn$k = BTI[btnBorn]; btn$vis = -1; btn$col = -1; btn$s = '?#';
  goto(TXX[btn$k], TXY[btn$k]);
  for (;;) {
    if (TXS[btn$k] != btn$s) { btn$s = TXS[btn$k]; write(btn$s); }
    if (TXC[btn$k] != btn$col) { btn$col = TXC[btn$k]; textColorHex(TCOL[btn$col + 1]); }
    if (TXV[btn$k] != btn$vis) {
      btn$vis = TXV[btn$k];
      if (btn$vis == 1) { show(); } else { hide(); }
    }
  }
});

on('start', 'lbl', function () {
  let k = 1;
  hide();
  for (;;) {
    if (ready == 1 && k == 1) {
      while (k <= LBI.length) { cloneSelf(); k = k + 1; }
    }
  }
});
on('clone', 'lbl', function () {
  lblBorn = lblBorn + 1;
  lbl$k = LBI[lblBorn]; lbl$vis = -1; lbl$col = -1; lbl$s = '?#';
  goto(TXX[lbl$k], TXY[lbl$k]);
  for (;;) {
    if (TXS[lbl$k] != lbl$s) { lbl$s = TXS[lbl$k]; write(lbl$s); }
    if (TXC[lbl$k] != lbl$col) { lbl$col = TXC[lbl$k]; textColorHex(TCOL[lbl$col + 1]); }
    if (TXV[lbl$k] != lbl$vis) {
      lbl$vis = TXV[lbl$k];
      if (lbl$vis == 1) { show(); } else { hide(); }
    }
  }
});
