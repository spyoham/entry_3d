function main() {
    init();
    for (;;) {
        update();
    }
}
// 함수 밖 코드는 이것뿐이다
on('start', '붓', function () {
    main();
});
