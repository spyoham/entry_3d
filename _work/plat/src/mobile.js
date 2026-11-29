// 화면 단추 (태블릿·스마트폰에서만): button 오브젝트 하나를 열 번 복제해서 쓴다.
// 복제본마다 자기 번호(id)가 있고, 누르고 있는 동안 btn의 그 번호 칸이 1이다.
// 1 앞, 2 뒤, 3 왼쪽, 4 오른쪽, 5 점프, 6 되감기, 7 카메라 왼쪽, 8 카메라 오른쪽, 9 카메라 위, 10 카메라 아래
let btn = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
let btn_x = [-185, -185, -220, -150, 195, 130, 165, 225, 195, 195];
let btn_y = [-45, -115, -80, -80, -95, -112, 10, 10, 40, -20];
let button$id = 0;
on('start', 'button', function () {
    hide();
    if (!onDesktop()) {
        while (button$id < 10) {
            button$id = button$id + 1;
            cloneSelf();
        }
    }
});
on('clone', 'button', function () {
    costume(button$id);
    goto(btn_x[button$id], btn_y[button$id]);
    show();
});
on('click', 'button', function () {
    btn[button$id] = 1;
});
on('release', 'button', function () {
    btn[button$id] = 0;
});
