// Live pictures through a socket: a viewer shows the screen, a window or a tab (a YouTube tab,
// say) and everybody connected to the same relay (relay.mjs) sees it.
//
// The runner takes the pictures of the screen, makes JPEGs of them and sends each through the
// socket as one message of bytes ($CAPTURE_SEND; it has to be the runner: this work stands still
// while its page is not seen, and it is not seen while the sender looks at what is shown). The
// work says who is sending with a message of text, "JS1|name" (and "JS0|name" at the end), and
// on the receiving side it decodes every picture that comes. As with the real-time list, only
// what SENDER sends is shown. A viewer without a nickname (a work file, not signed in) sends
// under the name SENDER.
//
// Without a relay the pictures go through Entry's real-time variables instead, so that Y alone is
// enough: LVWHO says who is sending ("1|name", "0|name" at the end) and LV1..LV6 hold one picture
// as text, 64 values a character, in pieces of NCH characters: 'L', the picture's number (7
// digits), the number of pieces (1 digit), the piece's number (1 digit), the text. Each piece is
// written by a script of its own (build.mjs writes them: a write to a real-time variable waits
// for the server's answer), and a picture is shown when all its pieces carry the same number.
// These pictures are small (half the width, and as coarse as it takes to fit in six pieces).
// SRV (build.mjs --server) is a relay that every viewer connects to at the start, without typing.

let $SOCKET_URL = '', $SOCKET_STATE = 0, $SOCKET_N = 0, $SOCKET_TEXT = '', $SOCKET_TEXT_N = 0, $SOCKET_SAY = '';
let $SOCKET_IN = [];
let $CAPTURE_ON = 0, $CAPTURE_STATE = 0, $CAPTURE_N = 0, $CAPTURE_W = 0, $CAPTURE_Q = 0, $CAPTURE_FPS = 0, $CAPTURE_SEND = 0;
let $CAPTURE = [];
let SOCKADDR = 'ws://localhost:8787/jpeg';
let WIDTHS = [640, 960, 1280, 1920];
let sCast = 0;              // 1: this viewer is sending the screen, 2: a tab
let sName = ' ';            // the name it sends under
let sFrom = ' ';            // who the relay's pictures are from
let sWatch = 1;             // 0: the viewer turned the live pictures away
let sWI = 2;                // which of WIDTHS
let sSeenN = 0, sSeenT = 0, sCapSeen = 0, sSayT = 0, sWas = 0;
let uLive = 0;              // 1: live pictures are on the screen
let uLiveT = 0;
let LVWHO = ' ', LV1 = ' ', LV2 = ' ', LV3 = ' ', LV4 = ' ', LV5 = ' ', LV6 = ' ';
let LT = [' ', ' ', ' ', ' ', ' ', ' '];    // the pieces of the picture that is being sent
let LGO = [0, 0, 0, 0, 0, 0];               // 1: the script of that piece is to write it
let sVia = 0;               // how this viewer sends: 1 the relay, 2 the real-time variables
let lTxN = 0, lTxLeft = 0, lTxSeen = 0, lTxT = 0, lQ = 45;
let lSay = 0;               // 1: LVWHO is to say that it starts, 2: that it ended
let lWho = ' ', lFrom = ' ', lSeen = ' ';

function autoConnect() {
    if (strlen(SRV) > 3) {
        SOCKADDR = SRV;
        $SOCKET_URL = SRV;
        netNote('송출 서버에 연결합니다');
    }
}

function lvGet(i) {
    let t = LV1;
    if (i == 2) t = LV2;
    if (i == 3) t = LV3;
    if (i == 4) t = LV4;
    if (i == 5) t = LV5;
    if (i == 6) t = LV6;
    return t;
}

