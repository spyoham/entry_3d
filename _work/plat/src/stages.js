// 스테이지: 여기 함수 안에서 발판과 물체를 놓는다.
// 한 번 점프 높이 2.2 m · 거리 4 m, 두 번 점프하면 높이 3.5 m · 거리 7 m 쯤.

function make_stage(n) {
    if (n == 1) {
        stage_1();
    }
    if (n == 2) {
        stage_2();
    }
    if (n == 3) {
        stage_3();
    }
}

// 1: 뛰어 건너기. 나무와 아치는 구조물, 슬라임은 몹
function stage_1() {
    start_pos(0, 0, 0);
    platform(0, 0, 0, 6, 1, 6, 1);
    structure('tree', -2, 0, 2, 0);
    platform(0, 0, 8, 4, 1, 4, 1);
    mob('slime', 0, 0, 8, 90);
    platform(0, 1, 14, 4, 1, 4, 2);
    gear(0, 1, 14);
    platform(5, 2, 14, 3, 1, 3, 2);
    platform(10, 2, 14, 3, 1, 3, 2);
    flag(10, 2, 15);
    platform(10, 3, 20, 4, 1, 4, 3);
    structure('arch', 10, 3, 20, 0);
    platform(10, 3, 27, 3, 1, 3, 3);
    gear(10, 3, 27);
    platform(4, 4, 27, 4, 1, 4, 1);
    goal(4, 4, 27);
}

// 2: 움직이는 발판과 가시. 발판을 놓쳤으면 E로 시간을 되감는다
function stage_2() {
    start_pos(0, 0, 0);
    platform(0, 0, 0, 5, 1, 5, 1);
    structure('lamp', -2, 0, 2, 0);
    moving_platform(0, 0, 5, 3, 1, 3, 4, 0, 0, 8, 6);
    mob('bat', 0, 2.2, 9, 0);
    platform(0, 0, 18, 6, 1, 6, 2);
    spike(0, 0, 18, 2, 2);
    flag(-2, 0, 20);
    moving_platform(4.5, 0, 18, 3, 1, 3, 4, 0, 4, 0, 5);
    platform(9, 4, 18, 4, 1, 4, 2);
    gear(9, 4, 18);
    moving_platform(9, 4, 23, 3, 1, 3, 4, 8, 0, 0, 6);
    gear(13, 5, 23);
    platform(17, 4, 28, 4, 1, 4, 3);
    goal(17, 4, 28);
}

// 3: 탑 오르기. 계단은 구조물, 탑 꼭대기에 골렘
function stage_3() {
    start_pos(0, 0, -7);
    platform(0, 0, -6, 7, 1, 7, 1);
    platform(0, 12, 0, 4, 13, 4, 2);
    structure('stairs', 2.5, 0, -6, 90);
    platform(5.5, 2, -3, 3, 1, 3, 3);
    platform(5, 3, 1, 3, 1, 3, 3);
    gear(5, 3, 1);
    platform(3, 4.5, 5, 3, 1, 3, 3);
    moving_platform(-1, 6, 5, 3, 1, 3, 4, -4, 0, 0, 5);
    flag(-5, 6, 1);
    platform(-5, 6, 1, 3, 1, 3, 3);
    spike(-5, 6, 0, 1, 1);
    moving_platform(-5, 6, -3.5, 3, 1, 3, 4, 0, 4, 0, 5);
    platform(-1, 10, -4, 3, 1, 3, 3);
    gear(-1, 10, -4);
    platform(4, 11, -3.5, 3, 1, 3, 3);
    mob('golem', -1.4, 12, 1.4, 180);
    goal(0, 12, 0);
}
