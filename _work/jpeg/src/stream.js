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

function castStop() {
    if (sCast != 0) {
        sCast = 0;
        $CAPTURE_ON = 0;
        $CAPTURE_SEND = 0;
        $SOCKET_SAY = str('JS0|', sName);
        netNote('송출을 끝냈습니다');
    }
}

// B (kind 1: the screen) and Y (kind 2: a tab)
function castKey(kind) {
    let cap = CAPS[uCapI + 1];
    if (sCast != 0) castStop();
    else if ($SOCKET_STATE != 2) netNote('먼저 C로 중계 서버에 연결하세요');
    else {
        sName = nickname();
        if (sName == ' ' || strlen(sName) == 0) sName = SENDER;
        if (sName != SENDER) netNote(str('보내는 사람은 ', SENDER, '입니다 (나: ', sName, '). N으로 바꿀 수 있습니다'));
        else {
            if (cap == 0) cap = 30;
            $CAPTURE_W = WIDTHS[sWI + 1];
            $CAPTURE_Q = 60;
            $CAPTURE_FPS = cap;
            $CAPTURE_SEND = 1;
            $CAPTURE_ON = kind;
            sCast = kind;
            sCapSeen = $CAPTURE_N;
            sSayT = timer();
            $SOCKET_SAY = str('JS1|', sName);
            if (kind == 2) netNote('보낼 탭을 고르세요 (유튜브를 연 탭)');
            else netNote('보낼 화면을 고르세요');
        }
    }
}

function sizeKey(i) {
    sWI = i;
    $CAPTURE_W = WIDTHS[sWI + 1];
    netNote(str('송출 크기: 가로 ', WIDTHS[sWI + 1], '까지'));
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
        } else {
            if (cap == 0) cap = 30;
            $CAPTURE_FPS = cap;
            if (now - sSayT > 2) {
                sSayT = now;
                $SOCKET_SAY = str('JS1|', sName);
            }
        }
    }
    if (sWatch == 1) {
        if (sCast != 0) {
            // the sender sees what goes out
            if ($CAPTURE_N != sCapSeen) {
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
