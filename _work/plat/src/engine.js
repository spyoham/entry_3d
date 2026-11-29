// 3D 플랫포머 툴 - 엔진 (EJS: 엔트리 블록으로 바뀌는 작은 JS)
// 길이는 m, 각도는 도, 시간은 초. x 오른쪽, y 위, z 앞.

// (그릴 때 가장 자주 읽는 변수와 리스트를 앞에 둔다. 엔트리는 변수를 앞에서부터 찾는다)
// ---------- 카메라 ----------
let cam_x = 0, cam_y = 0, cam_z = 0, cos = 0, sin = 0, tilt_cos = 0, tilt_sin = 0, zoom = 0;
let cam_angle = 0, cam_target_y = 0;

// ---------- 그리기 ----------
let first_point = 0, fill_color = '', result = 0, sort_turn = 0;
// 꼭짓점 여덟 개: 카메라가 보는 좌표(point)와 화면 자리(screen)
let point_x = [0, 0, 0, 0, 0, 0, 0, 0], point_y = [0, 0, 0, 0, 0, 0, 0, 0], point_z = [0, 0, 0, 0, 0, 0, 0, 0];
let screen_x = [0, 0, 0, 0, 0, 0, 0, 0], screen_y = [0, 0, 0, 0, 0, 0, 0, 0];

// ---------- 주인공 ----------
let player_x = 0, player_y = 0, player_z = 0, vx = 0, vy = 0, vz = 0;
let player_r = 0, player_h = 0;
let start_x = 0, start_y = 0, start_z = 0, fall_y = 0;
let on_ground = 0, air_time = 0, jumps_left = 0, jump_wait = 0, jump_key = 0, jump_key_old = 0;
let ground_obj = 0, old_y = 0, shadow_obj = 0;

// ---------- 게임 상태 ----------
let stage = 1, stage_clear = 0, gear_count = 0, gear_total = 0;
let time = 0, dt = 0, last_time = 0, rewind_gauge = 0, rewinding = 0;

// ---------- 고를 수 있는 값 (settings 함수에서 정한다) ----------
let speed = 0, jump_power = 0, jump_power2 = 0, gravity = 0;
let cam_dist = 0, cam_tilt = 0, cam_turn_speed = 0, view_dist = 0;
let rewind_max = 0, last_stage = 0;

// ---------- 물체 목록 (1번은 주인공) ----------
// obj_x·y·z는 상자의 가장 작은 구석, obj_w·h·d는 x·y·z 길이
let obj_x = [], obj_y = [], obj_z = [], obj_w = [], obj_h = [], obj_d = [], obj_color = [], obj_type = [];
let state = [], order = [], draw_list = [];
let view_x = [], view_y = [], view_r = [];
let base_x = [], base_y = [], base_z = [], move_x = [], move_y = [], move_z = [], period = [];
// 모델로 만든 물체: 몹의 이름, 조각이 따라다닐 물체(parent), 모델의 몇째 조각인지, 몹의 조각 수, 보는 쪽, 몹마다 흐른 시간과 메모
let obj_name = [], parent = [], part_id = [], part_count = [], dir = [], mob_time = [], memo = [];

// 색 번호마다 윗면 / 옆면 / 그늘진 면 (모델을 읽으면 그 모델의 색이 뒤에 붙는다)
//               1 풀      2 돌       3 모래     4 파랑     5 빨강     6 노랑     7 하양     8 보라     9 주황     10 초록
let color_light = ['#7ccf6b', '#c9ccd6', '#e8c98a', '#7fb4ff', '#ff6b6b', '#ffe066', '#ffffff', '#d59bff', '#ff9d4d', '#6bff9a'];
let color_mid = ['#5aa84f', '#9a9eac', '#c29a5b', '#4f86d9', '#d94444', '#e6b800', '#d0d0d0', '#a964e0', '#e07020', '#2fd066'];
let color_dark = ['#3f7f3a', '#6f7382', '#94703c', '#345fa6', '#a62c2c', '#b38600', '#a0a0a0', '#7a3fb0', '#a8500f', '#1c9945'];

// ---------- 모델 (디자인 툴에서 만든 코드를 읽어 둔 것) ----------
let code = '', pos = 0, word = '', model = 0;
let model_name = [], model_w = [], model_h = [], model_d = [], model_first = [], model_count = [];
let part_x = [], part_y = [], part_z = [], part_w = [], part_h = [], part_d = [], part_solid = [], part_color = [];

function settings() {
    speed = 6;
    jump_power = 11;
    jump_power2 = 9.5;
    gravity = 28;
    cam_dist = 8;
    cam_tilt = 25;
    cam_turn_speed = 120;
    zoom = 300;
    view_dist = 45;
    rewind_max = 4;
    last_stage = 3;
    player_r = 0.3;
    player_h = 1.2;
}

