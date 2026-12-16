// The work around the decoder: the sample film, a file from the viewer, playing and the keys.

let $ACCEL = 0;
let $FILE = [];
let $FILE_NAME = 0, $FILE_N = 0, $FILE_OPEN = 0;
let SMP = [];               // the sample: a film of JPEG pictures as text, 64 values a character
let FR = [];                // where the pictures found so far start in D
let CAPS = [1, 2, 5, 10, 15, 20, 24, 30, 60, 0];

let uPhase = 0;             // 0 the sample is being read, 1 playing, 2 a file is about to be taken, 3 what was received is being read, 9 not on the accelerator
let uItem = 0;              // the sample's items read so far
let uSeen = 0;              // the files taken so far
let uName = '예제';
let uPos = 1;               // where the next picture is looked for
let uIdx = 0;               // which picture is on the screen (1: the first)
let uCount = 0;             // how many there are (0: not known yet)
let uStill = 0;             // 1: one picture, nothing to play
let uPlay = 1;
let uCapI = 4;              // which of CAPS: the pictures a second aimed at (0: as many as can be)
let uNext = 0;              // when the next picture is due
let uW0 = 0, uH0 = 0;       // the size of the first picture
let uErr = 0;               // why nothing is shown (a jErr), or 0
let uWarn = 0;              // the last picture's jErr, when it was shown all the same
let uFps = 0, uMs = 0, uN = 0, uT0 = 0;
let uShow = 1;              // the lines of text
let uInfo = ' ', uInfoV = 0, uTip = ' ', uTipV = 0, uTipOn = 0;
// the keys: p.. a press that has not been acted on, h.. the key is still held
let p32 = 0, p37 = 0, p39 = 0, p38 = 0, p40 = 0, p79 = 0, p81 = 0, p72 = 0, p82 = 0, p83 = 0, p78 = 0, p71 = 0, p67 = 0, p66 = 0, p89 = 0, p86 = 0, p49 = 0, p50 = 0, p51 = 0, p52 = 0;
let h32 = 0, h37 = 0, h39 = 0, h38 = 0, h40 = 0, h79 = 0, h81 = 0, h72 = 0, h82 = 0, h83 = 0, h78 = 0, h71 = 0, h67 = 0, h66 = 0, h89 = 0, h86 = 0, h49 = 0, h50 = 0, h51 = 0, h52 = 0;
let uAsked = 0;
let uNetV = 0, uNetT = 0;   // what of the sending and receiving the text shows

// A press is noted when the key goes down (see the key scripts at the end), so that a tap
// shorter than a frame - and a frame is long while a picture is decoded - is not missed; a key
// held down counts once.
function M_PRESS(pressed, held) {
    if (held == 0) { pressed = 1; held = 1; }
}
function M_EDGE(down, pressed, held) {
    hit = pressed;
    pressed = 0;
    if (!down) held = 0;
}

// text to bytes: four characters are three bytes
function unpack(t) {
    let n = strlen(t), k = 1, v = 0;
    while (k < n) {
        v = indexOf(B64, charAt(t, k)) * 262144 + indexOf(B64, charAt(t, k + 1)) * 4096 + indexOf(B64, charAt(t, k + 2)) * 64 + indexOf(B64, charAt(t, k + 3)) - 266305;
        D.push(idiv(v, 65536));
        D.push(idiv(v, 256) % 256);
        D.push(v % 256);
        k += 4;
    }
}

// the file the viewer gave, from $FILE to D
function takeFile() {
    let n = $FILE.length, i = 1;
    D = [];
    for (const _ of rep(n)) {
        D.push(Math.floor($FILE[i]));
        i++;
    }
    $FILE = [];
}

function tip(text) {
    uTip = text;
    uTipV++;
    uTipOn = 1;
}

