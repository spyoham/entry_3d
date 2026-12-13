// ============================================================
// ui.js - the bar at the top, the panel at the right, the pointer and the keys
//
// A piece of text on the stage is a clone of a text box (btn: centred, lbl: from the left)
// that shows item k of TXS at (TXX, TXY) while TXV is 1. What can be pressed is a rectangle
// of the E.. lists with an action number; the boxes behind them are drawn by the `ui` object,
// again only when something changed.
// ============================================================
let TXS = [], TXX = [], TXY = [], TXV = [], TXC = [], BTI = [], LBI = [];
let TCOL = ['#dfe6f2', '#ffd84a', '#8d98ad', '#101520'];
let EX0 = [], EX1 = [], EY0 = [], EY1 = [], EKD = [], EAC = [], EVS = [], EST = [], ETX = [];
let RL = [], RV = [], RM = [], RP = [];
let tab = 1, uiDirty = 1, uiGen = 0, helpOn = 0, ready = 0, btnBorn = 0, lblBorn = 0;
let btn$k = 0, btn$vis = -1, btn$col = -1, btn$s = '?#';
let lbl$k = 0, lbl$vis = -1, lbl$col = -1, lbl$s = '?#';
let tScene = 0, tPause = 0, t2D = 0, t3D = 0, eTabA = 0, eTabB = 0, e2D = 0, e3D = 0, ePause = 0;
let eAdd1 = 0, eAdd2 = 0, eAdd3 = 0, eDel = 0, eDelAll = 0, tAdd1 = 0;
let INF = [], fps = 0, fpsN = 0, fpsSec = -1;
let ITL = [4, 6, 8, 12, 16, 20, 30, 40, 60, 80], itI = 4;
let mWas = 0, mLX = 0, mLY = 0, drag = 0, dragEl = 0, holdN = 0, kLatch = 0, grabDX = 0, grabDY = 0, moved = 0;
// what the click and key events saw (main.js): a press shorter than a frame is missed by
// looking once a frame, and a frame of the test build is a tenth of a second
let clkN = 0, clkSeen = 0, clkX = 0, clkY = 0, kEv = 0, kEvN = 0, kEvSeen = 0;
let VWN = ['연기', '속도', '압력', '와도'], CKN = ['흰색', '빨강', '주황', '노랑', '초록', '하늘', '파랑', '보라'];

// a piece of text: kind 1 centred, 2 from the left
function addTxt(kind, x, y, s) {
  TXS.push(s); TXX.push(x); TXY.push(y); TXV.push(1); TXC.push(0);
  if (kind == 1) { BTI.push(TXS.length); } else { LBI.push(TXS.length); }
  return TXS.length;
}
// something to press: kind 1 a button, 2 minus, 3 plus, 4 a tab, 5 no box
function addEl(kind, x0, y0, x1, y1, act, s) {
  let t = 0;
  if (kind != 2 && kind != 3) { t = addTxt(1, (x0 + x1) / 2, (y0 + y1) / 2, s); }
  EX0.push(x0); EX1.push(x1); EY0.push(y0); EY1.push(y1); EKD.push(kind); EAC.push(act); EVS.push(1); EST.push(0); ETX.push(t);
  return EX0.length;
}

