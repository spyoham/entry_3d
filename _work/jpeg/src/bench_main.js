// A main for the tests: decodes the picture in D when told to.
let cmd = 0;
on('start', 'main', function () {
    setup();
    for (;;) {
        if (cmd == 1) {
            decode(1);
            cmd = 0;
        }
    }
});
