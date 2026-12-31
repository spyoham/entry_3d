// The mouse on a text box, point by point, against the real Entry: only the letters are there when the box has no
// background, and a click between them reaches what lies behind.
//   node test/textink.mjs [--show]
import { openRealEntry } from './real/entry.mjs';
import { openMine } from './real/mine.mjs';
import { pagePrepare, pageStart, pageStop } from './real/entry.mjs';

const show = process.argv.includes('--show');
const box = (id, entity) => ({
    id, name: id, objectType: 'textBox', scene: 'S', script: '[]', text: entity.text, rotateMethod: 'free', lock: false, sprite: { pictures: [], sounds: [] },
    entity: { x: 0, y: 0, regX: 0, regY: 0, scaleX: 1, scaleY: 1, rotation: 0, direction: 90, width: 100, height: 40, visible: true, colour: '#204080', bgColor: 'transparent', textAlign: 0, lineBreak: false,
        underLine: false, strike: false, font: `${entity.fontSize ?? 20}px Arial`, fontSize: 20, ...entity },
});
const BOXES = {
    middle: { text: 'Hello World', fontSize: 40 },
    left: { text: 'Left side', fontSize: 30, textAlign: 1 },
    right: { text: 'Right', fontSize: 34, textAlign: 2 },
    lines: { text: 'one\ntwo three\nfour', fontSize: 26 },
    breaking: { text: 'a longer text that breaks its lines letter by letter in its box', fontSize: 24, lineBreak: true, width: 170, height: 120, textAlign: 1 },
    low: { text: 'a longer text that breaks its lines letter by letter in its box', fontSize: 24, lineBreak: true, width: 170, height: 90 },
    turned: { text: 'Turned', fontSize: 40, rotation: 40, scaleX: 1.4, scaleY: 0.8 },
    small: { text: 'small letters here', fontSize: 14, scaleX: 2, scaleY: 2 },
    lined: { text: 'Lined', fontSize: 40, underLine: true, strike: true },
    filled: { text: 'Filled', fontSize: 30, bgColor: '#ffe0a0' },
    'filled-left': { text: 'Fi\nlled', fontSize: 30, bgColor: '#ffe0a0', textAlign: 1 },
    bold: { text: 'Bold one', font: 'bold italic 36px Arial', fontSize: 36 },
};
const STEP = 3;
const points = [];
for (let y = 130; y >= -130; y -= STEP) for (let x = -236; x <= 236; x += STEP) points.push([x, y]);

const real = await openRealEntry();
let bad = 0;
try {
    const { frame } = await real.enginePage();
    const mine = await openMine(real.context);
    for (const [name, entity] of Object.entries(BOXES)) {
        const project = { speed: 60, scenes: [{ id: 'S', name: 'S' }], variables: [], messages: [], functions: [], tables: [], expansionBlocks: [], aiUtilizeBlocks: [], hardwareLiteBlocks: [],
            externalModules: [], externalModulesLite: [], objects: [box('text', entity), box('behind', { text: ' ', bgColor: '#ffffff', lineBreak: true, width: 480, height: 270 })] };
        await frame.evaluate(pagePrepare, { project, seed: 1 });
        await frame.evaluate(pageStart);
        const theirs = await frame.evaluate((list) => {
            const E = window.Entry;
            const e = E.container.getObject('text').entity;
            const canvas = E.stage.canvas;
            E.stage.update();
            return list.map(([x, y]) => {
                canvas.mouseX = (x + 240) * 4 / 3;
                canvas.mouseY = (135 - y) * 4 / 3;
                const on = Boolean(E.block.reach_something.func(e, { getField: () => 'mouse' }));
                let under = canvas._getObjectsUnderPoint(canvas.mouseX, canvas.mouseY, null, true); // (as a click finds it)
                while (under && !under.entity) under = under.parent;
                return `${on ? 1 : 0}${under?.entity?.parent?.id ?? '-'}`;
            });
        }, points);
        await frame.evaluate(pageStop);
        const ours = await mine.page.evaluate(async ({ project, list }) => {
            const { hitsPoint, pick } = await import('/src/collide.js');
            const vm = new window.AccelVm(project, { mode: 'entry', clock: 'frame', host: { ...window.AccelText } });
            vm.start();
            const e = vm.targetById.get('text').entity;
            return list.map(([x, y]) => `${hitsPoint(e, x, y) ? 1 : 0}${pick(vm.displayList, x, y)?.target.id ?? '-'}`);
        }, { project, list: points });
        let differ = 0;
        let on = 0;
        const rows = [];
        points.forEach((p, i) => { if (theirs[i] !== ours[i]) differ++; if (theirs[i][0] === '1') on++; });
        if (show) {
            const wide = points.filter((p) => p[1] === points[0][1]).length;
            for (let i = 0; i < points.length; i += wide) rows.push(points.slice(i, i + wide).map((_, k) => (theirs[i + k][0] === '1' ? (ours[i + k][0] === '1' ? '#' : 'E') : ours[i + k][0] === '1' ? 'm' : '.')).join(''));
            console.log(rows.filter((r) => /[#Em]/.test(r)).join('\n'));
        }
        if (process.argv.includes('--sample')) { const count = {}; points.forEach((p, i) => { const k = theirs[i] + ' / ' + ours[i]; count[k] = (count[k] ?? 0) + 1; }); console.log(count); }
        const fine = differ <= Math.max(2, on * 0.02);
        if (!fine) bad++;
        console.log(`${fine ? 'same' : 'DIFF'} ${name}: ${on} of ${points.length} points on it, ${differ} differ`);
    }
} finally { await real.close(); }
console.log(bad ? `${bad} case(s) differ` : 'all the same');
process.exit(bad ? 1 : 0);