function uiBuild() {
  let r = 1, y = 0, k = 0;
  // the bar
  e2D = addEl(1, -238, 114, -214, 132, 1, '2D');
  e3D = addEl(1, -212, 114, -188, 132, 2, '3D');
  k = addEl(1, -182, 114, -168, 132, 3, '◀');
  k = addEl(5, -166, 114, -74, 132, 17, ' ');
  tScene = ETX[k];
  k = addEl(1, -72, 114, -58, 132, 4, '▶');
  ePause = addEl(1, -50, 114, -18, 132, 5, '멈춤');
  tPause = ETX[ePause];
  k = addEl(1, -16, 114, 22, 132, 6, '한 걸음');
  k = addEl(1, 24, 114, 58, 132, 7, '지우기');
  k = addEl(1, 60, 114, 88, 132, 8, '다시');
  k = addEl(1, 112, 114, 144, 132, 9, '도움말');
  // the panel: two tabs, ten rows of  name  [-] value [+]
  eTabA = addEl(4, 152, 118, 194, 133, 10, '설정');
  eTabB = addEl(4, 196, 118, 238, 133, 11, '물체');
  while (r <= 10) {
    y = 108 - 14 * (r - 1);
    RL.push(addTxt(2, 196, y, ' '));
    RM.push(addEl(2, 191, y - 5.5, 202, y + 5.5, 100 + r * 2, ' '));
    RV.push(addTxt(1, 214.5, y, ' '));
    RP.push(addEl(3, 227, y - 5.5, 238, y + 5.5, 101 + r * 2, ' '));
    r = r + 1;
  }
  // the object tab's own buttons
  eAdd1 = addEl(1, 152, 101, 178, 115, 12, '원');
  tAdd1 = ETX[eAdd1];
  eAdd2 = addEl(1, 180, 101, 206, 115, 13, '상자');
  eAdd3 = addEl(1, 208, 101, 238, 115, 14, '분사구');
  eDel = addEl(1, 152, -11, 190, 3, 15, '삭제');
  eDelAll = addEl(1, 193, -11, 238, 3, 16, '모두 삭제');
  // what is going on, at the foot of the panel
  r = 1;
  while (r <= 7) { INF.push(addTxt(2, 196, -30 - 13 * (r - 1), ' ')); r = r + 1; }
}

// a row of the panel: its name, its value, shown or not
function M_ROW(r, name, val) {
  TXS[RL[r]] = name; TXS[RV[r]] = val;
  TXV[RL[r]] = 1; TXV[RV[r]] = 1; EVS[RM[r]] = 1; EVS[RP[r]] = 1;
}
function M_NOROW(r) { TXV[RL[r]] = 0; TXV[RV[r]] = 0; EVS[RM[r]] = 0; EVS[RP[r]] = 0; }
function M_ELVIS(e, v) { EVS[e] = v; if (ETX[e] > 0) { TXV[ETX[e]] = v; } }

// everything the bar and the panel show, from the state
function panelSync() {
  let r = 1, s = ' ', ty = 0, n = OT.length;
  EST[e2D] = 0; EST[e3D] = 0;
  if (dim == 2) { EST[e2D] = 1; TXS[tScene] = SCN2[scene]; } else { EST[e3D] = 1; TXS[tScene] = SCN3[scene]; }
  TXC[ETX[e2D]] = EST[e2D]; TXC[ETX[e3D]] = EST[e3D];
  if (running == 1) { TXS[tPause] = '멈춤'; EST[ePause] = 0; } else { TXS[tPause] = '계속'; EST[ePause] = 1; }
  EST[eTabA] = 0; EST[eTabB] = 0;
  if (tab == 1) { EST[eTabA] = 1; } else { EST[eTabB] = 1; }
  while (r <= 10) { M_NOROW(r); r = r + 1; }
  if (tab == 1) {
    M_ELVIS(eAdd1, 0); M_ELVIS(eAdd2, 0); M_ELVIS(eAdd3, 0); M_ELVIS(eDel, 0); M_ELVIS(eDelAll, 0);
    M_ROW(1, '바람', wind);
    M_ROW(2, '부력', buoy);
    M_ROW(3, '점성', visc);
    M_ROW(4, '소멸', fade);
    M_ROW(5, '격자', gW);
    M_ROW(6, '압력 반복', iters);
    s = '정밀';
    if (advMode == 1) { s = '빠름'; }
    M_ROW(7, '이류', s);
    s = '닫힘';
    if (bnd == 1) { s = '위열림'; }
    if (wind > 0) { s = '바람길'; }
    M_ROW(8, '벽', s);
    s = '켬';
    if (lines == 0) { s = '끔'; }
    M_ROW(9, '연기 줄', s);
    if (dim == 2) { M_ROW(10, '보기', VWN[view]); } else { M_ROW(10, '연기 농도', dens); }
  } else {
    M_ELVIS(eAdd1, 1); M_ELVIS(eAdd2, 1); M_ELVIS(eAdd3, 1); M_ELVIS(eDel, 1); M_ELVIS(eDelAll, 1);
    if (dim == 2) { TXS[tAdd1] = '원'; } else { TXS[tAdd1] = '공'; }
    if (sel > n) { sel = n; }
    M_ROW(2, '고르기', `${sel}/${n}`);
    if (sel > 0) {
      ty = OT[sel];
      if (ty == 3) {
        M_ROW(3, '크기', OA[sel]);
        M_ROW(4, '세기', OP[sel]);
        M_ROW(5, '올림각', ORO[sel]);
        if (dim == 3) { M_ROW(6, '방위각', OQ[sel]); }
        M_ROW(7, '색', CKN[OK[sel]]);
      } else {
        M_ROW(3, '가로', OA[sel]);
        M_ROW(4, '세로', OB[sel]);
        if (dim == 3) { M_ROW(5, '깊이', OC[sel]); }
        M_ROW(6, '회전', ORO[sel]);
      }
    }
  }
  infoSync();
}