function errText(code) {
    let t = 'JPEG 그림이 아닙니다';
    if (code == 2) t = '파일이 중간에 끊겼습니다';
    if (code == 3 || code == 8) t = '파일이 깨졌습니다';
    if (code == 4) t = '읽지 못하는 종류입니다 (12비트 · 산술 부호 · 무손실)';
    if (code == 5) t = '읽지 못하는 색 구성입니다 (CMYK 등)';
    if (code == 6) t = '크기가 0인 그림입니다';
    if (code == 7) t = '그림이 너무 큽니다 (4천만 화소까지)';
    return t;
}

function info() {
    let t = str(uName, ' · ', jW, '×', jH), cap = CAPS[uCapI + 1];
    if (jMode == 1) t = str(t, ' 흑백');
    else if (jMode == 2) t = str(t, ' 4:4:4');
    else if (jMode == 3) t = str(t, ' 4:2:0');
    else if (jMode == 4) t = str(t, ' 4:2:2');
    if (jProg == 1) t = str(t, ' 프로그레시브');
    if (jSmooth == 0 && (jMode == 3 || jMode == 4)) t = str(t, ' (빠른 색)');
    // (a runner whose clock stands still within a frame has no time to show)
    if (uMs > 0) t = str(t, ' · 한 장 ', uMs, ' ms');
    if (uStill == 0) {
        if (uCount > 0) t = str(t, ' · ', uIdx, '/', uCount);
        else t = str(t, ' · ', uIdx);
        t = str(t, ' · 초당 ', Math.round(uFps * 10) / 10, '장');
        if (cap == 0) t = str(t, ' (목표: 최대)');
        else t = str(t, ' (목표 ', cap, ')');
        if (uPlay == 0) t = str(t, ' · 멈춤');
    }
    if (uWarn != 0) t = str(t, ' · ', errText(uWarn));
    if (uPen == 1) {
        if (uStill == 0) t = str(t, '\n스페이스 멈춤 · ← → 한 장씩 · ↑ ↓ 목표 속도 · Q 색 확대 방식 · R 예제 · H 글 숨김');
        else t = str(t, '\nQ 색 확대 방식 · R 예제 · H 글 숨김');
    } else if (uStill == 0) t = str(t, '\n스페이스 멈춤 · ← → 한 장씩 · ↑ ↓ 목표 속도 · O 파일 열기(끌어다 놓아도 됨) · Q 색 확대 방식 · R 예제 · H 글 숨김');
    else t = str(t, '\nO 파일 열기(끌어다 놓아도 됨) · Q 색 확대 방식 · R 예제 · H 글 숨김');
    t = str(t, '\n실시간: 보내는 사람 ', SENDER, ' · S 보내기 · N 보내는 사람 바꾸기 · G 받은 것 보기');
    if (nTx != 0 && nTx != 5) t = str(t, ' · 보내는 중 ', idiv(nTxAck * 100, nTxChunks), '%');
    else if (nRxChunks > 0 && nRxGot < nRxChunks) t = str(t, ' · 받는 중 ', idiv(nRxGot * 100, nRxChunks), '%');
    else if (nNote != ' ') t = str(t, ' · ', nNote);
    if (uPen == 1) t = str(t, '\n붓으로 그리는 작은 화면입니다. 큰 화면 · 파일 열기 · 소켓 송출은 엔트리 가속기에서 됩니다');
    else t = str(t, '\n송출: Y 유튜브(탭) · B 화면 · 1~4 크기 · V 보기 · C 서버');
    if ($SOCKET_STATE == 1) t = str(t, ' · 서버에 연결 중');
    else if ($SOCKET_STATE == 2) t = str(t, ' · 서버 연결됨');
    if (sCast != 0 && $CAPTURE_STATE == 2) {
        if (sVia == 1) t = str(t, ' · 송출 중 (가로 ', WIDTHS[sWI + 1], '까지)');
        else t = str(t, ' · 송출 중 (실시간 변수, 가로 ', idiv(WIDTHS[sWI + 1], 2), '까지)');
    } else if (sCast != 0) t = str(t, ' · 화면을 고르는 중');
    else if ($SOCKET_STATE == 2 && sFrom != ' ') t = str(t, ' · ', sFrom, ' 송출 중');
    else if ($SOCKET_STATE != 2 && lFrom != ' ') t = str(t, ' · ', lFrom, ' 송출 중');
    if (sWatch == 0) t = str(t, ' · 보기 꺼짐');
    uInfo = t;
    uInfoV++;
}

