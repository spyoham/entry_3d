// 통제된 비교: 실제 사이트의 작품 화면에서, 같은 그림 K장을 같은 자리·같은 크기(무대 가득)로 겹쳐 놓고
// 글상자에 글을 쓰는 방식만 바꿔 가며 초당 틱·화면 수를 잰다. 그림은 받아 둔 작품의 것.
//   node bench.mjs [--boost] [--k 10,30] [--throttle 4]
import fs from 'node:fs';
import { openViewer, localCopy, instrument, sample } from './lib.mjs';
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const boost = process.argv.includes('--boost');
const KS = arg('k', '10,30').split(',').map(Number);
const throttle = +arg('throttle', 1);
const ID = '6af87d00fd75b9cf0d0eafa1';
const src = localCopy('paint.json');
const list = (n) => src.variables.find((v) => v.name === n && v.variableType === 'list').array.map((a) => String(a.data));
const pics = [...list('그림'), list('ui')[0]].map((d) => d.split('n').slice(0, 300));
// 블록 없는 작품: 글상자 하나
const proj = { ...src, functions: [], messages: [], variables: src.variables.filter((v) => v.variableType === 'timer' || v.variableType === 'answer') };
proj.objects = [{ ...src.objects[0], script: '[]' }];
proj.objects[0].entity = { ...proj.objects[0].entity, visible: true, text: ' ' };

const v = await openViewer(ID, { boost, gpu: true });
console.log('engine', JSON.stringify(v.info), 'cpu throttle', throttle);
const { page, frame } = v;
await frame.evaluate((p) => { Entry.clearProject(); Entry.loadProject(p); }, proj);
await page.waitForTimeout(2000);
await frame.evaluate(instrument);
await frame.evaluate(() => { Entry.engine.toggleRun(); setInterval(() => { Entry.requestUpdate = true; }, 4); });
await page.waitForTimeout(1500);
const adv = await frame.evaluate(() => {
  const o = Entry.container.getAllObjects()[0]; const t = o.entity.textObject; const pixi = !!(Entry.stage._app && Entry.stage._app.renderer);
  const c = document.createElement('canvas').getContext('2d'); c.font = pixi ? o.entity.getFont() : t.font;
  const w = (ch) => +(c.measureText(ch.repeat(100)).width / 100).toFixed(4);
  return { font: c.font, emspace: w('\u2003'), full: w('\u2588'), upper: w('\u2580'), lower: w('\u2584'), quadUL: w('\u2598'), quadDiag: w('\u259A'), braille: w('\u28FF'), brailleBlank: w('\u2800'), space: w(' '), lineHeight: pixi ? null : t.lineHeight || t.getMeasuredLineHeight() };
});
console.log('advance (px per glyph)', JSON.stringify(adv));
if (throttle > 1) { const cdp = await v.ctx.newCDPSession(frame).catch(() => v.ctx.newCDPSession(page)); await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle }); }