// The sender's side of the real-time variables: the newest picture, when the one before is out.
function liveSend() {
    let n = 0, i = 0, m = 0, k = 0, now = timer();
    if (lTxLeft > 0 && now - lTxT > 5) {
        // no answer: that picture is given up
        lTxLeft = 0;
        k = 1;
        for (const _ of rep(6)) { LGO[k] = 0; k++; }
        netNote('실시간 서버의 답이 늦습니다');
    }
    if (lTxLeft <= 0 && $CAPTURE_N != lTxSeen) {
        lTxSeen = $CAPTURE_N;
        m = idiv($CAPTURE.length * 4 + NCH * 3 - 1, NCH * 3);
        if (m > 6) {
            // too much for the six pieces: coarser, and this one is left out
            lQ = lQ - 8;
            if (lQ < 12) lQ = 12;
        } else if (m > 0) {
            if (m == 6 && lQ > 12) lQ = lQ - 2;
            else if (m <= 4 && lQ < 60) lQ++;
            // (the macro uses n and i)
            M_LIVE($CAPTURE);
            lTxN++;
            k = 1;
            for (const _ of rep(m)) {
                LT[k] = str('L', 1000000 + lTxN % 9000000, m, k, txChunk(k));
                k++;
            }
            k = 1;
            for (const _ of rep(m)) { LGO[k] = 1; k++; }
            lTxLeft = m;
            lTxT = now;
            if (sWatch == 1) liveDecode(sName);
        }
        $CAPTURE_Q = lQ;
    }
}

// The receiving side of the real-time variables.
function liveTake() {
    let t = LVWHO, id = '', n = 0, k = 0, ok = 1;
    if (t != lWho) {
        lWho = t;
        if (strlen(t) > 2) {
            if (substr(t, 1, 2) == '1|') {
                lFrom = substr(t, 3, strlen(t));
                if (lFrom == SENDER) netNote(str(lFrom, '의 송출을 받습니다'));
            } else if (lFrom == substr(t, 3, strlen(t))) {
                if (lFrom == SENDER) netNote(str(lFrom, '의 송출이 끝났습니다'));
                lFrom = ' ';
            }
        }
    }
    if (lFrom == SENDER && sWatch == 1 && strlen(LV1) > 10) {
        id = substr(LV1, 1, 8);
        if (id != lSeen) {
            n = substr(LV1, 9, 9) * 1;
            k = 2;
            while (k <= n) {
                if (substr(lvGet(k), 1, 8) != id) ok = 0;
                k++;
            }
            if (ok == 1 && n >= 1 && n <= 6) {
                lSeen = id;
                D = [];
                k = 1;
                for (const _ of rep(n)) {
                    t = lvGet(k);
                    unpack(substr(t, 11, strlen(t)));
                    k++;
                }
                liveDecode(lFrom);
            }
        }
    }
}

function castStop() {
    if (sCast != 0) {
        sCast = 0;
        $CAPTURE_ON = 0;
        $CAPTURE_SEND = 0;
        if (sVia == 1) $SOCKET_SAY = str('JS0|', sName);
        else lSay = 2;
        sVia = 0;
        netNote('송출을 끝냈습니다');
    }
}

// B (kind 1: the screen) and Y (kind 2: a tab)
function castKey(kind) {
    let cap = CAPS[uCapI + 1];
    if (sCast != 0) castStop();
    else if ($SOCKET_STATE == 1) netNote('서버에 연결하는 중입니다. 잠시 뒤에 다시 누르세요');
    else {
        sName = nickname();
        if (sName == ' ' || strlen(sName) == 0) sName = SENDER;
        if (sName != SENDER) netNote(str('보내는 사람은 ', SENDER, '입니다 (나: ', sName, '). N으로 바꿀 수 있습니다'));
        else {
            if (cap == 0) cap = 30;
            if ($SOCKET_STATE == 2) {
                // through the relay
                sVia = 1;
                $CAPTURE_W = WIDTHS[sWI + 1];
                $CAPTURE_Q = 60;
                $CAPTURE_FPS = cap;
                $CAPTURE_SEND = 1;
                $SOCKET_SAY = str('JS1|', sName);
            } else {
                // no relay: through the real-time variables
                sVia = 2;
                $CAPTURE_W = idiv(WIDTHS[sWI + 1], 2);
                $CAPTURE_Q = lQ;
                $CAPTURE_FPS = 10;
                $CAPTURE_SEND = 0;
                lTxLeft = 0;
                lTxSeen = $CAPTURE_N;
                lSay = 1;
            }
            $CAPTURE_ON = kind;
            sCast = kind;
            sCapSeen = $CAPTURE_N;
            sSayT = timer();
            if (kind == 2) netNote('보낼 탭을 고르세요 (유튜브를 연 탭)');
            else netNote('보낼 화면을 고르세요');
        }
    }
}