// ================= 모델 읽기 =================
// 코드는 쉼표로 나뉜 낱말들이다:
// 이름, 히트박스 가로 높이 세로, 색 개수, (윗면 옆면 그늘 색)..., 조각 개수, (x y z 가로 높이 세로 단단함 색)...
function read_word() {
    word = '';
    if (pos <= strlen(code)) {
        while (charAt(code, pos) != ',') {
            word = str(word, charAt(code, pos));
            pos = pos + 1;
        }
        pos = pos + 1;
    }
}
function add_model(text) {
    let n = 0;
    let first_color = color_light.length;
    // 마지막 낱말도 쉼표로 끝나게 한다
    code = str(text, ',');
    pos = 1;
    read_word();
    model_name.push(word);
    read_word();
    model_w.push(word);
    read_word();
    model_h.push(word);
    read_word();
    model_d.push(word);
    read_word();
    n = word;
    while (n > 0) {
        read_word();
        color_light.push(word);
        read_word();
        color_mid.push(word);
        read_word();
        color_dark.push(word);
        n = n - 1;
    }
    read_word();
    n = word;
    model_first.push(part_x.length + 1);
    model_count.push(n);
    while (n > 0) {
        read_word();
        part_x.push(word);
        read_word();
        part_y.push(word);
        read_word();
        part_z.push(word);
        read_word();
        part_w.push(word);
        read_word();
        part_h.push(word);
        read_word();
        part_d.push(word);
        read_word();
        part_solid.push(word);
        read_word();
        part_color.push(first_color + word);
        n = n - 1;
    }
}
// model = 그 이름의 모델 번호 (없으면 0)
function find_model(name) {
    let k = 1;
    model = 0;
    while (k <= model_name.length) {
        if (model_name[k] == name) {
            model = k;
        }
        k = k + 1;
    }
}
// 물체 i를 모델 조각 k의 자리에 놓는다. (x, y, z)는 모델의 바닥 가운데, turn은 0·90·180·270
function place_part(i, k, x, y, z, turn) {
    let px = part_x[k];
    let pz = part_z[k];
    let w = part_w[k];
    let d = part_d[k];
    if (turn == 90) {
        px = part_z[k];
        pz = part_x[k] * -1;
        w = part_d[k];
        d = part_w[k];
    }
    if (turn == 180) {
        px = part_x[k] * -1;
        pz = part_z[k] * -1;
    }
    if (turn == 270) {
        px = part_z[k] * -1;
        pz = part_x[k];
        w = part_d[k];
        d = part_w[k];
    }
    obj_x[i] = x + px - w / 2;
    obj_y[i] = y + part_y[k];
    obj_z[i] = z + pz - d / 2;
    obj_w[i] = w;
    obj_d[i] = d;
}
function add_part(type, k, x, y, z, turn) {
    add_obj(type, 0, 0, 0, 0, part_h[k], 0, part_color[k], 0, 0, 0, 0);
    part_id[obj_type.length] = k;
    place_part(obj_type.length, k, x, y, z, turn);
}
// 물체 i를 따라다니는 조각들을 만든다
function add_parts(i, x, y, z) {
    let k = model_first[model];
    let n = model_count[model];
    while (n > 0) {
        add_part('part', k, x, y, z, 0);
        parent[obj_type.length] = i;
        k = k + 1;
        n = n - 1;
    }
}

// ================= 스테이지를 만드는 함수 =================
function add_obj(type, x, y, z, w, h, d, color, mx, my, mz, sec) {
    obj_type.push(type);
    obj_x.push(x); obj_y.push(y); obj_z.push(z);
    obj_w.push(w); obj_h.push(h); obj_d.push(d);
    obj_color.push(color);
    base_x.push(x); base_y.push(y); base_z.push(z);
    move_x.push(mx); move_y.push(my); move_z.push(mz);
    period.push(sec);
    state.push(0);
    obj_name.push('');
    parent.push(0);
    part_id.push(0);
    view_x.push(0);
    view_y.push(0);
    view_r.push(0);
    part_count.push(0);
    dir.push(0);
    mob_time.push(0);
    memo.push(0);
    // 몹의 조각은 몹을 그릴 때 함께 그리므로 순서 목록에 넣지 않는다
    if (type != 'part') {
        order.push(obj_type.length);
    }
}
// 위치는 윗면의 가운데
function platform(x, y, z, w, h, d, color) {
    add_obj('platform', x - w / 2, y - h, z - d / 2, w, h, d, color, 0, 0, 0, 0);
}
// 주기(초)마다 이동만큼 갔다가 돌아온다
function moving_platform(x, y, z, w, h, d, color, mx, my, mz, sec) {
    add_obj('platform', x - w / 2, y - h, z - d / 2, w, h, d, color, mx, my, mz, sec);
}
// 아래 위치는 모두 물체가 놓일 바닥의 가운데
function spike(x, y, z, w, d) {
    add_obj('spike', x - w / 2, y, z - d / 2, w, 0.3, d, 5, 0, 0, 0, 0);
}
function gear(x, y, z) {
    add_obj('gear', x - 0.2, y + 0.5, z - 0.2, 0.4, 0.4, 0.4, 6, 0, 0, 0, 0);
    gear_total = gear_total + 1;
}
function flag(x, y, z) {
    add_obj('flag', x - 0.1, y, z - 0.1, 0.2, 1.6, 0.2, 7, 0, 0, 0, 0);
}
function goal(x, y, z) {
    add_obj('goal', x - 0.5, y + 0.2, z - 0.5, 1, 1, 1, 8, 0, 0, 0, 0);
}
function start_pos(x, y, z) {
    start_x = x;
    start_y = y;
    start_z = z;
}
// 모델로 만든 구조물: 단단한 조각은 발판이 되고 나머지는 장식이다
function structure(name, x, y, z, turn) {
    let k = 0;
    let n = 0;
    find_model(name);
    if (model > 0) {
        k = model_first[model];
        n = model_count[model];
        while (n > 0) {
            if (part_solid[k] == 1) {
                add_part('platform', k, x, y, z, turn);
            } else {
                add_part('deco', k, x, y, z, turn);
            }
            k = k + 1;
            n = n - 1;
        }
    }
}
// 모델로 만든 몹: 히트박스 하나와 그것을 따라다니는 조각들. 움직임은 mob_code에서 정한다
function mob(name, x, y, z, turn) {
    let i = 0;
    find_model(name);
    if (model > 0) {
        add_obj('mob', x - model_w[model] / 2, y, z - model_d[model] / 2, model_w[model], model_h[model], model_d[model], 1, 0, 0, 0, 0);
        i = obj_type.length;
        obj_name[i] = name;
        add_parts(i, x, y, z);
        part_count[i] = model_count[model];
        turn_mob(i, turn);
    }
}

