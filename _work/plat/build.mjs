// Build the 3D platformer tool: src/*.js (EJS) -> .ent
// usage: node build.mjs [out.ent]
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { createRequire } from 'node:module';
import { compileProgram } from './ejs.mjs';
import { packEnt } from './pack.mjs';
const require = createRequire(new URL('../../entry-vibe-coding/package.json', import.meta.url));
const HERE = path.dirname(url.fileURLToPath(import.meta.url));
export const NAME = '3D 플랫포머 툴', VERSION = '1.1';
export const FILES = ['engine.js', 'mobs.js', 'stages.js', 'main.js'];
export const consts = {};
export const allConsts = (more = {}) => ({ ...consts, ...more });
// the model codec and the example models live in the design tool's page
export const TOOL = path.join(HERE, '..', '..', '플랫포머 모델 만들기.html');
export function toolCodec() {
    const m = fs.readFileSync(TOOL, 'utf8').match(/<script id="codec">([^]*?)<\/script>/);
    return new Function(m[1] + '\nreturn { Codec, SAMPLES };')();
}
export function sources({ mobile = false } = {}) {
    const { Codec, SAMPLES } = toolCodec();
    // 모델: 디자인 툴에서 복사한 코드를 add_model 블록에 붙여 넣는다
    const models = 'function load_models() {\n' + Object.values(SAMPLES).map(m => `    add_model('${Codec.encode(m)}');\n`).join('') + '}\n';
    let src = models + FILES.map(f => fs.readFileSync(path.join(HERE, 'src', f), 'utf8')).join('\n');
    // the simulator has no buttons: neither their variables nor the places they are asked about
    if (mobile) src += '\n' + fs.readFileSync(path.join(HERE, 'src', 'mobile.js'), 'utf8');
    else {
        src = src.replace(/ \|\| btn\[\d+\] == 1/g, '');
        if (src.includes('btn')) throw new Error('a button is still asked about in the simulator');
    }
    return { src };
}

// how the blocks a stage and a mob are written with read in the editor
const LABELS = {
    start_pos: 'start_pos %1 %2 %3',
    platform: 'platform pos %1 %2 %3 size %4 %5 %6 color %7',
    moving_platform: 'moving_platform pos %1 %2 %3 size %4 %5 %6 color %7 move %8 %9 %10 period %11',
    spike: 'spike pos %1 %2 %3 size %4 %5',
    gear: 'gear pos %1 %2 %3',
    flag: 'flag pos %1 %2 %3',
    goal: 'goal pos %1 %2 %3',
    structure: 'structure %1 pos %2 %3 %4 turn %5',
    mob: 'mob %1 pos %2 %3 %4 turn %5',
    walk: 'walk %1 speed %2',
    patrol: 'patrol %1 speed %2 range %3',
    move_mob: 'move_mob %1 speed %2 %3 %4',
    turn_mob: 'turn_mob %1 to %2',
};

const DOT = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
async function sky() {
    const sharp = require('sharp');
    const W = 480, H = 270, px = Buffer.alloc(W * H * 3);
    const top = [96, 160, 232], bottom = [214, 236, 250];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) px[(y * W + x) * 3 + c] = Math.round(top[c] + (bottom[c] - top[c]) * y / (H - 1));
    return sharp(px, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
}
// blocks outside functions: every block, and without the number / text values
function countBlocks(script) {
    let all = 0, values = 0;
    (function walk(b) {
        if (!b || typeof b !== 'object') return;
        if (Array.isArray(b)) { b.forEach(walk); return; }
        if (b.type) { all++; if (b.type === 'number' || b.type === 'text') values++; }
        if (b.params) walk(b.params);
        if (b.statements) walk(b.statements);
    })(script);
    return { all, values };
}

// the buttons for tablets and phones (hidden on a desktop): a see-through disc with an arrow or a letter, at its place on the stage
const BUTTONS = [
    ['up', -185, -45, 44, 0], ['down', -185, -115, 44, 180], ['left', -220, -80, 44, 270], ['right', -150, -80, 44, 90],
    ['jump', 195, -95, 60, 'J'], ['rewind', 130, -112, 40, 'E'],
    ['cam_left', 165, 10, 36, 270], ['cam_right', 225, 10, 36, 90], ['cam_up', 195, 40, 36, 0], ['cam_down', 195, -20, 36, 180],
];
// one object, a shape for every button: its clones take the shape and the place of their number (src/mobile.js)
async function buttons(prog) {
    const sharp = require('sharp');
    const pictures = [];
    for (const [name, x, y, size, mark] of BUTTONS) {
        const px = size * 2, c = px / 2;
        const glyph = typeof mark === 'number'
            ? `<polygon points="${c},${c - px * 0.22} ${c + px * 0.2},${c + px * 0.14} ${c - px * 0.2},${c + px * 0.14}" transform="rotate(${mark} ${c} ${c})" fill="#1b1e25" fill-opacity="0.75"/>`
            : `<text x="${c}" y="${c + px * 0.13}" font-family="Arial" font-weight="bold" font-size="${px * 0.36}" text-anchor="middle" fill="#1b1e25" fill-opacity="0.75">${mark}</text>`;
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}"><circle cx="${c}" cy="${c}" r="${c - 2}" fill="#ffffff" fill-opacity="0.45" stroke="#1b1e25" stroke-opacity="0.5" stroke-width="3"/>${glyph}</svg>`;
        const buf = await sharp(Buffer.from(svg)).png().toBuffer();
        pictures.push({ id: 'p_' + name, name, buf, w: px, h: px });
    }
    return [{ id: 'button', name: 'button', pictures, script: prog.objectScripts.button, entity: { x: BUTTONS[0][1], y: BUTTONS[0][2], scaleX: 0.5, scaleY: 0.5 } }];
}

export async function buildProject(out, { mobile = true } = {}) {
    const { src } = sources({ mobile });
    const prog = compileProgram([src], { natural: true, spaces: false, skipZeroInit: true, labels: LABELS });
    const objects = [
        ...(mobile ? await buttons(prog) : []),
        { id: '붓', name: '붓', pictures: [{ id: 'p1', name: '점', buf: DOT, w: 1, h: 1 }], script: prog.objectScripts['붓'] },
    ];
    const project = packEnt(out, { name: `${NAME} v${VERSION}`, tmpDir: path.join(HERE, '.pack'), variables: prog.variables, functions: prog.functions, messages: prog.messages, objects, speed: 60 });
    const outside = objects.reduce((a, o) => { const c = countBlocks(o.script || []); return { all: a.all + c.all, values: a.values + c.values }; }, { all: 0, values: 0 });
    const inside = prog.functions.reduce((a, f) => a + countBlocks(JSON.parse(f.content)).all, 0);
    return { project, stats: { ...prog.stats, outsideBlocks: outside.all, outsideWithoutValues: outside.all - outside.values, insideFunctions: inside, bytes: fs.statSync(out).size } };
}

if (process.argv[1] && import.meta.url === url.pathToFileURL(path.resolve(process.argv[1])).href) {
    const out = process.argv.slice(2).find(a => !a.startsWith('--')) || path.join(HERE, 'plat.ent');
    console.log('wrote', out, JSON.stringify((await buildProject(out)).stats));
}
