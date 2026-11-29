// 모바일 판의 화면 단추: 누르면 1, 떼면 0
on('click', 'up', function () {
    btn_up = 1;
});
on('release', 'up', function () {
    btn_up = 0;
});
on('click', 'down', function () {
    btn_down = 1;
});
on('release', 'down', function () {
    btn_down = 0;
});
on('click', 'left', function () {
    btn_left = 1;
});
on('release', 'left', function () {
    btn_left = 0;
});
on('click', 'right', function () {
    btn_right = 1;
});
on('release', 'right', function () {
    btn_right = 0;
});
on('click', 'jump', function () {
    btn_jump = 1;
});
on('release', 'jump', function () {
    btn_jump = 0;
});
on('click', 'rewind', function () {
    btn_rewind = 1;
});
on('release', 'rewind', function () {
    btn_rewind = 0;
});
on('click', 'cam_left', function () {
    btn_cam_left = 1;
});
on('release', 'cam_left', function () {
    btn_cam_left = 0;
});
on('click', 'cam_right', function () {
    btn_cam_right = 1;
});
on('release', 'cam_right', function () {
    btn_cam_right = 0;
});
on('click', 'cam_up', function () {
    btn_cam_up = 1;
});
on('release', 'cam_up', function () {
    btn_cam_up = 0;
});
on('click', 'cam_down', function () {
    btn_cam_down = 1;
});
on('release', 'cam_down', function () {
    btn_cam_down = 0;
});