// ================= 스테이지 불러오기 =================
function reset_lists() {
    while (obj_type.length > 0) {
        obj_type.removeAt(1);
        obj_x.removeAt(1); obj_y.removeAt(1); obj_z.removeAt(1);
        obj_w.removeAt(1); obj_h.removeAt(1); obj_d.removeAt(1);
        obj_color.removeAt(1);
        base_x.removeAt(1); base_y.removeAt(1); base_z.removeAt(1);
        move_x.removeAt(1); move_y.removeAt(1); move_z.removeAt(1);
        period.removeAt(1);
        state.removeAt(1);
        obj_name.removeAt(1);
        parent.removeAt(1);
        part_id.removeAt(1);
        view_x.removeAt(1);
        view_y.removeAt(1);
        view_r.removeAt(1);
        part_count.removeAt(1);
        dir.removeAt(1);
        mob_time.removeAt(1);
        memo.removeAt(1);
    }
    while (order.length > 0) {
        order.removeAt(1);
    }
}
function respawn() {
    player_x = start_x;
    player_y = start_y;
    player_z = start_z;
    vx = 0;
    vy = 0;
    vz = 0;
    cam_target_y = player_y;
}
function load_stage() {
    let i = 0;
    reset_lists();
    gear_total = 0;
    gear_count = 0;
    // 1번 물체는 주인공
    add_obj('player', 0, 0, 0, player_r * 2, player_h, player_r * 2, 9, 0, 0, 0, 0);
    make_stage(stage);
    // 가장 낮은 물체보다 10 m 아래로 떨어지면 되살아난다
    fall_y = obj_y[2];
    i = 3;
    while (i <= obj_type.length) {
        if (obj_y[i] < fall_y) {
            fall_y = obj_y[i];
        }
        i = i + 1;
    }
    fall_y = fall_y - 10;
    respawn();
    time = 0;
    rewind_gauge = rewind_max;
    stage_clear = 0;
    cam_angle = 0;
    update_cam();
    move_player_box();
    update_parts();
    // 그리는 순서를 처음에 맞춰 둔다
    update_view();
    i = 1;
    while (i <= 5) {
        pull_order();
        push_order();
        i = i + 1;
    }
}
function init() {
    settings();
    load_models();
    timerStart();
    last_time = timer();
    stage = 1;
    load_stage();
}

// ================= 시간과 움직이는 발판 =================
// E를 누르고 있으면 스테이지의 시간이 거꾸로 간다 (주인공은 그대로, 몹은 멈춘다)
function update_time() {
    let now = timer();
    dt = now - last_time;
    last_time = now;
    if (dt > 0.05) {
        dt = 0.05;
    }
    rewinding = 0;
    if ((key(69) || btn[6] == 1) && (rewind_gauge > 0 && time > 0)) {
        rewinding = 1;
        time = time - dt;
        rewind_gauge = rewind_gauge - dt;
        if (time < 0) {
            time = 0;
        }
    } else {
        time = time + dt;
        if (!(key(69) || btn[6] == 1) && on_ground == 1) {
            rewind_gauge = rewind_gauge + dt;
            if (rewind_gauge > rewind_max) {
                rewind_gauge = rewind_max;
            }
        }
    }
}
function update_objs() {
    let i = 2;
    let rate = 0;
    let x = 0;
    let y = 0;
    let z = 0;
    while (i <= obj_type.length) {
        if (period[i] > 0) {
            rate = (1 - cosd(time / period[i] * 360)) / 2;
            x = base_x[i] + move_x[i] * rate;
            y = base_y[i] + move_y[i] * rate;
            z = base_z[i] + move_z[i] * rate;
            // 밟고 있는 발판이 움직인 만큼 같이 움직인다
            if (ground_obj == i) {
                player_x = player_x + (x - obj_x[i]);
                player_y = player_y + (y - obj_y[i]);
                player_z = player_z + (z - obj_z[i]);
            }
            obj_x[i] = x;
            obj_y[i] = y;
            obj_z[i] = z;
        }
        i = i + 1;
    }
}

