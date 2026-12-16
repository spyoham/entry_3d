// Sending the open file to everybody who has the work open, and receiving it, through a
// real-time list (Entry keeps such a list on its server and hands every change to all viewers).
//
// SENDER is the nickname of the one who sends: only that viewer's S key sends, and only what that
// nickname sent is taken. It can be changed while the work runs (N).
//
// The list NET holds one transmission: a head and the file as text, 64 values a character, in
// pieces of NCH characters. Every item starts with 'J', the transmission's number (7 digits) and
// the piece's number + 10000 (5 digits; the head is piece 0). After that the head has the bytes
// + 1000000000 (10), the pieces + 10000 (5), the length of the sender's name + 100 (3), the
// sender's name and the file's name. A transmission is added at the end; when it is all there
// the sender takes away what is before it (taking away is slow: every item waits for the
// server's answer), so the list holds the last transmission and, for a while, older ones.
// The pieces are sent by several scripts at once (build.mjs writes them, see WORKERS there): a
// script gets one item a frame into a real-time list. They may arrive in any order.

let NET = [];               // the real-time list
let RXT = [];               // the pieces received
let SENDER = '코딩재미있어';
let nMe = ' ';              // this viewer's nickname
// sending: nTx 0 no, 2 the head, 3 the pieces, 4 waiting for the last answers, 5 taking away what was there before
let nTx = 0, nTxId = 0, nTxSent = 0, nTxChunks = 0, nTxBytes = 0, nTxAck = 0, nTxT = 0, nTxName = ' ';
let nTxBase = 0;            // the items the list had before the transmission
let nTxOld = 0;             // the items before the transmission's head that are still to be taken away
// receiving
let nScan = 0, nMark = ' ';     // the items looked at, and how the last of them began
let nRxId = 0, nRxChunks = 0, nRxGot = 0, nRxBytes = 0, nRxName = ' ';
let nRxDone = 0;            // the transmission that is all there
let nRxReady = 0;           // 1: RXT is to be shown
let nAsk = 0;               // 1: the sender's name is to be asked, 3: the relay's address (stream.js), 2: one of them is being asked
let nK = 30;                // pieces a script sends before it gives the frame away (1 where a write does not wait: tessvm)
let nNote = ' ', nNoteV = 0;    // what happened last, for the screen

function netNote(text) {
    nNote = text;
    nNoteV++;
}

// The piece k (1: the first) of D as text.
function txChunk(k) {
    let i = (k - 1) * NCH * 3 / 4 + 1, n = D.length, t = '', v = 0, c = 0;
    while (c < NCH && i <= n) {
        if (i + 2 <= n) v = D[i] * 65536 + D[i + 1] * 256 + D[i + 2];
        else if (i + 1 <= n) v = D[i] * 65536 + D[i + 1] * 256;
        else v = D[i] * 65536;
        t = str(t, charAt(B64, idiv(v, 262144) + 1), charAt(B64, idiv(v, 4096) % 64 + 1), charAt(B64, idiv(v, 64) % 64 + 1), charAt(B64, v % 64 + 1));
        i += 3;
        c += 4;
    }
    return t;
}

// The S key: the file in D is to be sent.
function netSend(name) {
    nMe = nickname();
    if (nTx != 0 && nTx != 5) netNote('보내는 중입니다');
    else if (nMe != SENDER) netNote(str('보내는 사람은 ', SENDER, '입니다 (나: ', nMe, '). N으로 바꿀 수 있습니다'));
    else if (D.length == 0) netNote('보낼 파일이 없습니다');
    else if (D.length > NTXMAX) netNote(str('보내기에는 너무 큽니다 (', idiv(NTXMAX, 1048576), ' MB까지)'));
    else {
        nTxId = Math.floor(rand(1000000, 9999999));
        nTxBytes = D.length;
        nTxChunks = idiv(nTxBytes * 4 + NCH * 3 - 1, NCH * 3);
        nTxSent = 0;
        nTxName = name;
        nTxT = timer();
        nTxAck = 0;
        nTxBase = NET.length;
        nTx = 2;
        netNote('보내기 시작');
    }
}

function netCancel() {
    if (nTx == 5) nTx = 0;
    else if (nTx != 0) {
        nTx = 0;
        netNote('보내기를 그만두었습니다');
    }
}

