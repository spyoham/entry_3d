// 멀티터치 시연
//
// 엔트리에는 "손가락이 몇 개인가"를 알려 주는 블록이 없고 마우스 좌표도 하나뿐이지만, '오브젝트를 클릭했을 때'와
// '클릭을 해제했을 때'는 손가락마다 따로 옵니다. 그래서 투명한 오브젝트를 화면 가득 늘어놓으면
// 어느 칸들이 지금 눌려 있는지 모두 알 수 있습니다.
//
//   센서(cell)  : 자기 번호를 리스트 [터치]에 적기만 합니다. 눌리면 번호, 떼면 -번호.
//   진행(main)  : [터치]를 차례로 읽어 [손가락](손가락마다 누르고 있는 칸)을 만들고, 화면마다 할 일을 합니다.
//   나머지      : 보여 주기만 합니다.

const COLS = 16;            // 센서 16칸 × 9줄 = 144개, 한 칸 30 × 30
const CELLS = 144;

// ---------------------------------------------------------------- 센서
let 터치 = [];               // 아직 안 읽은 일: 누름 = 칸 번호, 뗌 = -칸 번호
let cell$번호 = 0;

on('start', 'cell', function () {
    hide();
    cell$번호 = 0;
    while (cell$번호 < CELLS) {
        cell$번호 += 1;
        goto(cellX(cell$번호), cellY(cell$번호));
        cloneSelf();
    }
});
on('clone', 'cell', function () {
    waitSec((mod(cell$번호 - 1, COLS) + idiv(cell$번호 - 1, COLS)) * 0.03);     // 왼쪽 위부터 차례로 나타남
    센서모양();
    show();
});
on('objectClick', 'cell', function () {
    터치.push(cell$번호);
    if (화면 == 1 && cell$번호 > COLS) { costume('눌린 칸'); effect('transparency', 10); }
});
on('objectClickEnd', 'cell', function () {
    터치.push(0 - cell$번호);
    센서모양();
});
on('msg:화면 바뀜', 'cell', function () { 센서모양(); });

// 투명도 100이나 숨기기를 쓰면 눌리지 않습니다: 98이면 보이지 않으면서 눌립니다
function 센서모양() {
    if (화면 == 1 && cell$번호 > COLS) { costume('보이는 칸'); effect('transparency', 80); }
    else { costume('투명한 칸'); effect('transparency', 98); }
}
function cellX(n) { return mod(n - 1, COLS) * 30 - 225; }
function cellY(n) { return 120 - idiv(n - 1, COLS) * 30; }

// ---------------------------------------------------------------- 진행
let 화면 = 1;                                    // 1 터치 판, 2 화음, 3 핑퐁
let 손가락 = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];      // 손가락마다 누르고 있는 칸 (0 = 없음)
let 자리 = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1];        // 마지막으로 누른 칸 (떼도 남음)
let 누른횟수 = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
let 몇개 = 0;
let 최고 = 0;
let 변화 = 0;                                    // 손가락이나 화면이 바뀔 때마다 1씩
let 건반 = [0, 0, 0, 0, 0, 0, 0, 0];             // 건반마다 누르고 있는 손가락 수
let 단추 = [0, 0, 0, 0];                         // 왼쪽 ▲ ▼, 오른쪽 ▲ ▼
let 제목 = '';
let 안내 = '';

on('start', 'main', function () {
    화면바꾸기(1);
    for (;;) {
        터치읽기();
        if (화면 == 3) { 핑퐁(); }
    }
});

function 터치읽기() {
    while (터치.length > 0) {
        let n = 터치[1];
        터치.removeAt(1);
        if (n > 0) { 누름(n); } else { 뗌(0 - n); }
        세기();
        글정하기();
    }
}
function 누름(n) {
    if (n <= COLS) {                             // 맨 윗줄은 화면을 고르는 탭
        if (n <= 5) { 화면바꾸기(1); }
        if (n > 5 && n <= 11) { 화면바꾸기(2); }
        if (n > 11) { 화면바꾸기(3); }
    } else {
        let 빈자리 = 0;
        for (let i = 10; i >= 1; i--) { if (손가락[i] == 0) { 빈자리 = i; } }
        if (빈자리 > 0) {
            손가락[빈자리] = n;
            자리[빈자리] = n;
            누른횟수[빈자리] += 1;
            세기();
            if (화면 == 1) { sound(str('음', Math.min(몇개, 8))); }
            if (화면 == 2 && n > 48) { sound(str('음', idiv(mod(n - 1, COLS), 2) + 1)); }
        }
    }
}
function 뗌(n) {
    for (let i = 1; i <= 10; i++) { if (손가락[i] == n) { 손가락[i] = 0; } }
}