// ================= 주인공 =================
function input() {
    let front = 0;
    let side = 0;
    let spd = speed;
    let accel = dt * 12;
    let x = 0;
    let z = 0;
    if (key(37) || btn[7] == 1) {
        cam_angle = cam_angle - cam_turn_speed * dt;
    }
    if (key(39) || btn[8] == 1) {
        cam_angle = cam_angle + cam_turn_speed * dt;
    }
    // 위아래 화살표: 카메라를 올리고 내린다 (5도에서 70도까지)
    if (key(38) || btn[9] == 1) {
        cam_tilt = cam_tilt + cam_turn_speed * dt / 2;
        if (cam_tilt > 70) {
            cam_tilt = 70;
        }
    }
    if (key(40) || btn[10] == 1) {
        cam_tilt = cam_tilt - cam_turn_speed * dt / 2;
        if (cam_tilt < 5) {
            cam_tilt = 5;
        }
    }
    if (key(87) || btn[1] == 1) {
        front = front + 1;
    }
    if (key(83) || btn[2] == 1) {
        front = front - 1;
    }
    if (key(68) || btn[4] == 1) {
        side = side + 1;
    }
    if (key(65) || btn[3] == 1) {
        side = side - 1;
    }
    // 대각선으로 갈 때 더 빨라지지 않게
    if (front != 0 && side != 0) {
        spd = speed * 0.7;
    }
    // 공중에서는 방향을 천천히 바꾼다
    if (on_ground == 0) {
        accel = dt * 5;
    }
    if (accel > 1) {
        accel = 1;
    }
    x = side * cos + front * sin;
    z = front * cos - side * sin;
    vx = vx + (x * spd - vx) * accel;
    vz = vz + (z * spd - vz) * accel;
    // 점프: 조금 일찍 눌러도, 발판 끝을 막 벗어났어도 된다
    jump_key_old = jump_key;
    if (key(32) || btn[5] == 1) {
        jump_key = 1;
    } else {
        jump_key = 0;
    }
    if (jump_key == 1 && jump_key_old == 0) {
        jump_wait = 0.15;
    }
    if (jump_wait > 0) {
        jump_wait = jump_wait - dt;
        if (air_time < 0.12) {
            vy = jump_power;
            air_time = 1;
            jumps_left = 1;
            jump_wait = 0;
        } else {
            if (jumps_left > 0) {
                vy = jump_power2;
                jumps_left = jumps_left - 1;
                jump_wait = 0;
            }
        }
    }
    // 점프 키를 일찍 떼면 낮게 뛴다
    if (jump_key == 0 && vy > 0) {
        vy = vy - gravity * 1.5 * dt;
    }
}
function move_player() {
    let i = 2;
    vy = vy - gravity * dt;
    if (vy < -18) {
        vy = -18;
    }
    old_y = player_y;
    player_x = player_x + vx * dt;
    player_y = player_y + vy * dt;
    player_z = player_z + vz * dt;
    on_ground = 0;
    ground_obj = 0;
    while (i <= obj_type.length) {
        if (player_x + player_r > obj_x[i]) {
            if (player_x - player_r < obj_x[i] + obj_w[i]) {
                if (player_z + player_r > obj_z[i]) {
                    if (player_z - player_r < obj_z[i] + obj_d[i]) {
                        if (player_y < obj_y[i] + obj_h[i]) {
                            if (player_y + player_h > obj_y[i]) {
                                touch_obj(i);
                            }
                        }
                    }
                }
            }
        }
        i = i + 1;
    }
    if (on_ground == 1) {
        air_time = 0;
        jumps_left = 1;
    } else {
        air_time = air_time + dt;
    }
    if (player_y < fall_y) {
        respawn();
    }
    move_player_box();
}
function move_player_box() {
    obj_x[1] = player_x - player_r;
    obj_y[1] = player_y;
    obj_z[1] = player_z - player_r;
}
// 몹에 닿은 것은 여기서 다루지 않는다. 그 몹의 코드에서 touching·stomped로 알아본다
function touch_obj(i) {
    if (obj_type[i] == 'platform') {
        hit_platform(i);
    }
    if (obj_type[i] == 'spike') {
        respawn();
    }
    if (obj_type[i] == 'gear' && state[i] == 0) {
        state[i] = 2;
        gear_count = gear_count + 1;
    }
    if (obj_type[i] == 'flag' && state[i] == 0) {
        state[i] = 1;
        obj_color[i] = 10;
        start_x = obj_x[i] + 0.1;
        start_y = obj_y[i];
        start_z = obj_z[i] + 0.1;
    }
    if (obj_type[i] == 'goal') {
        stage_clear = 1;
    }
}
function hit_platform(i) {
    let top = obj_y[i] + obj_h[i];
    let left = player_x + player_r - obj_x[i];
    let right = obj_x[i] + obj_w[i] - (player_x - player_r);
    let front = player_z + player_r - obj_z[i];
    let back = obj_z[i] + obj_d[i] - (player_z - player_r);
    let min_push = left;
    if (old_y >= top - 0.25) {
        // 위에서 내려왔다: 올라선다 (모서리에 살짝 걸려도 올려 준다)
        player_y = top;
        if (vy < 0) {
            vy = 0;
        }
        on_ground = 1;
        ground_obj = i;
    } else {
        if (old_y + player_h <= obj_y[i] + 0.05) {
            // 아래에서 머리를 부딪혔다
            player_y = obj_y[i] - player_h;
            if (vy > 0) {
                vy = 0;
            }
        } else {
            // 옆에서 부딪혔다: 가장 얕게 들어간 쪽으로 밀어낸다
            if (right < min_push) {
                min_push = right;
            }
            if (front < min_push) {
                min_push = front;
            }
            if (back < min_push) {
                min_push = back;
            }
            if (min_push == left) {
                player_x = player_x - left;
            } else {
                if (min_push == right) {
                    player_x = player_x + right;
                } else {
                    if (min_push == front) {
                        player_z = player_z - front;
                    } else {
                        player_z = player_z + back;
                    }
                }
            }
        }
    }
}
// 발밑에서 가장 높은 발판: 거기에 그림자를 그린다
function find_shadow() {
    let i = 2;
    let best_y = -99999;
    shadow_obj = 0;
    while (i <= obj_type.length) {
        if (obj_type[i] == 'platform') {
            if (player_x > obj_x[i] && player_x < obj_x[i] + obj_w[i]) {
                if (player_z > obj_z[i] && player_z < obj_z[i] + obj_d[i]) {
                    if (obj_y[i] + obj_h[i] <= player_y + 0.1 && obj_y[i] + obj_h[i] > best_y) {
                        best_y = obj_y[i] + obj_h[i];
                        shadow_obj = i;
                    }
                }
            }
        }
        i = i + 1;
    }
}