// the lines at the foot of the panel (once a second, and after a change)
function infoSync() {
  let r = 0;
  if (dim == 2) { r = resid2(); } else { r = resid3(); }
  TXS[INF[1]] = `초당 ${fps}장 · ${stepN}걸음`;
  if (dim == 2) { TXS[INF[2]] = `격자 ${gW}×${gH}`; } else { TXS[INF[2]] = `격자 ${gW}×${gH}×${gD}`; }
  TXS[INF[3]] = `남은 발산 ${Math.round(r / 4096 * 10000) / 10000}`;
  if (tab == 1) {
    TXS[INF[4]] = ' ';
    if (dim == 2) { TXS[INF[5]] = '빈 곳 끌기: 젓기'; TXS[INF[6]] = '물체 끌기: 옮기기'; TXS[INF[7]] = ' '; }
    else { TXS[INF[5]] = '빈 곳 끌기: 돌려 보기'; TXS[INF[6]] = '물체 끌기: 옮기기'; TXS[INF[7]] = 'Z X: 멀리 / 가까이'; }
  } else {
    TXS[INF[4]] = ' ';
    TXS[INF[5]] = `물체 ${OT.length}/${OBJMAX}`;
    TXS[INF[6]] = '누르면 고르고';
    TXS[INF[7]] = '끌면 옮깁니다';
  }
  r = 1;
  while (r <= 7) { TXC[INF[r]] = 2; r = r + 1; }
}

function clampV(v, lo, hi) {
  let r = v;
  if (r < lo) { r = lo; }
  if (r > hi) { r = hi; }
  return r;
}

