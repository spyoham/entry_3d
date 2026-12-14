// The screen for runners that have no screen of pixels (tessvm; anything but the accelerator):
// the picture is drawn with the brush, small, PGW x PGH squares. Slow and coarse, but it works.
// There is no file from the viewer and no socket there: the sample plays, and what comes through
// the real-time list is shown.

let PSX = [];               // for every square across: which column of the picture it shows
let uPen = 0;               // 1: this is not the accelerator, the brush draws
let pW = 0, pH = 0, pDw = 0, pDh = 0, pOx = 0, pOy = 0;

// How long a fixed piece of work takes, in seconds: to tell a runner that compiles the work
// from Entry itself, where a picture would take minutes.
function probe() {
    let i = 0, x = 0, t0 = timer(), d = 0;
    for (const _ of rep(200000)) {
        x += i % 7;
        i++;
    }
    d = timer() - t0;
    return d;
}

// The size of the picture changed: where it goes in the squares (kept in proportion).
function penFit() {
    let gx = 1;
    pW = $SCREEN_W;
    pH = $SCREEN_H;
    if (pW * PGH >= pH * PGW) {
        pDw = PGW;
        pDh = Math.max(1, Math.floor(pH * PGW / pW));
    } else {
        pDh = PGH;
        pDw = Math.max(1, Math.floor(pW * PGH / pH));
    }
    pOx = idiv(PGW - pDw, 2);
    pOy = idiv(PGH - pDh, 2);
    PSX = [];
    for (const _ of rep(pDw)) {
        PSX.push(idiv((gx - 1) * pW + idiv(pW, 2), pDw) + 1);
        gx++;
    }
}

// The picture in $SCREEN, with the brush of the object that calls this: a row of squares is a
// row of strokes, one for every run of squares of one colour (from edge to edge: tessvm ends a
// stroke where it ends; Entry rounds the ends, which blurs the squares a little).
function penDraw() {
    let cell = 480 / PGW, gy = 1, gx = 1, from = 0, base = 0, v = 0, y = 0;
    if (pW != $SCREEN_W || pH != $SCREEN_H) penFit();
    eraseAll();
    // black all over
    penColorHex('#000000');
    penSize(300);
    goto(-240, 0);
    penDown();
    goto(240, 0);
    penUp();
    penSize(cell);
    for (const _ of rep(pDh)) {
        y = 135 - (pOy + gy - 0.5) * cell;
        base = idiv((gy - 1) * pH + idiv(pH, 2), pDh) * pW;
        gx = 1;
        while (gx <= pDw) {
            v = $SCREEN[base + PSX[gx]];
            from = gx;
            gx++;
            while (gx <= pDw && $SCREEN[base + PSX[gx]] == v) gx++;
            if (v != 0) {
                penColorHex(rgb(idiv(v, 65536), idiv(v, 256) % 256, v % 256));
                goto(-240 + (pOx + from - 1) * cell, y);
                penDown();
                goto(-240 + (pOx + gx - 1) * cell, y);
                penUp();
            }
        }
        gy++;
    }
}

on('start', 'pen', function () {
    let seen = 0;
    for (;;) {
        if (uPen == 1 && $SCREEN_FRAME != seen) {
            seen = $SCREEN_FRAME;
            penDraw();
        }
    }
});