// 페이지 안: 글을 만들어 K장을 놓는다
const setup = ({ name, K, pics }) => {
  const E = '\u2003', F = '\u2588';
  const Q = [E, '\u2598', '\u259D', '\u2580', '\u2596', '\u258C', '\u259E', '\u259B', '\u2597', '\u259A', '\u2590', '\u259C', '\u2584', '\u2599', '\u259F', F];
  const H = [E, '\u2580', '\u2584', F];
  const rtrim = (l) => l.replace(/[\u2003\u2800]+$/, '');
  const on = (l, x) => (l && l[x] === F ? 1 : 0);
  const enc = {
    full: (L) => ({ lines: L, cw: 1, ch: 1 }),
    half: (L) => { const o = []; for (let y = 0; y < L.length; y += 2) { let s = ''; for (let x = 0; x < 500; x++) s += H[on(L[y], x) | (on(L[y + 1], x) << 1)]; o.push(s); } return { lines: o, cw: 1, ch: 2 }; },
    quad: (L) => { const o = []; for (let y = 0; y < L.length; y += 2) { let s = ''; for (let x = 0; x < 500; x += 2) s += Q[on(L[y], x) | (on(L[y], x + 1) << 1) | (on(L[y + 1], x) << 2) | (on(L[y + 1], x + 1) << 3)]; o.push(s); } return { lines: o, cw: 2, ch: 2 }; },
    braille: (L) => { const o = []; for (let y = 0; y < L.length; y += 4) { let s = ''; for (let x = 0; x < 500; x += 2) { const b = on(L[y], x) | (on(L[y + 1], x) << 1) | (on(L[y + 2], x) << 2) | (on(L[y], x + 1) << 3) | (on(L[y + 1], x + 1) << 4) | (on(L[y + 2], x + 1) << 5) | (on(L[y + 3], x) << 6) | (on(L[y + 3], x + 1) << 7); s += String.fromCharCode(0x2800 + b); } o.push(s); } return { lines: o, cw: 2, ch: 4 }; },
  };
  const [code, ...opt] = name.split('+');
  const trim = opt.includes('trim'), wrap = !opt.includes('nowrap'), hidden = opt.includes('hidden');
  const pixi = !!(Entry.stage._app && Entry.stage._app.renderer);
  const o = Entry.container.getAllObjects()[0];
  while (o.clonedEntities.length < K - 1) o.addCloneEntity(o, o.entity, null);
  while (o.clonedEntities.length > K - 1) o.clonedEntities[o.clonedEntities.length - 1].removeClone();
  const ents = [o.entity, ...o.clonedEntities];
  const fs = o.entity.getFontSize();
  let chars = 0, glyphLines = 0, info = null;
  ents.forEach((e, i) => {
    const r = enc[code](pics[i % pics.length]);
    const lines = trim ? r.lines.map(rtrim) : r.lines;
    const text = lines.join('\n');
    chars += text.length; glyphLines += lines.filter((l) => l.length).length;
    const cols = 500 / r.cw, rows = r.lines.length;
    e.setScaleX(1); e.setScaleY(1);
    if (e.getLineBreak() !== wrap) e.setLineBreak(wrap);
    e.setTextAlign(1); // 왼쪽
    const t = e.textObject;
    const lh = pixi ? null : t.lineHeight || t.getMeasuredLineHeight();
    const adv = (() => { const c = document.createElement('canvas').getContext('2d'); c.font = pixi ? e.getFont() : t.font; return c.measureText('\u2003'.repeat(100)).width / 100; })();
    const Wn = cols * adv;
    if (wrap) { e.setWidth(Math.ceil(Wn) + 2); }
    e.setText(text);
    const Hn = pixi ? t.getMeasuredHeight() : rows * lh;
    if (wrap) e.setHeight(Hn + 4);
    const sx = 480 / Wn, sy = 270 / Hn;
    e.setScaleX(sx); e.setScaleY(sy);
    if (wrap) { e.setX(0); e.setY(0); } else { e.setX(-240); e.setY(135 - (pixi ? 0 : (lh / 2) * sy)); }
    e.setColour(['#000000', '#e8308c', '#4030e8', '#30e849', '#e88c30'][i % 5]);
    e.setVisible(!hidden);
    info = { cols, rows, lh, adv: +adv.toFixed(3), boxW: +e.getWidth().toFixed(0), boxH: +e.getHeight().toFixed(0), sx: +sx.toFixed(4), sy: +sy.toFixed(4) };
  });
  Entry.requestUpdate = true;
  return { chars, glyphLines, info };
};

const names = ['full', 'full+hidden', 'full+trim', 'full+nowrap', 'full+trim+nowrap', 'half+trim', 'quad', 'quad+trim', 'quad+trim+nowrap', 'braille+trim', 'full'];
const out = [];
const cvr = await frame.evaluate(() => { const r = document.querySelector('#entryCanvas').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
const fb = await (await frame.frameElement()).boundingBox();
for (const K of KS) {
  for (const name of names) {
    const a = await frame.evaluate(setup, { name, K, pics });
    await page.waitForTimeout(1500);
    const s = await frame.evaluate(sample, 4000);
    // 글 한 장을 고쳐 쓰는 값: 글쓰기 블록이 하는 일(setText) + 그 다음 화면 한 번
    const edit = name.includes('hidden') ? null : await frame.evaluate(async () => {
      const e = Entry.container.getAllObjects()[0].entity; const t0 = e.getText(); const r = [];
      for (let i = 0; i < 5; i++) {
        const t = i % 2 ? t0 : '\u2588' + t0.slice(1);
        await new Promise((q) => setTimeout(q, 120));
        const a = performance.now(); e.setText(t); const b = performance.now(); Entry.requestUpdate = true; Entry.stage.update(); const c = performance.now();
        r.push([b - a, c - b]);
      }
      r.sort((x, y) => x[0] + x[1] - y[0] - y[1]); const m = r[2];
      return { write: +m[0].toFixed(1), render: +m[1].toFixed(1) };
    });
    out.push({ K, name, chars: a.chars, ...s, edit });
    console.log(('K=' + K).padEnd(5), name.padEnd(18), 'chars', String(a.chars).padStart(8), 'ticks/s', String(s.ticks).padStart(5), 'renders/s', String(s.renders).padStart(5), 'raf/s', String(s.raf).padStart(5), 'js ms', String(s.ms.med).padStart(6), 'edit', JSON.stringify(edit), K === KS[0] && process.argv.includes('--info') ? JSON.stringify(a.info) : '');
    if (K === KS[0]) await page.screenshot({ path: 'shots/bench_' + (boost ? 'boost_' : '') + name.replace(/\+/g, '_') + '.png', clip: { x: fb.x + cvr.x, y: fb.y + cvr.y, width: cvr.w, height: cvr.h } });
  }
}
fs.writeFileSync('bench' + (boost ? '_boost' : '') + (throttle > 1 ? '_x' + throttle : '') + '.json', JSON.stringify({ engine: v.info, adv, throttle, rows: out }, null, 1));
if (v.errors.length) console.log('errors', v.errors.slice(0, 5));
await v.browser.close();
