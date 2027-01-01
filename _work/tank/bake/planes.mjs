// The aeroplanes over the field, of the same parts as the tanks (parts.mjs): one with a propeller, one with jets; of no make in particular. They are only ever seen from below and from afar.
//   plane(jet, MN) -> { bodies: [the aeroplane, one of its bombs] }; its own space as a tank's: x to its left, y up, z ahead, mm; 0 is its middle
import { Body } from './parts.mjs';
const flatUp = [0, 90], side = [90, 0];
/** a flat thing seen from above: corners (x to the left, z ahead) of its left half from the front backwards, both halves in one */
const wing = (B, mat, y, h, half, o = {}) => { const P = [...half, ...[...half].reverse().filter(([x]) => x > 0).map(([x, z]) => [-x, z])]; return B.prism(mat, [0, y, 0], flatUp, h, P.map(([x, z]) => [x, -z]), { foot: 1, clean: 1, ...o }); };
const upright = (B, mat, x, w, pts, o = {}) => B.prism(mat, [x - w / 2, 0, 0], side, w, pts.map(([z, y]) => [-z, y]), { foot: 1, clean: 1, ...o });
function propeller(MN) {
    const B = new Body('plane', MN);
    B.turned('paint', [0, 0, 0], [0, 0], 12, [[-6300, 40], [-5300, 230], [-3200, 500], [-900, 690], [1100, 740], [2700, 730], [3350, 690], [3480, 520], [3480, 0]], { clean: 1 });
    B.turned('dark', [0, 0, 3400], [0, 0], 10, [[0, 430], [60, 430], [60, 0]], { clean: 1 }); B.turned('dark', [0, 0, 3460], [0, 0], 8, [[0, 210], [260, 190], [520, 60], [560, 0]], { clean: 1 });
    wing(B, 'paint', -330, 190, [[0, 1500], [1000, 1480], [4900, 900], [5900, 620], [6150, 260], [5900, -60], [4900, -380], [1000, -1250], [0, -1300]], { taper: 90 });
    wing(B, 'paint', 130, 100, [[0, -4700], [1500, -4880], [2150, -5150], [2150, -5500], [1400, -5900], [0, -5900]], { taper: 40 });
    upright(B, 'paint', 0, 100, [[-4500, 250], [-5200, 1350], [-5550, 1700], [-6050, 1720], [-6350, 1300], [-6400, 100]], { taper: 30 });
    B.turned('dark', [0, 560, 300], [0, 0], 8, [[-1500, 0], [-900, 260], [0, 400], [700, 330], [1150, 0]], { clean: 1 });
    B.turned('steel', [2300, -640, 0], [0, 0], 8, [[-700, 0], [-500, 120], [-100, 190], [500, 180], [800, 0]], { mir: 1, clean: 1 });
    return B;
}
function jet(MN) {
    const B = new Body('plane', MN);
    B.turned('paint', [0, 0, 0], [0, 0], 12, [[-6900, 420], [-4500, 760], [-1500, 900], [2200, 860], [4700, 620], [6800, 260], [7700, 30], [7750, 0]], { clean: 1 });
    B.turned('dark', [0, 0, -6950], [0, 0], 12, [[0, 400], [30, 400], [30, 0]], { clean: 1 });
    B.turned('paint', [1080, -60, -900], [0, 0], 10, [[-2900, 330], [-1200, 520], [1700, 540], [3100, 470], [3110, 0]], { mir: 1, clean: 1 }); B.turned('black', [1080, -60, 2220], [0, 0], 10, [[0, 430], [20, 430], [20, 0]], { mir: 1, clean: 1 });
    wing(B, 'paint', -260, 200, [[0, 2600], [1400, 1700], [5100, -2100], [5250, -2500], [5100, -3250], [1400, -2500], [0, -2450]], { taper: 90 });
    wing(B, 'paint', 60, 120, [[0, -4700], [700, -4850], [2700, -6500], [2750, -6950], [2500, -7200], [700, -6600], [0, -6500]], { taper: 40 });
    upright(B, 'paint', 0, 130, [[-3500, 650], [-6000, 2650], [-7050, 2750], [-6950, 350]], { taper: 30 });
    B.turned('glass', [0, 640, 3600], [0, 4], 8, [[-1900, 0], [-1100, 330], [0, 430], [900, 330], [1500, 0]], { clean: 1 });
    B.turned('steel', [2700, -640, -1100], [0, 0], 8, [[-900, 0], [-650, 130], [-100, 200], [600, 190], [1000, 0]], { mir: 1, clean: 1 });
    return B;
}
function bomb(MN) {
    const B = new Body('bomb', MN); B.turned('paint', [0, 0, 0], [0, 0], 10, [[-950, 60], [-500, 140], [-100, 190], [450, 180], [750, 90], [820, 0]], { clean: 1 });
    B.block('steel', [0, 0, -1000], [460, 14, 320], { clean: 1 }); B.block('steel', [0, 0, -1000], [14, 460, 320], { clean: 1 }); return B;
}
export const plane = (isJet, MN) => ({ bodies: [isJet ? jet(MN) : propeller(MN), bomb(MN)] });
