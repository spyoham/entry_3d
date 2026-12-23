// One view in parts: node test/patch.mjs work.ent "t2900,0,1.5,0,-4,70" -> the picture, and which kind of thing darkens it (sun off / sky only)
import { open } from './page.mjs';
const [file, view] = process.argv.slice(2), g = await open(file, { quiet: true }), p = g.page; await p.waitForFunction(() => G('state') > 0); await g.set({ tsN: 1, tW: 16, tH: 9, sW: 16, sH: 9 }); const t = Date.now();
for (;;) { await g.set({ tsG: 2 }); await p.waitForTimeout(300); const s = await g.loops(); if (s.length > 3 && s.every((x) => ['on', 'off', 'resting'].includes(x.state)) || Date.now() - t > 60000) break; }
for (const [n, o] of [['all', {}], ['nosun', { suR: 0, suG: 0, suB: 0 }], ['hzoff', { hzK: 0 }]]) {
    await p.evaluate(async ({ view, o }) => { S({ tsS: 1 }); while (G('tsS')) await frame(); S(o); const K = L('$GPU_K'), [s, la, up, turn, pitch, fov] = view.slice(1).split(',').map(Number), k = Math.round(s / 2) % G('NLINE'), a = Array.from({ length: 11 }, (_, i) => Number(K[k * 11 + i])); S({ cX: a[0] - a[3] * la, cY: a[4] + a[5] * la + up, cZ: a[1] + a[2] * la, tsY: Math.atan2(a[2], a[3]) * 57.29578 + turn, tsP: pitch, tsF: fov, tW: 1280, tH: 720, sW: 1280, sH: 720 }); for (let i = 0; i < 16; i++) { S({ tsG: i ? 1 : 2 }); while (G('tsG')) await frame(); } }, { view, o });
    await g.screen(`test/shots/patch_${n}.png`);
}
await g.close();