// The picture at uPos to the screen. At the end of the file it starts over with the first one.
function showNext() {
    let t0 = timer();
    if (uCount > 0 && uIdx >= uCount) { uPos = FR[1]; uIdx = 0; }
    if (uIdx == 1 && uCount == 0) {
        // Is there a second picture, and of the same size? (a photograph may carry a small copy
        // of itself after its end: that is no film)
        jPeek = 1;
        decode(uPos);
        jPeek = 0;
        if (jErr != 0 || jW != uW0 || jH != uH0) { uCount = 1; uStill = 1; }
    }
    if (uStill == 0) {
        decode(uPos);
        if (jErr == 1) {
            if (uIdx == 0) { uErr = 1; uStill = 1; }
            else {
                // that was the last one
                uCount = uIdx;
                uPos = FR[1];
                uIdx = 0;
                decode(uPos);
            }
        }
        if (uErr == 0) {
            if (uIdx == 0 && uCount == 0) {
                uW0 = jW; uH0 = jH;
                // nothing of the first picture can be shown: nothing to play
                if (jErr == 3 || jErr == 4 || jErr == 5 || jErr == 6 || jErr == 7) { uErr = jErr; uStill = 1; }
            }
            uWarn = jErr;
            uIdx++;
            if (uIdx > FR.length) FR.push(jStart);
            uPos = jEnd;
            uMs = Math.round((timer() - t0) * 1000);
            uN++;
        }
    }
    if (uErr != 0) tip(errText(uErr));
}

// the picture `idx` again (or for the first time)
function showAt(idx) {
    if (idx >= 1 && idx <= FR.length) {
        uPos = FR[idx];
        uIdx = idx - 1;
        uStill = 0;
        showNext();
        if (uCount == 1) uStill = 1;
        info();
    }
}

// what is in D from its start
function openData() {
    netCancel();
    if (uLive == 1) {
        // something else was asked for: the live pictures stay away until V
        uLive = 0;
        sWatch = 0;
    }
    FR = [];
    uPos = 1; uIdx = 0; uCount = 0; uStill = 0; uErr = 0; uWarn = 0; uPlay = 1;
    uFps = 0; uN = 0; uT0 = timer(); uNext = timer();
    uTipOn = 0;
    showNext();
    if (uStill == 0) showNext();
    info();
}