// the [-] or [+] of row r (d: -1 or 1)
function rowAdj(r, d) {
  let n = OT.length, ty = 0, st = 5;
  if (tab == 1) {
    if (r == 1) { wind = clampV(wind + d, 0, 10); dirty = 1; }
    if (r == 2) { buoy = clampV(buoy + d, -5, 5); }
    if (r == 3) { visc = clampV(visc + d, 0, 6); }
    if (r == 4) { fade = clampV(fade + d, 0, 5); }
    if (r == 5) {
      if (dim == 2) { st = clampV(res2 + d, 1, 4); if (st != res2) { res2 = st; resetSim(); } }
      else { st = clampV(res3 + d, 1, 4); if (st != res3) { res3 = st; resetSim(); } }
    }
    if (r == 6) { itI = clampV(itI + d, 1, ITL.length); iters = ITL[itI]; dirty = 1; }
    if (r == 7) { advMode = 3 - advMode; }
    if (r == 8) { if (wind == 0) { bnd = 1 - bnd; dirty = 1; } }
    if (r == 9) { lines = 1 - lines; dirty = 1; }
    if (r == 10) {
      if (dim == 2) { view = view + d; if (view < 1) { view = 4; } if (view > 4) { view = 1; } }
      else { dens = clampV(dens + d, 1, 5); camGen = camGen + 1; }
    }
  } else {
    if (r == 2) {
      if (n > 0) {
        sel = sel + d;
        if (sel < 1) { sel = n; }
        if (sel > n) { sel = 1; }
        dirty = 1;
      }
    }
    if (sel > 0 && r > 2) {
      ty = OT[sel];
      if (dim == 3) { st = 10; }
      if (ty == 3) {
        if (r == 3) { OA[sel] = clampV(OA[sel] + d * st, 10, 200); }
        if (r == 4) { OP[sel] = clampV(OP[sel] + d, 0, 8); }
        if (r == 5) { ORO[sel] = ORO[sel] + d * 15; if (ORO[sel] > 180) { ORO[sel] = ORO[sel] - 360; } if (ORO[sel] <= -180) { ORO[sel] = ORO[sel] + 360; } }
        if (r == 6) { OQ[sel] = OQ[sel] + d * 15; if (OQ[sel] > 180) { OQ[sel] = OQ[sel] - 360; } if (OQ[sel] <= -180) { OQ[sel] = OQ[sel] + 360; } }
        if (r == 7) { OK[sel] = OK[sel] + d; if (OK[sel] < 1) { OK[sel] = 8; } if (OK[sel] > 8) { OK[sel] = 1; } }
      } else {
        if (r == 3) { OA[sel] = clampV(OA[sel] + d * st, 10, 400); }
        if (r == 4) { OB[sel] = clampV(OB[sel] + d * st, 10, 300); }
        if (r == 5) { OC[sel] = clampV(OC[sel] + d * st, 10, 300); }
        if (r == 6) { ORO[sel] = ORO[sel] + d * 15; if (ORO[sel] > 180) { ORO[sel] = ORO[sel] - 360; } if (ORO[sel] <= -180) { ORO[sel] = ORO[sel] + 360; } }
        dirty = 1;
      }
    }
  }
}

function setDim(d) {
  if (dim != d) {
    dim = d;
    itI = 4;
    if (d == 3) { itI = IT3; }
    iters = ITL[itI];
    loadScene(1);
  }
}

function doAct(a) {
  let n = 0;
  if (a == 1) { setDim(2); }
  if (a == 2) { setDim(3); }
  if (a == 3 || a == 4) {
    n = SCN2.length;
    if (dim == 3) { n = SCN3.length; }
    if (a == 3) { scene = scene - 1; if (scene < 1) { scene = n; } } else { scene = scene + 1; if (scene > n) { scene = 1; } }
    loadScene(scene);
  }
  if (a == 5) { running = 1 - running; oneStep = 0; }
  if (a == 6) { running = 0; oneStep = 1; }
  if (a == 7) { clearSmoke(); }
  if (a == 8) { resetSim(); }
  if (a == 9) { helpOn = 1 - helpOn; }
  if (a == 10) { tab = 1; }
  if (a == 11) { tab = 2; }
  if (a == 12) { newObj(1); }
  if (a == 13) { newObj(2); }
  if (a == 14) { newObj(3); }
  if (a == 15) {
    if (sel > 0) {
      delObj(sel);
      if (sel > OT.length) { sel = OT.length; }
      dirty = 1;
    }
  }
  if (a == 16) { clearObjs(); dirty = 1; }
  if (a == 17) { loadScene(scene); }
  if (a >= 100) { rowAdj(idiv(a - 100, 2), mod(a, 2) * 2 - 1); }
  uiDirty = 1;
}

// what is under the pointer of the things to press, or 0
function hitEl(mx, my) {
  let e = 1, n = EX0.length, hit = 0;
  while (e <= n) {
    if (EVS[e] == 1) {
      if (mx >= EX0[e] && mx <= EX1[e] && my >= EY0[e] && my <= EY1[e]) { hit = e; }
    }
    e = e + 1;
  }
  return hit;
}