// What is new in the list. A little every frame.
function netScan() {
    let n = NET.length, count = 0, t = '', id = 0, seq = 0, sl = 0, len = 0;
    // not the list that was looked at (it was emptied, or all of it came anew): from its start
    if (nScan > n) nScan = 0;
    else if (nScan > 0) {
        if (substr(NET[nScan], 1, 13) != nMark) nScan = 0;
    }
    while (nScan < n && count < 300) {
        nScan++;
        count++;
        t = NET[nScan];
        len = strlen(t);
        if (len > 13 && charAt(t, 1) == 'J') {
            id = substr(t, 2, 8) * 1;
            seq = substr(t, 9, 13) * 1 - 10000;
            if (seq == 0 && len > 31) {
                sl = substr(t, 29, 31) * 1 - 100;
                if (id != nTxId && id != nRxDone && len > 31 + sl && substr(t, 32, 31 + sl) == SENDER) {
                    nRxId = id;
                    nRxBytes = substr(t, 14, 23) * 1 - 1000000000;
                    nRxChunks = substr(t, 24, 28) * 1 - 10000;
                    nRxName = substr(t, 32 + sl, len);
                    nRxGot = 0;
                    RXT = [];
                    for (const _ of rep(nRxChunks)) RXT.push('');
                }
            } else if (id == nRxId && id != nRxDone && seq >= 1 && seq <= nRxChunks) {
                if (strlen(RXT[seq]) == 0) {
                    RXT[seq] = substr(t, 14, len);
                    nRxGot++;
                }
                if (nRxGot == nRxChunks) {
                    nRxDone = nRxId;
                    nRxReady = 1;
                }
            }
        }
    }
    if (nScan > 0) nMark = substr(NET[nScan], 1, 13);
}

// Where the head of this viewer's transmission is in the list (0: it is not there).
function netHead() {
    let i = 1, n = NET.length, at = 0, mark = str('J', nTxId, 10000);
    while (i <= n && at == 0) {
        if (substr(NET[i], 1, 13) == mark) at = i;
        i++;
    }
    return at;
}

// The sender's name was changed: what the list holds is looked at again.
function netSender(name) {
    if (strlen(name) > 0 && name != SENDER) {
        SENDER = name;
        nScan = 0;
        nRxId = 0;
        nRxDone = 0;
        nRxGot = 0;
        nRxChunks = 0;
    }
    netNote(str('보내는 사람: ', SENDER));
}

// The writes to the list are here, in a script of their own: a write to a real-time list waits
// for the server's answer, and the pictures go on meanwhile.
on('start', 'net', function () {
    let k = 0;
    for (;;) {
        if (nAsk == 1) {
            nAsk = 2;
            ask(str('보내는 사람의 닉네임 (지금: ', SENDER, ')'));
            netSender(answer());
            hideAnswer();
            nAsk = 0;
        }
        if (nAsk == 3) {
            nAsk = 2;
            ask(str('중계 서버 주소: https://… (socket.io) 또는 ws://… (비워 두면 ', SOCKADDR, ')'));
            if (strlen(answer()) > 0) SOCKADDR = answer();
            hideAnswer();
            $SOCKET_URL = SOCKADDR;
            netNote(str(SOCKADDR, '에 연결합니다'));
            nAsk = 0;
        }
        if (lSay != 0) {
            k = lSay;
            lSay = 0;
            if (k == 1) LVWHO = str('1|', sName);
            else LVWHO = str('0|', sName);
        }
        if (nTx == 2) {
            NET.push(str('J', nTxId, 10000, 1000000000 + nTxBytes, 10000 + nTxChunks, 100 + strlen(nMe), nMe, nTxName));
            nTxT = timer();
            nTx = 3;
        } else if (nTx == 3) {
            // the server's answers: the items that are in the list (the head is one)
            if (NET.length - nTxBase - 1 > nTxAck) {
                nTxAck = NET.length - nTxBase - 1;
                nTxT = timer();
            }
            // (the pieces: the scripts at the end)
            if (nTxSent >= nTxChunks) nTx = 4;
            else if (timer() - nTxT > 15) {
                nTx = 0;
                netNote('서버가 받지 않아 보내기를 그만두었습니다');
            }
        } else if (nTx == 4) {
            if (NET.length - nTxBase > nTxChunks) {
                nTxAck = nTxChunks;
                nTxOld = netHead() - 1;
                nTx = 5;
                netNote(str('다 보냈습니다: ', nTxName));
            } else if (timer() - nTxT > 15) {
                nTx = 0;
                netNote('서버의 답이 오지 않습니다');
            } else if (NET.length - nTxBase - 1 > nTxAck) {
                nTxAck = NET.length - nTxBase - 1;
                nTxT = timer();
            }
        } else if (nTx == 5) {
            // (the first item again and again: each of these waits for the server's answer)
            k = 0;
            while (nTx == 5 && nTxOld > 0 && NET.length > nTxChunks + 1 && k < 20) {
                NET.removeAt(1);
                nTxOld--;
                k++;
            }
            if (nTx == 5 && k < 20) nTx = 0;
        }
    }
});
