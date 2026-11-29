// 몹의 코드. mob_code는 프레임마다 살아 있는 몹 하나에 한 번씩 불린다. i는 그 몹의 물체 번호.
// 새 몹을 만들려면 그 이름의 함수를 만들고 mob_code에 한 줄을 더한다.
//
// 쓸 수 있는 블록: walk, patrol, move_mob, turn_mob, face_player, check_ground, kill_mob, bounce, respawn
// 쓸 수 있는 값: touching(i), stomped(i), player_dist(i), mob_time[i], memo[i], dir[i],
//               obj_x·y·z[i] (지금 자리), base_x·y·z[i] (처음 자리)

function mob_code(i) {
    if (obj_name[i] == 'slime') {
        slime(i);
    }
    if (obj_name[i] == 'bat') {
        bat(i);
    }
    if (obj_name[i] == 'golem') {
        golem(i);
    }
}

// 통통 튀며 왔다 갔다 한다. 밟으면 없어진다
function slime(i) {
    patrol(i, 1.5, 1.2);
    obj_y[i] = base_y[i] + Math.abs(sind(mob_time[i] * 360)) * 0.3;
    if (stomped(i) == 1) {
        kill_mob(i);
        bounce(9);
    } else {
        if (touching(i) == 1) {
            respawn();
        }
    }
}

// 좌우로 날아다닌다. 밟으면 없어진다
function bat(i) {
    obj_x[i] = base_x[i] + sind(mob_time[i] * 60) * 3;
    obj_y[i] = base_y[i] + sind(mob_time[i] * 200) * 0.4;
    if (cosd(mob_time[i] * 60) > 0) {
        turn_mob(i, 90);
    } else {
        turn_mob(i, 270);
    }
    if (stomped(i) == 1) {
        kill_mob(i);
        bounce(9);
    } else {
        if (touching(i) == 1) {
            respawn();
        }
    }
}

// 3.5 m 안으로 오면 쫓아온다. 발판 밖으로는 나가지 않는다. 밟으면 높이 튕겨 오른다
function golem(i) {
    if (player_dist(i) < 3.5) {
        face_player(i);
        walk(i, 2);
        check_ground(i);
        if (result == 0) {
            walk(i, -2);
        }
    }
    if (stomped(i) == 1) {
        bounce(13);
    } else {
        if (touching(i) == 1) {
            respawn();
        }
    }
}