function keys() {
    M_EDGE(key('79'), p79, h79);
    if (hit == 1) {
        if (uPen == 1) netNote('파일 열기는 엔트리 가속기에서만 됩니다');
        else $FILE_OPEN = '.jpg,.jpeg,.jfif,.mjpeg,.mjpg,.avi';
    }
    M_EDGE(key('72'), p72, h72);
    if (hit == 1) uShow = 1 - uShow;
    M_EDGE(key('67'), p67, h67);
    if (hit == 1 && nAsk == 0) {
        if (uPen == 1) netNote('소켓 송출은 엔트리 가속기에서만 됩니다');
        else connectKey();
    }
    M_EDGE(key('66'), p66, h66);
    if (hit == 1 && uPen == 0) castKey(1);
    M_EDGE(key('89'), p89, h89);
    if (hit == 1 && uPen == 0) castKey(2);
    M_EDGE(key('86'), p86, h86);
    if (hit == 1) {
        sWatch = 1 - sWatch;
        if (sWatch == 1) netNote('송출 보기를 켰습니다');
        else netNote('송출 보기를 껐습니다');
    }
    M_EDGE(key('49'), p49, h49);
    if (hit == 1) sizeKey(0);
    M_EDGE(key('50'), p50, h50);
    if (hit == 1) sizeKey(1);
    M_EDGE(key('51'), p51, h51);
    if (hit == 1) sizeKey(2);
    M_EDGE(key('52'), p52, h52);
    if (hit == 1) sizeKey(3);
    M_EDGE(key('83'), p83, h83);
    if (hit == 1 && uPhase == 1 && uLive == 0) netSend(uName);
    M_EDGE(key('78'), p78, h78);
    if (hit == 1 && nAsk == 0) nAsk = 1;
    M_EDGE(key('71'), p71, h71);
    if (hit == 1 && uPhase == 1) {
        if (nRxChunks > 0 && nRxGot == nRxChunks) nRxReady = 1;
        else netNote('받은 것이 없습니다');
    }
    M_EDGE(key('82'), p82, h82);
    if (hit == 1 && uPhase == 1) {
        netCancel();
        D = [];
        uItem = 0;
        uName = '예제';
        uPhase = 0;
    }
    if (uPhase == 1 && uErr == 0) {
        M_EDGE(key('81'), p81, h81);
        if (hit == 1) {
            jFancy = 1 - jFancy;
            if (uLive == 0 && (uStill == 1 || uPlay == 0)) showAt(uIdx);
            else info();
        }
        if (uStill == 0) {
            M_EDGE(key('38'), p38, h38);
            if (hit == 1 && uCapI < 9) { uCapI++; uNext = timer(); info(); }
            M_EDGE(key('40'), p40, h40);
            if (hit == 1 && uCapI > 0) { uCapI--; uNext = timer(); info(); }
        }
        if (uStill == 0 && uLive == 0) {
            M_EDGE(key('32'), p32, h32);
            if (hit == 1) {
                uPlay = 1 - uPlay;
                uNext = timer();
                info();
            }
            M_EDGE(key('39'), p39, h39);
            if (hit == 1 && uPlay == 0) { showNext(); info(); }
            M_EDGE(key('37'), p37, h37);
            if (hit == 1 && uPlay == 0) {
                if (uIdx > 1) showAt(uIdx - 1);
                else if (uCount > 1) showAt(uCount);
            }
        }
    }
}

function forgetKeys() {
    p32 = 0; p37 = 0; p39 = 0; p38 = 0; p40 = 0; p79 = 0; p81 = 0; p72 = 0; p82 = 0; p83 = 0; p78 = 0; p71 = 0;
    p67 = 0; p66 = 0; p89 = 0; p86 = 0; p49 = 0; p50 = 0; p51 = 0; p52 = 0;
}

function step() {
    let now = timer(), cap = CAPS[uCapI + 1], i = 0;
    // (while a name or an address is typed the keys are letters: what was pressed then is forgotten)
    if (nAsk != 0) uAsked = 1;
    else if (uAsked == 1) {
        uAsked = 0;
        forgetKeys();
    } else keys();
    netScan();
    if (uPhase == 1) streamStep();
    if (uPhase == 1 && (uNetV != nNoteV + nTxAck + nRxGot + nTx + $SOCKET_STATE * 1000 + $CAPTURE_STATE * 10000) && now - uNetT > 0.25) {
        uNetV = nNoteV + nTxAck + nRxGot + nTx + $SOCKET_STATE * 1000 + $CAPTURE_STATE * 10000;
        uNetT = now;
        if (uErr == 0 && uIdx > 0) info();
        else tip(nNote);
    }
    if (uPhase == 0) {
        // the sample, a part a frame so that the count can be seen
        if (SMP.length == 0) { uPhase = 1; tip('예제가 없는 판입니다. JPEG 파일을 여기에 끌어다 놓거나 O를 눌러 고르세요'); }
        else {
            i = 0;
            while (i < 40 && uItem < SMP.length) {
                uItem++;
                unpack(SMP[uItem]);
                i++;
            }
            tip(str('예제를 푸는 중 ', idiv(uItem * 100, SMP.length), '%'));
            if (uItem >= SMP.length) {
                uPhase = 1;
                uCapI = SMPCAP;
                openData();
            }
        }
    } else if (uPhase == 3) {
        // what was received, a part a frame
        i = 0;
        while (i < 40 && uItem < RXT.length) {
            uItem++;
            unpack(RXT[uItem]);
            i++;
        }
        tip(str(nRxName, ' 받은 것을 푸는 중 ', idiv(uItem * 100, RXT.length), '%'));
        if (uItem >= RXT.length) {
            while (D.length > nRxBytes) D.removeAt(D.length);
            uName = nRxName;
            uPhase = 1;
            openData();
            netNote(str(SENDER, '에게서 받았습니다'));
        }
    } else if (uPhase == 2) {
        takeFile();
        uName = $FILE_NAME;
        uPhase = 1;
        openData();
    } else if (uPhase == 1) {
        if (nRxReady == 1) {
            nRxReady = 0;
            netCancel();
            D = [];
            uItem = 0;
            uPhase = 3;
        } else if ($FILE_N != uSeen) {
            // (the copy takes a moment for a long film: say so first)
            uSeen = $FILE_N;
            uPhase = 2;
            tip(str($FILE_NAME, ' 읽는 중…'));
        } else if (uLive == 0 && uStill == 0 && uPlay == 1 && now >= uNext) {
            showNext();
            if (cap == 0) uNext = now;
            else {
                uNext = uNext + 1 / cap;
                if (uNext < now) uNext = now;
            }
            if (now - uT0 >= 0.5) {
                uFps = uN / (now - uT0);
                uN = 0;
                uT0 = now;
                info();
            }
        }
    }
}

