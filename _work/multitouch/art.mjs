// The pictures: drawn as SVG, written as PNG into img/ (twice the size they have on the stage; the backdrop 640 x 360).
//   node art.mjs
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(new URL('../../entry-vibe-coding/package.json', import.meta.url));
const sharp = require('sharp');
const HERE = path.dirname(url.fileURLToPath(import.meta.url));
const DIR = path.join(HERE, 'img');
fs.mkdirSync(DIR, { recursive: true });

// w, h: stage units; k: pixels a unit
async function draw(name, w, h, body, k = 2) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * k}" height="${h * k}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
    await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(path.join(DIR, name + '.png'));
}
const FONT = `font-family="Malgun Gothic" font-weight="700" text-anchor="middle"`;

// one colour for each finger, one for each key
export const FINGER = ['#ff5d73', '#ffb13d', '#ffe14d', '#5fe08a', '#3fd0ff', '#7f9bff', '#c58bff', '#ff8ad8', '#9be7d8', '#f3f6ff'];
export const KEY = ['#ff5d73', '#ff9447', '#ffd23f', '#5fd67e', '#35c6e8', '#5b8cff', '#a877ff', '#ff7bc4'];
const NOTE = ['도', '레', '미', '파', '솔', '라', '시', '도'];

await draw('back', 480, 270, `
  <defs><radialGradient id="g" cx="50%" cy="46%" r="75%"><stop offset="0" stop-color="#1c2748"/><stop offset="1" stop-color="#0b1020"/></radialGradient></defs>
  <rect width="480" height="270" fill="url(#g)"/>
  <rect width="480" height="30" fill="#080c18"/>`, 640 / 480);
await draw('tab', 150, 30, `<rect x="4" y="3" width="142" height="24" rx="12" fill="#3a66ff"/>`);

// the sensor. Whatever is to be touched must be painted to the last pixel: Entry asks the picture's own pixel
// (its opacity times the object's has to be more than 1 of 255)
await draw('cell_grid', 30, 30, `<rect width="30" height="30" fill="#fff" fill-opacity=".25"/><rect x=".5" y=".5" width="29" height="29" fill="none" stroke="#fff"/>`);
await draw('cell_down', 30, 30, `<rect width="30" height="30" fill="#fff" fill-opacity=".3"/><rect x="1.5" y="1.5" width="27" height="27" fill="none" stroke="#fff" stroke-width="3"/>`);
await draw('cell_clear', 30, 30, `<rect width="30" height="30" fill="#fff"/>`);

for (let i = 0; i < 10; i++) {
    const c = FINGER[i];
    await draw(`mark${i + 1}`, 84, 84, `
      <defs><radialGradient id="g"><stop offset=".45" stop-color="${c}" stop-opacity=".62"/><stop offset="1" stop-color="${c}" stop-opacity=".12"/></radialGradient></defs>
      <circle cx="42" cy="42" r="34" fill="url(#g)"/><circle cx="42" cy="42" r="34" fill="none" stroke="${c}" stroke-width="3.5"/>
      <circle cx="66" cy="18" r="13" fill="${c}"/><text x="66" y="24" font-size="17" fill="#0b1020" ${FONT}>${i + 1}</text>`);
    await draw(`ring${i + 1}`, 120, 120, `<circle cx="60" cy="60" r="55" fill="none" stroke="${c}" stroke-width="5"/>`);
}
for (let i = 0; i < 8; i++) {
    const c = KEY[i];
    const face = (lit) => `
      <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity="${lit ? 1 : 0.62}"/></linearGradient></defs>
      <rect x="3" y="3" width="54" height="172" rx="11" fill="#0b1020"/><rect x="3" y="3" width="54" height="172" rx="11" fill="url(#g)"/>
      ${lit ? '<rect x="3" y="3" width="54" height="172" rx="11" fill="#fff" fill-opacity=".45"/><rect x="5" y="5" width="50" height="168" rx="9" fill="none" stroke="#fff" stroke-width="4"/>' : '<rect x="9" y="9" width="42" height="12" rx="6" fill="#fff" fill-opacity=".28"/>'}
      ${i === 7 ? '<circle cx="30" cy="127" r="2.6" fill="#0b1020"/>' : ''}
      <text x="30" y="154" font-size="22" fill="#0b1020" ${FONT}>${NOTE[i]}</text>`;
    await draw(`key${i + 1}`, 60, 178, face(false));
    await draw(`key${i + 1}_on`, 60, 178, face(true));
}
// the four buttons of the game: left up, left down, right up, right down
for (const [side, c] of [['l', '#ff5d73'], ['r', '#3fd0ff']]) for (const up of [true, false]) for (const on of [false, true]) {
    await draw(`btn_${side}${up ? 'u' : 'd'}${on ? '_on' : ''}`, 60, 120, `
      <rect x="4" y="4" width="52" height="112" rx="13" fill="${c}" fill-opacity="${on ? 0.95 : 0.2}" stroke="${c}" stroke-width="2.5"/>
      <path d="${up ? 'M30 42 L46 72 L14 72 Z' : 'M30 78 L46 48 L14 48 Z'}" fill="${on ? '#0b1020' : c}" stroke="${on ? '#0b1020' : c}" stroke-width="5" stroke-linejoin="round"/>`);
}
await draw('court', 360, 240, `<rect x="1" y="1" width="358" height="238" fill="#070b16" fill-opacity=".75" stroke="#33436f" stroke-width="2"/>
  <line x1="180" y1="6" x2="180" y2="236" stroke="#33436f" stroke-width="3" stroke-dasharray="9 9"/>`, 640 / 480);
await draw('bat_l', 9, 52, `<rect width="9" height="52" rx="4.5" fill="#ff5d73"/>`);
await draw('bat_r', 9, 52, `<rect width="9" height="52" rx="4.5" fill="#3fd0ff"/>`);
await draw('ball', 14, 14, `<circle cx="7" cy="7" r="7" fill="#fff"/>`);
console.log(fs.readdirSync(DIR).length, 'pictures,', (fs.readdirSync(DIR).reduce((a, f) => a + fs.statSync(path.join(DIR, f)).size, 0) / 1024).toFixed(0), 'KB');