// ================= 몹 =================
// 프레임마다 살아 있는 몹의 코드(mob_code)를 한 번씩 돌린다
function update_mobs() {
    let i = 2;
    while (i <= obj_type.length) {
        if (obj_type[i] == 'mob' && state[i] != 2) {
            mob_time[i] = mob_time[i] + dt;
            mob_code(i);
        }
        i = i + 1;
    }
}
// 조각들을 주인(주인공이나 몹)의 자리로 옮긴다
function update_parts() {
    let i = 2;
    let p = 0;
    while (i <= obj_type.length) {
        p = parent[i];
        if (p > 0) {
            place_part(i, part_id[i], obj_x[p] + obj_w[p] / 2, obj_y[p], obj_z[p] + obj_d[p] / 2, dir[p]);
        }
        i = i + 1;
    }
}

// ---------- 몹 코드에서 쓰는 블록 ----------
// 초속 (x, y, z) m로 움직인다
function move_mob(i, x, y, z) {
    obj_x[i] = obj_x[i] + x * dt;
    obj_y[i] = obj_y[i] + y * dt;
    obj_z[i] = obj_z[i] + z * dt;
}
// 보는 쪽을 바꾼다: 0 앞(+z), 90 오른쪽(+x), 180 뒤, 270 왼쪽
// (히트박스는 돌지 않는다. 모양만 돈다)
function turn_mob(i, angle) {
    dir[i] = mod(angle, 360);
}
// 보는 쪽으로 걷는다
function walk(i, spd) {
    if (dir[i] == 0) {
        obj_z[i] = obj_z[i] + spd * dt;
    }
    if (dir[i] == 90) {
        obj_x[i] = obj_x[i] + spd * dt;
    }
    if (dir[i] == 180) {
        obj_z[i] = obj_z[i] - spd * dt;
    }
    if (dir[i] == 270) {
        obj_x[i] = obj_x[i] - spd * dt;
    }
}
// 처음 자리에서 range만큼 가면 돌아선다
function patrol(i, spd, range) {
    let far = 0;
    walk(i, spd);
    if (dir[i] == 0) {
        far = obj_z[i] - base_z[i];
    }
    if (dir[i] == 90) {
        far = obj_x[i] - base_x[i];
    }
    if (dir[i] == 180) {
        far = base_z[i] - obj_z[i];
    }
    if (dir[i] == 270) {
        far = base_x[i] - obj_x[i];
    }
    if (far > range) {
        turn_mob(i, dir[i] + 180);
    }
}
// 주인공이 있는 쪽을 본다
function face_player(i) {
    let x = player_x - (obj_x[i] + obj_w[i] / 2);
    let z = player_z - (obj_z[i] + obj_d[i] / 2);
    if (Math.abs(x) > Math.abs(z)) {
        if (x > 0) {
            turn_mob(i, 90);
        } else {
            turn_mob(i, 270);
        }
    } else {
        if (z > 0) {
            turn_mob(i, 0);
        } else {
            turn_mob(i, 180);
        }
    }
}
// result = 1: 몹의 바로 밑에 발판이 있다
function check_ground(i) {
    let k = 2;
    let x = obj_x[i] + obj_w[i] / 2;
    let z = obj_z[i] + obj_d[i] / 2;
    result = 0;
    while (k <= obj_type.length) {
        if (obj_type[k] == 'platform') {
            if (x > obj_x[k] && x < obj_x[k] + obj_w[k]) {
                if (z > obj_z[k] && z < obj_z[k] + obj_d[k]) {
                    if (Math.abs(obj_y[k] + obj_h[k] - obj_y[i]) < 0.3) {
                        result = 1;
                    }
                }
            }
        }
        k = k + 1;
    }
}
// 주인공까지의 거리
function player_dist(i) {
    let x = player_x - (obj_x[i] + obj_w[i] / 2);
    let y = player_y - obj_y[i];
    let z = player_z - (obj_z[i] + obj_d[i] / 2);
    return Math.sqrt(x * x + y * y + z * z);
}
// 1: 주인공이 몹에 닿았다
function touching(i) {
    let hit = 0;
    if (player_x + player_r > obj_x[i] && player_x - player_r < obj_x[i] + obj_w[i]) {
        if (player_z + player_r > obj_z[i] && player_z - player_r < obj_z[i] + obj_d[i]) {
            if (player_y < obj_y[i] + obj_h[i] && player_y + player_h > obj_y[i]) {
                hit = 1;
            }
        }
    }
    return hit;
}
// 1: 주인공이 위에서 떨어지며 몹을 밟았다
function stomped(i) {
    let hit = 0;
    if (touching(i) == 1) {
        if (vy < 0 && old_y >= obj_y[i] + obj_h[i] - 0.3) {
            hit = 1;
        }
    }
    return hit;
}
// 몹을 없앤다
function kill_mob(i) {
    let k = 2;
    state[i] = 2;
    while (k <= obj_type.length) {
        if (parent[k] == i) {
            state[k] = 2;
        }
        k = k + 1;
    }
}
// 주인공을 위로 튕긴다
function bounce(power) {
    vy = power;
    jumps_left = 1;
}