// an object moved by (dx, dy, dz) world units: its speed pushes the fluid
function moveObj(o, dx, dy, dz) {
  let x = OX[o], y = OY[o], z = OZ[o], k = gW * 4096 / 960;
  OX[o] = x + dx; OY[o] = y + dy; OZ[o] = z + dz;
  clampObj(o);
  OVX[o] = clampV(Math.round((OX[o] - x) * k), -8192, 8192);
  OVY[o] = clampV(Math.round((OY[o] - y) * k), -8192, 8192);
  OVZ[o] = clampV(Math.round((OZ[o] - z) * k), -8192, 8192);
  if (running == 0) { OVX[o] = 0; OVY[o] = 0; OVZ[o] = 0; }
  dirty = 1; moved = 1;
}

function uiPress(mx, my) {
  let e = 0, o = 0, wx = 0, wy = 0;
  drag = 1; dragEl = 0; holdN = 0;
  if (helpOn == 1) { helpOn = 0; }
  else {
    e = hitEl(mx, my);
    if (e > 0) { dragEl = e; doAct(EAC[e]); }
    else {
      if (mx >= PX0 && mx <= PX0 + PW && my >= PY0 && my <= PY0 + PH) {
        if (dim == 2) {
          wx = (mx - PX0) * 2.5; wy = (my - PY0) * 2.5;
          o = pick2(wx, wy);
          if (o > 0) { drag = 2; grabDX = OX[o] - wx; grabDY = OY[o] - wy; }
          else { drag = 3; stirK = stirK + 1; if (stirK > 8) { stirK = 2; } }
        } else {
          o = pick3(mx, my);
          if (o > 0) { drag = 2; } else { drag = 4; }
        }
        if (o > 0) {
          if (sel != o) { sel = o; dirty = 1; }
          tab = 2; uiDirty = 1;
        }
      }
    }
  }
}

// what a key does
function keyAct(kn) {
  if (kn == 32) { doAct(5); }
  if (kn == 83) { doAct(6); }
  if (kn == 82) { doAct(17); }
  if (kn == 67) { doAct(7); }
  if (kn == 72) { doAct(9); }
  if (kn == 46) { doAct(15); }
}