// [손가락]에서 지금의 개수, 건반, 단추를 다시 만듭니다
function 세기() {
    몇개 = 0;
    for (let i = 1; i <= 8; i++) { 건반[i] = 0; }
    for (let i = 1; i <= 4; i++) { 단추[i] = 0; }
    for (let i = 1; i <= 10; i++) {
        let n = 손가락[i];
        if (n > 0) {
            몇개 += 1;
            let 칸 = mod(n - 1, COLS);
            if (n > 48) { 건반[idiv(칸, 2) + 1] += 1; }
            let 아래 = n > 80 ? 1 : 0;
            if (칸 <= 1) { 단추[1 + 아래] += 1; }
            if (칸 >= 14) { 단추[3 + 아래] += 1; }
        }
    }
    if (몇개 > 최고) { 최고 = 몇개; }
    변화 += 1;
}

function 화면바꾸기(m) {
    화면 = m;
    경기 = 0;
    점수1 = 0;
    점수2 = 0;
    공놓기();
    막대1 = -15;
    막대2 = -15;
    세기();
    글정하기();
    broadcast('화면 바뀜');
}

function 글정하기() {
    if (화면 == 1) {
        제목 = '';
        if (몇개 == 0) { 안내 = '여러 손가락으로 화면을 함께 눌러 보세요'; }
        else { 안내 = str('센서 128개 가운데 ', 몇개, '개가 눌림  ·  최고 ', 최고, '개'); }
    }
    if (화면 == 2) { 화음찾기(); }
}

// ---------------------------------------------------------------- 화음
let 음이름 = ['도', '레', '미', '파', '솔', '라', '시', '높은 도'];
let 음값 = [1, 2, 4, 8, 16, 32, 64, 1];
let 화음값 = [21, 42, 84, 41, 82, 37, 74, 85, 43, 86, 45, 90, 53, 106];        // 눌린 음값의 합
let 화음이름 = ['C', 'Dm', 'Em', 'F', 'G', 'Am', 'Bdim', 'CM7', 'Dm7', 'Em7', 'FM7', 'G7', 'Am7', 'Bm7(♭5)'];

function 화음찾기() {
    let 합 = 0;
    let 글 = '';
    let 개수 = 0;
    for (let i = 1; i <= 8; i++) {
        if (건반[i] > 0) {
            개수 += 1;
            if (개수 == 1) { 글 = 음이름[i]; } else { 글 = str(글, '  ·  ', 음이름[i]); }
            if (i < 8) { 합 += 음값[i]; }
            else { if (건반[1] == 0) { 합 += 1; } }
        }
    }
    제목 = '';
    for (let i = 1; i <= 화음값.length; i++) { if (화음값[i] == 합) { 제목 = str(화음이름[i], ' 화음'); } }
    if (합 == 0) { 제목 = '화음을 눌러 보세요'; 글 = '도 · 미 · 솔      파 · 라 · 높은 도      솔 · 시 · 레'; }
    안내 = 글;
}

// ---------------------------------------------------------------- 핑퐁
const BATX = 166;           // 막대의 x
const TOP = 96;             // 공이 튕기는 위와 아래
const BOTTOM = -126;
const WIN = 5;
let 경기 = 0;               // 0 시작 기다림, 1 경기 중, 2 한 점 난 뒤 쉼, 3 끝(손을 떼기를 기다림)
let 쉼 = 0;
let 점수1 = 0;
let 점수2 = 0;
let 막대1 = -15;
let 막대2 = -15;
let 공x = 0;
let 공y = -15;
let 속도x = 0;
let 속도y = 0;
let 켜짐 = [0, 0, 0, 0];     // 단추(또는 키보드)