// ================= 카메라 =================
function update_cam() {
    let follow = dt * 6;
    if (follow > 1) {
        follow = 1;
    }
    cam_target_y = cam_target_y + (player_y - cam_target_y) * follow;
    cos = cosd(cam_angle);
    sin = sind(cam_angle);
    tilt_cos = cosd(cam_tilt);
    tilt_sin = sind(cam_tilt);
    cam_x = player_x - sin * tilt_cos * cam_dist;
    cam_y = cam_target_y + 1 + tilt_sin * cam_dist;
    cam_z = player_z - cos * tilt_cos * cam_dist;
}

// ================= 화면에 보이는 자리 =================
// 물체마다 화면의 어디에 얼마나 크게 보이는지 구해 둔다: 가운데(view_x, view_y)와 그것을 감싸는 원의 반지름(view_r).
// 카메라 뒤에 있거나 너무 멀거나, 너무 작게 보이거나, 화면 옆으로 벗어난 것은 view_r이 0이고 그리지 않는다.
function update_view() {
    let k = 1;
    let i = 0;
    let x = 0;
    let y = 0;
    let z = 0;
    let front = 0;
    let size = 0;
    let depth = 0;
    while (k <= order.length) {
        i = order[k];
        view_r[i] = 0;
        if (state[i] != 2) {
            x = obj_x[i] + obj_w[i] / 2 - cam_x;
            y = obj_y[i] + obj_h[i] / 2 - cam_y;
            z = obj_z[i] + obj_d[i] / 2 - cam_z;
            size = (obj_w[i] + obj_h[i] + obj_d[i]) / 2;
            front = x * sin + z * cos;
            depth = front * tilt_cos - y * tilt_sin;
            x = x * cos - z * sin;
            if ((depth + size > 0 && depth - size < view_dist) && size * zoom > depth * 2) {
                if (Math.abs(x) - size < (depth + size) * 240 / zoom) {
                    if (depth - size > 0.3) {
                        view_x[i] = x * zoom / depth;
                        view_y[i] = (y * tilt_cos + front * tilt_sin) * zoom / depth;
                        view_r[i] = size * zoom / (depth - size);
                    } else {
                        // 카메라 바로 앞까지 와 있는 큰 상자: 화면 어디에나 걸칠 수 있다
                        view_x[i] = 0;
                        view_y[i] = 0;
                        view_r[i] = 9999;
                    }
                }
            }
        }
        k = k + 1;
    }
}

// ================= 그리는 순서 =================
// 먼 것부터 그려야 가까운 것이 위에 덮인다. 화면에서 겹칠 수 있는 두 상자 사이에 가르는 면이 있고
// 카메라가 그 면의 한쪽에 있으면, 카메라 쪽 상자가 앞이다(나중에 그린다).
// 순서는 프레임마다 조금씩만 바뀐다. 한 프레임은 앞으로 당길 것을 당기고, 다음 프레임은 뒤로 미룰 것을 미룬다.
// 서로 상관없는 것은 건너뛰어 가며 보고, 꼭 먼저 그려야 하는 것을 만나면 거기서 멈춘다.
function sort_order() {
    if (sort_turn == 0) {
        pull_order();
        sort_turn = 1;
    } else {
        push_order();
        sort_turn = 0;
    }
}
function pull_order() {
    let k = 2;
    let j = 0;
    let to = 0;
    while (k <= order.length) {
        j = k - 1;
        to = 0;
        result = 0;
        while (j >= 1 && result != 1) {
            compare(order[j], order[k]);
            if (result == 2) {
                to = j;
            }
            j = j - 1;
        }
        if (to > 0) {
            move_order(k, to);
        }
        k = k + 1;
    }
}
function push_order() {
    let k = order.length - 1;
    let j = 0;
    let to = 0;
    while (k >= 1) {
        j = k + 1;
        to = 0;
        result = 0;
        while (j <= order.length && result != 1) {
            compare(order[k], order[j]);
            if (result == 2) {
                to = j;
            }
            j = j + 1;
        }
        if (to > 0) {
            move_order(k, to);
        }
        k = k - 1;
    }
}
// order의 from번째를 to번째 자리로 옮긴다
function move_order(from, to) {
    let i = order[from];
    order.removeAt(from);
    order.insertAt(to, i);
}
// 물체 a를 b보다 먼저 그린다고 할 때. result 1: 그게 맞다, 2: b를 먼저 그려야 한다, 0: 어느 쪽이든 된다
function compare(a, b) {
    result = 0;
    if (view_r[a] > 0 && view_r[b] > 0) {
        if (Math.abs(view_x[a] - view_x[b]) < view_r[a] + view_r[b]) {
            if (Math.abs(view_y[a] - view_y[b]) < view_r[a] + view_r[b]) {
                compare_boxes(a, b);
            }
        }
    }
}
// 세 방향을 모두 본다. 한 방향이라도 갈라지면 순서가 정해지지만,
// 방향마다 답이 다르면 서로 가릴 수 없는 사이이므로 정하지 않는다
function compare_boxes(a, b) {
    let y = side_order(obj_y[a], obj_y[a] + obj_h[a], obj_y[b], obj_y[b] + obj_h[b], cam_y);
    let x = side_order(obj_x[a], obj_x[a] + obj_w[a], obj_x[b], obj_x[b] + obj_w[b], cam_x);
    let z = side_order(obj_z[a], obj_z[a] + obj_d[a], obj_z[b], obj_z[b] + obj_d[b], cam_z);
    let r = y;
    if (r == 0) {
        r = x;
    }
    if (r == 0) {
        r = z;
    }
    if ((x > 0 && x != r) || (z > 0 && z != r)) {
        r = 0;
    }
    result = r;
}
// 한 방향에서 두 상자가 갈라지는지 본다. 카메라가 a 쪽에 있으면 a가 앞이므로 b를 먼저 그려야 한다(2).
// 카메라가 b 쪽에 있으면 지금대로 a가 먼저다(1). 카메라가 두 상자 사이에 있거나 상자가 겹치면 0.
// (맞닿은 상자도 갈라지도록 0.001만큼 봐준다)
function side_order(a_min, a_max, b_min, b_max, eye) {
    let r = 0;
    if (a_max <= b_min + 0.001) {
        if (eye < a_max) {
            r = 2;
        }
        if (eye > b_min) {
            r = 1;
        }
    } else {
        if (b_max <= a_min + 0.001) {
            if (eye < b_max) {
                r = 1;
            }
            if (eye > a_min) {
                r = 2;
            }
        }
    }
    return r;
}