function uiStep() {
  let mx = mouseX(), my = mouseY(), md = 0, dx = 0, dy = 0, wx = 0, wy = 0, kn = 0, k = 0, fk = 1;
  if (mouseDown()) { md = 1; }
  // how many sixtieths of a second a frame takes now: what goes by the frame keeps its pace
  if (fps > 0 && fps < 55) { fk = 60 / fps; }
  if (fk > 8) { fk = 8; }
  stirOn = 0;
  if (md == 1 && mWas == 0) { uiPress(mx, my); }
  else {
    // (a press that began and ended between two frames)
    if (clkN != clkSeen && md == 0 && mWas == 0) { uiPress(clkX, clkY); drag = 0; dragEl = 0; }
  }
  clkSeen = clkN;
  if (md == 1 && mWas == 1) {
    dx = mx - mLX; dy = my - mLY;
    if (dragEl > 0) {
      // a [-] or [+] held goes on by itself
      holdN = holdN + fk;
      if (holdN > 24 && EAC[dragEl] >= 100) {
        holdN = holdN - 4;
        if (hitEl(mx, my) == dragEl) { doAct(EAC[dragEl]); }
      }
    }
    if (drag == 2 && sel > 0) {
      if (dim == 2) {
        wx = (mx - PX0) * 2.5; wy = (my - PY0) * 2.5;
        if (dx != 0 || dy != 0) { moveObj(sel, wx + grabDX - OX[sel], wy + grabDY - OY[sel], 0); }
      } else {
        if (dx != 0 || dy != 0) { moveObj(sel, (dx * rx + dy * ux) / camZoom, (dx * ry + dy * uy) / camZoom, (dx * rz + dy * uz) / camZoom); }
      }
      if (dx == 0 && dy == 0 && moved == 1) { OVX[sel] = 0; OVY[sel] = 0; OVZ[sel] = 0; dirty = 1; moved = 0; }
    }
    if (drag == 3) {
      stirOn = 1;
      stirX = (mx - PX0) * 2.5; stirY = (my - PY0) * 2.5;
      k = 2.5 * gW / 960 * 4096 * 0.5;
      stirVX = clampV(Math.round(dx * k), -12288, 12288);
      stirVY = clampV(Math.round(dy * k), -12288, 12288);
    }
    if (drag == 4) {
      if (dx != 0 || dy != 0) {
        camAz = camAz - dx * 0.6;
        camEl = clampV(camEl - dy * 0.6, -89, 89);
        camGen = camGen + 1;
      }
    }
  }
  if (md == 0 && mWas == 1) {
    if (drag == 2 && sel > 0 && moved == 1) { OVX[sel] = 0; OVY[sel] = 0; OVZ[sel] = 0; dirty = 1; moved = 0; }
    drag = 0; dragEl = 0;
  }
  mWas = md; mLX = mx; mLY = my;
  // keys: one press, one action
  if (key(32)) { kn = 32; }
  if (key(83)) { kn = 83; }
  if (key(82)) { kn = 82; }
  if (key(67)) { kn = 67; }
  if (key(72)) { kn = 72; }
  if (key(46)) { kn = 46; }
  if (key(8)) { kn = 46; }
  if (kn != kLatch) { kLatch = kn; keyAct(kn); }
  else {
    // (a key pressed and let go between two frames)
    if (kEvN != kEvSeen && kn == 0) { keyAct(kEv); }
  }
  kEvSeen = kEvN;
  // the 3D camera
  if (dim == 3) {
    if (key(37)) { camAz = camAz + 1.5 * fk; camGen = camGen + 1; }
    if (key(39)) { camAz = camAz - 1.5 * fk; camGen = camGen + 1; }
    if (key(38)) { camEl = clampV(camEl + 1.2 * fk, -89, 89); camGen = camGen + 1; }
    if (key(40)) { camEl = clampV(camEl - 1.2 * fk, -89, 89); camGen = camGen + 1; }
    if (key(88)) { camZoom = clampV(camZoom * (1 + 0.02 * fk), 0.12, 0.6); camGen = camGen + 1; }
    if (key(90)) { camZoom = clampV(camZoom / (1 + 0.02 * fk), 0.12, 0.6); camGen = camGen + 1; }
  }
}

// ---- the boxes, drawn by the `ui` object -----------------------
function M_BOX(x0, y0, x1, y1, col) {
  fillStop(); goto(x0, y0); fillColorHex(col); fillStart(); goto(x1, y0); goto(x1, y1); goto(x0, y1);
}
function uiDraw() {
  let e = 1, n = EX0.length, kd = 0, cx = 0, cy = 0, col = '#263045';
  eraseAll();
  penUp();
  M_BOX(-240, 110, 148, 135, '#121826');
  M_BOX(148, -135, 240, 135, '#121826');
  while (e <= n) {
    if (EVS[e] == 1) {
      kd = EKD[e];
      if (kd != 5) {
        col = '#263045';
        if (kd == 4) { col = '#1a2132'; }
        if (EST[e] == 1) { col = '#2c5fc4'; }
        M_BOX(EX0[e], EY0[e], EX1[e], EY1[e], col);
      }
    }
    e = e + 1;
  }
  fillStop();
  // the signs of the [-] and [+]
  penColorHex('#cfd8ea'); penSize(1.5);
  e = 1;
  while (e <= n) {
    if (EVS[e] == 1) {
      kd = EKD[e];
      if (kd == 2 || kd == 3) {
        cx = (EX0[e] + EX1[e]) / 2; cy = (EY0[e] + EY1[e]) / 2;
        goto(cx - 3, cy); penDown(); goto(cx + 3, cy); penUp();
        if (kd == 3) { goto(cx, cy - 3); penDown(); goto(cx, cy + 3); penUp(); }
      }
    }
    e = e + 1;
  }
  // a line between the view and the panel
  penColorHex('#2a3349'); penSize(1);
  goto(148, -135); penDown(); goto(148, 110); goto(-240, 110); penUp();
}