function 공놓기() { 공x = 0; 공y = -15; }
function 공치기(방향) {
    속도x = 방향 * 3.4;
    속도y = rand(-22, 22) / 10;
}
function 핑퐁() {
    켜짐[1] = 단추[1] > 0 || key(87) ? 1 : 0;
    켜짐[2] = 단추[2] > 0 || key(83) ? 1 : 0;
    켜짐[3] = 단추[3] > 0 || key(38) ? 1 : 0;
    켜짐[4] = 단추[4] > 0 || key(40) ? 1 : 0;
    막대1 = Math.max(-108, Math.min(78, 막대1 + (켜짐[1] - 켜짐[2]) * 4.5));
    막대2 = Math.max(-108, Math.min(78, 막대2 + (켜짐[3] - 켜짐[4]) * 4.5));
    if (경기 == 1) { 공움직이기(); }
    else {
        if (경기 == 2) {
            쉼 -= 1;
            if (쉼 <= 0) { 경기 = 1; 공치기(속도x > 0 ? 1 : -1); }
        } else {
            let 왼쪽 = 켜짐[1] + 켜짐[2];
            let 오른쪽 = 켜짐[3] + 켜짐[4];
            if (경기 == 3) {
                쉼 -= 1;
                if (쉼 <= 0 && 왼쪽 + 오른쪽 == 0) { 경기 = 0; }
            } else {
                if (점수1 + 점수2 == 0) { 안내 = '양쪽 단추를 함께 누르면 시작해요'; }
                if (왼쪽 > 0 && 오른쪽 > 0) {
                    점수1 = 0;
                    점수2 = 0;
                    안내 = '';
                    경기 = 1;
                    공치기(rand(0, 1) * 2 - 1);
                }
            }
        }
    }
}
function 공움직이기() {
    공x += 속도x;
    공y += 속도y;
    if (공y > TOP) { 공y = TOP; 속도y = 0 - Math.abs(속도y); sound('벽'); }
    if (공y < BOTTOM) { 공y = BOTTOM; 속도y = Math.abs(속도y); sound('벽'); }
    if (속도x < 0 && 공x < 11 - BATX && 공x > -9 - BATX && Math.abs(공y - 막대1) < 33) { 받아치기(1, 막대1); }
    if (속도x > 0 && 공x > BATX - 11 && 공x < BATX + 9 && Math.abs(공y - 막대2) < 33) { 받아치기(-1, 막대2); }
    if (공x < -182) { 점수2 += 1; 점수나기(); }
    if (공x > 182) { 점수1 += 1; 점수나기(); }
}
function 받아치기(방향, 막대) {
    속도x = 방향 * Math.min(7.5, Math.abs(속도x) * 1.06);
    속도y = (공y - 막대) * 0.13;
    sound('막대');
}
function 점수나기() {
    공놓기();
    if (점수1 >= WIN || 점수2 >= WIN) {
        경기 = 3;
        쉼 = 60;
        안내 = str(점수1 > 점수2 ? '왼쪽' : '오른쪽', '이 이겼어요!  함께 누르면 다시');
        sound('승리');
    } else {
        경기 = 2;
        쉼 = 50;
        sound('점수');
    }
}

// ---------------------------------------------------------------- 보여 주기: 공통
on('start', 'tab', function () {
    for (;;) { setX(x() + ((화면 - 2) * 165 - x()) * 0.3); }
});
// 누를 때마다 퍼지는 고리: 손가락마다 하나
let ring$번 = 0;
let ring$본횟수 = 0;
let ring$때 = 0;
on('start', 'ring', function () {
    for (let i = 1; i <= 10; i++) { ring$번 = i; cloneSelf(); }
});
on('clone', 'ring', function () {
    costume(ring$번);
    for (;;) {
        if (누른횟수[ring$번] != ring$본횟수) {
            ring$본횟수 = 누른횟수[ring$번];
            ring$때 = 1;
            goto(cellX(자리[ring$번]), cellY(자리[ring$번]));
            show();
        }
        if (ring$때 > 0) {
            setSize(40 + ring$때 * 6);
            effect('transparency', ring$때 * 5);
            ring$때 += 1;
            if (ring$때 > 20) { ring$때 = 0; hide(); }
        }
    }
});
on('start', 'info', function () {
    let 쓴글 = '';
    for (;;) { if (안내 != 쓴글) { 쓴글 = 안내; write(안내); } }
});
on('msg:화면 바뀜', 'info', function () {
    if (화면 == 1) { goto(0, -120); }
    if (화면 == 2) { goto(0, 57); }
    if (화면 == 3) { goto(0, -62); }
});