// ================= 그리기 =================
function draw() {
    let k = 1;
    let i = 0;
    eraseAll();
    while (k <= order.length) {
        i = order[k];
        if (view_r[i] > 0) {
            draw_obj(i);
        }
        k = k + 1;
    }
    fillStop();
}
function draw_obj(i) {
    if (obj_type[i] == 'player') {
        draw_box(player_x - 0.3, player_y, player_z - 0.3, 0.6, 0.75, 0.6, 9);
        draw_box(player_x - 0.22, player_y + 0.75, player_z - 0.22, 0.44, 0.45, 0.44, 7);
    } else {
        if (obj_type[i] == 'mob') {
            draw_parts(i);
        } else {
            draw_box(obj_x[i], obj_y[i], obj_z[i], obj_w[i], obj_h[i], obj_d[i], obj_color[i]);
            if (i == shadow_obj) {
                draw_shadow(i);
            }
        }
    }
}
// 몹의 조각들: 뒤에 있는 조각부터 차례로 줄을 세운 다음 그린다
function draw_parts(i) {
    let k = i + 1;
    let n = part_count[i];
    let j = 0;
    let at = 0;
    while (draw_list.length > 0) {
        draw_list.removeAt(1);
    }
    while (n > 0) {
        j = 1;
        at = 0;
        while (j <= draw_list.length && at == 0) {
            compare_boxes(draw_list[j], k);
            if (result == 2) {
                at = j;
            }
            j = j + 1;
        }
        if (at == 0) {
            draw_list.push(k);
        } else {
            draw_list.insertAt(at, k);
        }
        k = k + 1;
        n = n - 1;
    }
    j = 1;
    while (j <= draw_list.length) {
        k = draw_list[j];
        draw_box(obj_x[k], obj_y[k], obj_z[k], obj_w[k], obj_h[k], obj_d[k], obj_color[k]);
        j = j + 1;
    }
}
// 꼭짓점 1~4는 아래, 5~8은 위. 카메라 쪽을 보는 면만 그린다
function draw_box(x, y, z, w, h, d, color) {
    // 가로·높이·세로만큼 옮겨 가면 카메라가 보는 좌표가 얼마나 바뀌는지
    let wx = w * cos;
    let wy = w * sin * tilt_sin;
    let wz = w * sin * tilt_cos;
    let hy = h * tilt_cos;
    let hz = h * tilt_sin * -1;
    let dx = d * sin * -1;
    let dy = d * cos * tilt_sin;
    let dz = d * cos * tilt_cos;
    let k = 0;
    // 첫 꼭짓점만 계산하고 나머지는 거기서 옮겨서 구한다 (2는 1에서 가로로, 3·4는 2·1에서 세로로, 5~8은 1~4에서 위로)
    set_point(1, x, y, z);
    point_x[2] = point_x[1] + wx;
    point_y[2] = point_y[1] + wy;
    point_z[2] = point_z[1] + wz;
    if (point_z[2] >= 0.2) {
        k = zoom / point_z[2];
        screen_x[2] = point_x[2] * k;
        screen_y[2] = point_y[2] * k;
    }
    point_x[3] = point_x[2] + dx;
    point_y[3] = point_y[2] + dy;
    point_z[3] = point_z[2] + dz;
    if (point_z[3] >= 0.2) {
        k = zoom / point_z[3];
        screen_x[3] = point_x[3] * k;
        screen_y[3] = point_y[3] * k;
    }
    point_x[4] = point_x[1] + dx;
    point_y[4] = point_y[1] + dy;
    point_z[4] = point_z[1] + dz;
    if (point_z[4] >= 0.2) {
        k = zoom / point_z[4];
        screen_x[4] = point_x[4] * k;
        screen_y[4] = point_y[4] * k;
    }
    point_x[5] = point_x[1];
    point_y[5] = point_y[1] + hy;
    point_z[5] = point_z[1] + hz;
    if (point_z[5] >= 0.2) {
        k = zoom / point_z[5];
        screen_x[5] = point_x[5] * k;
        screen_y[5] = point_y[5] * k;
    }
    point_x[6] = point_x[2];
    point_y[6] = point_y[2] + hy;
    point_z[6] = point_z[2] + hz;
    if (point_z[6] >= 0.2) {
        k = zoom / point_z[6];
        screen_x[6] = point_x[6] * k;
        screen_y[6] = point_y[6] * k;
    }
    point_x[7] = point_x[3];
    point_y[7] = point_y[3] + hy;
    point_z[7] = point_z[3] + hz;
    if (point_z[7] >= 0.2) {
        k = zoom / point_z[7];
        screen_x[7] = point_x[7] * k;
        screen_y[7] = point_y[7] * k;
    }
    point_x[8] = point_x[4];
    point_y[8] = point_y[4] + hy;
    point_z[8] = point_z[4] + hz;
    if (point_z[8] >= 0.2) {
        k = zoom / point_z[8];
        screen_x[8] = point_x[8] * k;
        screen_y[8] = point_y[8] * k;
    }
    if (cam_z < z) {
        draw_face(1, 2, 6, 5, color_dark[color]);
    }
    if (cam_z > z + d) {
        draw_face(4, 3, 7, 8, color_dark[color]);
    }
    if (cam_x < x) {
        draw_face(1, 4, 8, 5, color_mid[color]);
    }
    if (cam_x > x + w) {
        draw_face(2, 3, 7, 6, color_mid[color]);
    }
    if (cam_y < y) {
        draw_face(1, 2, 3, 4, color_dark[color]);
    }
    if (cam_y > y + h) {
        draw_face(5, 6, 7, 8, color_light[color]);
    }
}
// 세계의 한 점을 카메라가 보는 방향으로 돌려 둔다 (point_z가 카메라 앞쪽 거리)
// 멀수록 작게: 화면 자리 = 좌표 × zoom ÷ 거리
function set_point(n, x, y, z) {
    let dx = x - cam_x;
    let dy = y - cam_y;
    let dz = z - cam_z;
    let front = dx * sin + dz * cos;
    point_x[n] = dx * cos - dz * sin;
    point_y[n] = dy * tilt_cos + front * tilt_sin;
    point_z[n] = front * tilt_cos - dy * tilt_sin;
    if (point_z[n] >= 0.2) {
        screen_x[n] = point_x[n] * zoom / point_z[n];
        screen_y[n] = point_y[n] * zoom / point_z[n];
    }
}

