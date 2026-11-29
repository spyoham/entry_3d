// 화면 단추: 컴퓨터에서는 숨기고, 태블릿과 스마트폰에서는 누르면 1, 떼면 0
on('start', 'up', function () {
    if (onDesktop()) {
        hide();
    }
});
on('click', 'up', function () {
    btn_up = 1;
});
on('release', 'up', function () {
    btn_up = 0;
});
on('start', 'down', function () {
    if (onDesktop()) {
        hide();
    }
});
on('click', 'down', function () {
    btn_down = 1;
});
on('release', 'down', function () {
    btn_down = 0;
});
on('start', 'left', function () {
    if (onDesktop()) {
        hide();
    }
});
on('click', 'left', function () {
    btn_left = 1;
});
on('release', 'left', function () {
    btn_left = 0;
});
on('start', 'right', function () {
    if (onDesktop()) {
        hide();
    }
});
on('click', 'right', function () {
    btn_right = 1;
});
on('release', 'right', function () {
    btn_right = 0;
});
on('start', 'jump', function () {
    if (onDesktop()) {
        hide();
    }
});
on('click', 'jump', function () {
    btn_jump = 1;
});
on('release', 'jump', function () {
    btn_jump = 0;
});
on('start', 'rewind', function () {
    if (onDesktop()) {
        hide();
    }
});
on('click', 'rewind', function () {
    btn_rewind = 1;
});
on('release', 'rewind', function () {
    btn_rewind = 0;
});
on('start', 'cam_left', function () {
    if (onDesktop()) {
        hide();
    }
});
on('click', 'cam_left', function () {
    btn_cam_left = 1;
});
on('release', 'cam_left', function () {
    btn_cam_left = 0;
});
on('start', 'cam_right', function () {
    if (onDesktop()) {
        hide();
    }
});
on('click', 'cam_right', function () {
    btn_cam_right = 1;
});
on('release', 'cam_right', function () {
    btn_cam_right = 0;
});
on('start', 'cam_up', function () {
    if (onDesktop()) {
        hide();
    }
});
on('click', 'cam_up', function () {
    btn_cam_up = 1;
});
on('release', 'cam_up', function () {
    btn_cam_up = 0;
});
on('start', 'cam_down', function () {
    if (onDesktop()) {
        hide();
    }
});
on('click', 'cam_down', function () {
    btn_cam_down = 1;
});
on('release', 'cam_down', function () {
    btn_cam_down = 0;
});