// ---------------------------------------------------------------- 보여 주기: 터치 판
let mark$번 = 0;
let mark$크기 = 0;
let mark$목표 = 0;
on('start', 'mark', function () {
    for (let i = 1; i <= 10; i++) { mark$번 = i; cloneSelf(); }
});
on('clone', 'mark', function () {
    costume(mark$번);
    for (;;) {
        mark$목표 = 화면 == 1 && 손가락[mark$번] > 0 ? 84 : 0;
        if (mark$목표 > 0) { goto(cellX(자리[mark$번]), cellY(자리[mark$번])); }
        if (Math.abs(mark$목표 - mark$크기) > 1) {
            mark$크기 += (mark$목표 - mark$크기) * 0.35;
            setSize(mark$크기);
            if (mark$크기 < 6) { hide(); } else { show(); }
        }
    }
});
on('start', 'count', function () {
    let 쓴수 = -1;
    for (;;) { if (몇개 != 쓴수) { 쓴수 = 몇개; write(몇개); } }
});
on('msg:화면 바뀜', 'count', function () { if (화면 == 1) { show(); } else { hide(); } });
// 눌린 자리끼리 잇는 선: 바뀔 때만 다시 그림
on('start', 'line', function () {
    penSize(2);
    penColor('#ffffff');
    penAlpha(45);
    let 그린것 = -1;
    for (;;) { if (변화 != 그린것) { 그린것 = 변화; 선그리기(); } }
});
function 선그리기() {
    eraseAll();
    if (화면 == 1) {
        for (let i = 1; i <= 9; i++) {
            if (손가락[i] > 0) {
                for (let j = i + 1; j <= 10; j++) {
                    if (손가락[j] > 0) {
                        goto(cellX(손가락[i]), cellY(손가락[i]));
                        penDown();
                        goto(cellX(손가락[j]), cellY(손가락[j]));
                        penUp();
                    }
                }
            }
        }
    }
}

// ---------------------------------------------------------------- 보여 주기: 화음
let bar$번 = 0;
let bar$눌림 = 0;
on('start', 'bar', function () {
    for (let i = 1; i <= 8; i++) { bar$번 = i; cloneSelf(); }
    bar$번 = 0;                                 // 원본은 0: 나타나지 않음
});
on('clone', 'bar', function () {
    costume(bar$번);
    goto(bar$번 * 60 - 270, -44);
    for (;;) {
        if (bar$눌림 != 건반[bar$번]) {
            bar$눌림 = 건반[bar$번];
            if (bar$눌림 > 0) { costume(bar$번 + 8); setY(-48); }
            else { costume(bar$번); setY(-44); }
        }
    }
});
on('msg:화면 바뀜', 'bar', function () { if (화면 == 2 && bar$번 > 0) { show(); } else { hide(); } });
on('start', 'title', function () {
    let 쓴제목 = '';
    for (;;) { if (제목 != 쓴제목) { 쓴제목 = 제목; write(제목); } }
});
on('msg:화면 바뀜', 'title', function () { if (화면 == 2) { show(); } else { hide(); } });

// ---------------------------------------------------------------- 보여 주기: 핑퐁
let btn$번 = 0;
let btn$켜짐 = 0;
on('start', 'btn', function () {
    for (let i = 1; i <= 4; i++) { btn$번 = i; cloneSelf(); }
    btn$번 = 0;                                 // 원본은 0: 나타나지 않음
});
on('clone', 'btn', function () {
    costume(btn$번);
    goto(btn$번 > 2 ? 210 : -210, mod(btn$번, 2) == 1 ? 45 : -75);
    for (;;) {
        if (btn$켜짐 != 켜짐[btn$번]) {
            btn$켜짐 = 켜짐[btn$번];
            costume(btn$번 + btn$켜짐 * 4);
        }
    }
});
on('msg:화면 바뀜', 'btn', function () { if (화면 == 3 && btn$번 > 0) { show(); } else { hide(); } });
on('msg:화면 바뀜', 'court', function () { if (화면 == 3) { show(); } else { hide(); } });
on('msg:화면 바뀜', 'ball', function () { if (화면 == 3) { show(); } else { hide(); } });
on('start', 'ball', function () { for (;;) { if (화면 == 3) { goto(공x, 공y); } } });
on('msg:화면 바뀜', 'bat1', function () { if (화면 == 3) { show(); } else { hide(); } });
on('start', 'bat1', function () { for (;;) { if (화면 == 3) { setY(막대1); } } });
on('msg:화면 바뀜', 'bat2', function () { if (화면 == 3) { show(); } else { hide(); } });
on('start', 'bat2', function () { for (;;) { if (화면 == 3) { setY(막대2); } } });
on('msg:화면 바뀜', 'score1', function () { if (화면 == 3) { show(); } else { hide(); } });
on('start', 'score1', function () { let 쓴점수1 = -1; for (;;) { if (점수1 != 쓴점수1) { 쓴점수1 = 점수1; write(점수1); } } });
on('msg:화면 바뀜', 'score2', function () { if (화면 == 3) { show(); } else { hide(); } });
on('start', 'score2', function () { let 쓴점수2 = -1; for (;;) { if (점수2 != 쓴점수2) { 쓴점수2 = 점수2; write(점수2); } } });