function draw_face(a, b, c, d, color) {
    if ((point_z[a] >= 0.2 && point_z[b] >= 0.2) && (point_z[c] >= 0.2 && point_z[d] >= 0.2)) {
        fillStop();
        goto(screen_x[a], screen_y[a]);
        fillColorHex(color);
        fillStart();
        goto(screen_x[b], screen_y[b]);
        goto(screen_x[c], screen_y[c]);
        goto(screen_x[d], screen_y[d]);
    } else {
        // 카메라 뒤로 넘어간 부분은 잘라 낸다
        fill_color = color;
        first_point = 1;
        draw_edge(a, b);
        draw_edge(b, c);
        draw_edge(c, d);
        draw_edge(d, a);
    }
}
function draw_edge(p, q) {
    if (point_z[p] >= 0.2) {
        add_point(point_x[p], point_y[p], point_z[p]);
        if (point_z[q] < 0.2) {
            add_cut_point(p, q);
        }
    } else {
        if (point_z[q] >= 0.2) {
            add_cut_point(p, q);
        }
    }
}
function add_cut_point(p, q) {
    let t = (0.2 - point_z[p]) / (point_z[q] - point_z[p]);
    add_point(point_x[p] + (point_x[q] - point_x[p]) * t, point_y[p] + (point_y[q] - point_y[p]) * t, 0.2);
}
// 멀수록 작게: 화면 위치 = 좌표 × zoom ÷ 거리
function add_point(x, y, z) {
    if (first_point == 1) {
        fillStop();
        goto(x * zoom / z, y * zoom / z);
        fillColorHex(fill_color);
        fillStart();
        first_point = 0;
    } else {
        goto(x * zoom / z, y * zoom / z);
    }
}
function draw_shadow(i) {
    let y = obj_y[i] + obj_h[i] + 0.02;
    let left = player_x - player_r;
    let right = player_x + player_r;
    let front = player_z - player_r;
    let back = player_z + player_r;
    if (left < obj_x[i]) {
        left = obj_x[i];
    }
    if (right > obj_x[i] + obj_w[i]) {
        right = obj_x[i] + obj_w[i];
    }
    if (front < obj_z[i]) {
        front = obj_z[i];
    }
    if (back > obj_z[i] + obj_d[i]) {
        back = obj_z[i] + obj_d[i];
    }
    if (cam_y > y) {
        set_point(1, left, y, front);
        set_point(2, right, y, front);
        set_point(3, right, y, back);
        set_point(4, left, y, back);
        draw_face(1, 2, 3, 4, color_dark[obj_color[i]]);
    }
}

// ================= 한 프레임 =================
function update() {
    update_time();
    update_objs();
    input();
    move_player();
    if (rewinding == 0) {
        update_mobs();
    }
    update_parts();
    find_shadow();
    update_cam();
    update_view();
    sort_order();
    draw();
    if (stage_clear == 1) {
        stage = stage + 1;
        if (stage > last_stage) {
            stage = 1;
        }
        load_stage();
    }
}