function sizeKey(i) {
    sWI = i;
    if (sVia == 2) $CAPTURE_W = idiv(WIDTHS[sWI + 1], 2);
    else $CAPTURE_W = WIDTHS[sWI + 1];
    if ($SOCKET_STATE == 2) netNote(str('송출 크기: 가로 ', WIDTHS[sWI + 1], '까지'));
    else netNote(str('송출 크기: 가로 ', idiv(WIDTHS[sWI + 1], 2), '까지'));
}

// C: connect (the address is asked in the script of net.js) or disconnect
function connectKey() {
    if ($SOCKET_STATE == 0) {
        // (emptied first: the runner connects when the address changes)
        $SOCKET_URL = '';
        nAsk = 3;
    } else {
        castStop();
        $SOCKET_URL = '';
        sFrom = ' ';
        sWas = 0;
        netNote('중계 서버와 끊었습니다');
    }
}

// The picture in D, which came just now, to the screen.
function liveDecode(name) {
    let t0 = timer();
    netCancel();
    if (uLive == 0) {
        uLive = 1;
        uIdx = 0;
        uN = 0;
        uT0 = t0;
        uFps = 0;
    }
    decode(1);
    uErr = 0;
    uStill = 0;
    uCount = 0;
    uTipOn = 0;
    uWarn = jErr;
    if (jErr == 1) uWarn = 0;
    uIdx++;
    uName = str('송출 ', name);
    uMs = Math.round((timer() - t0) * 1000);
    uN++;
    if (t0 - uT0 >= 0.5) {
        uFps = uN / (t0 - uT0);
        uN = 0;
        uT0 = t0;
        info();
    } else if (uIdx == 1) info();
}

function M_LIVE(L) {
    n = L.length;
    i = 1;
    D = [];
    for (const _ of rep(n)) {
        D.push(Math.floor(L[i]));
        i++;
    }
}

// Every frame while something is on the screen.
function streamStep() {
    let now = timer(), t = '', n = 0, i = 0, cap = CAPS[uCapI + 1];
    if ($SOCKET_TEXT_N != sSeenT) {
        sSeenT = $SOCKET_TEXT_N;
        t = $SOCKET_TEXT;
        if (strlen(t) > 4) {
            if (substr(t, 1, 4) == 'JS1|') {
                if (sFrom != substr(t, 5, strlen(t))) {
                    sFrom = substr(t, 5, strlen(t));
                    if (sFrom == SENDER) netNote(str(sFrom, '의 송출을 받습니다'));
                    else netNote(str(sFrom, '의 송출은 받지 않습니다 (보내는 사람: ', SENDER, ')'));
                }
            } else if (substr(t, 1, 4) == 'JS0|') {
                if (sFrom == substr(t, 5, strlen(t))) {
                    netNote(str(sFrom, '의 송출이 끝났습니다'));
                    sFrom = ' ';
                }
            }
        }
    }
    if ($SOCKET_STATE == 2) sWas = 1;
    else if ($SOCKET_STATE == 0 && sWas == 1) {
        // the relay went away
        sWas = 0;
        castStop();
        $SOCKET_URL = '';
        sFrom = ' ';
        netNote('중계 서버와의 연결이 끊겼습니다');
    }
    if (sCast != 0) {
        if ($CAPTURE_ON == 0) {
            // the browser ended it (the viewer stopped sharing, or chose nothing)
            castStop();
        } else if (sVia == 1) {
            if (cap == 0) cap = 30;
            $CAPTURE_FPS = cap;
            if (now - sSayT > 2) {
                sSayT = now;
                $SOCKET_SAY = str('JS1|', sName);
            }
        } else liveSend();
    }
    if (sCast == 0 && $SOCKET_STATE != 2) liveTake();
    if (sWatch == 1) {
        if (sCast != 0) {
            // the sender sees what goes out
            if (sVia == 1 && $CAPTURE_N != sCapSeen) {
                sCapSeen = $CAPTURE_N;
                M_LIVE($CAPTURE);
                liveDecode(sName);
            }
        } else if ($SOCKET_N != sSeenN) {
            sSeenN = $SOCKET_N;
            if (sFrom == SENDER) {
                M_LIVE($SOCKET_IN);
                liveDecode(sFrom);
            }
        }
    }
}