on('start', 'main', function () {
    setup();
    timerStart();
    timerHide();
    if ($ACCEL != 1) {
        // not the accelerator: the brush draws the pictures, if the runner is quick enough for them at all
        uPen = 1;
        nK = 1;
        if (probe() > 0.2) {
            uPhase = 9;
            tip('이 작품은 크롬 확장 프로그램 "엔트리 가속기"(또는 tessvm)에서 돕니다');
        }
    }
    if (uPhase != 9) {
        if (uPen == 0) autoConnect();
        for (;;) {
            step();
        }
    }
});

on('start', 'info', function () {
    let seen = 0;
    hide();
    effect('transparency', 30);
    for (;;) {
        if (seen != uInfoV) {
            seen = uInfoV;
            write(uInfo);
        }
        if (uShow == 1 && uPhase == 1 && uErr == 0 && uIdx > 0) show();
        else hide();
    }
});

on('start', 'tip', function () {
    let seen = 0;
    hide();
    for (;;) {
        if (seen != uTipV) {
            seen = uTipV;
            write(uTip);
        }
        if (uTipOn == 1) show();
        else hide();
    }
});

on('key:32', 'main', function () { M_PRESS(p32, h32); });
on('key:37', 'main', function () { M_PRESS(p37, h37); });
on('key:38', 'main', function () { M_PRESS(p38, h38); });
on('key:39', 'main', function () { M_PRESS(p39, h39); });
on('key:40', 'main', function () { M_PRESS(p40, h40); });
on('key:72', 'main', function () { M_PRESS(p72, h72); });
on('key:79', 'main', function () { M_PRESS(p79, h79); });
on('key:81', 'main', function () { M_PRESS(p81, h81); });
on('key:82', 'main', function () { M_PRESS(p82, h82); });
on('key:71', 'main', function () { M_PRESS(p71, h71); });
on('key:78', 'main', function () { M_PRESS(p78, h78); });
on('key:83', 'main', function () { M_PRESS(p83, h83); });
on('key:67', 'main', function () { M_PRESS(p67, h67); });
on('key:66', 'main', function () { M_PRESS(p66, h66); });
on('key:89', 'main', function () { M_PRESS(p89, h89); });
on('key:86', 'main', function () { M_PRESS(p86, h86); });
on('key:49', 'main', function () { M_PRESS(p49, h49); });
on('key:50', 'main', function () { M_PRESS(p50, h50); });
on('key:51', 'main', function () { M_PRESS(p51, h51); });
on('key:52', 'main', function () { M_PRESS(p52, h52); });
