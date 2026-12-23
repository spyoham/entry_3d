// The game's own eyes in each car: node test/cams.mjs work.ent [modes 2,3] [kinds 1,2,3,4,5] [--sky k] -> test/shots/cam_<kind>_<mode>.png
import { open } from './page.mjs';
const args = process.argv.slice(2), g = await open(args[0], { quiet: true }), p = g.page, nums = (a, d) => (a && !a.startsWith('--') ? a : d).split(',').map(Number), modes = nums(args[1], '2,3'), kinds = nums(args[2], '1,2,3,4,5');
await p.waitForFunction(() => G('state') > 0); await g.set({ tsN: 1 }); if (args.includes('--sky')) await g.set({ tsS: +args[args.indexOf('--sky') + 1] }); await g.set({ tW: 16, tH: 9, sW: 16, sH: 9 }); const t = Date.now();
for (;;) { await g.set({ tsG: 2 }); await p.waitForTimeout(300); const s = await g.loops(); if (s.length > 3 && s.every((x) => ['on', 'off', 'resting'].includes(x.state)) || Date.now() - t > 60000) { console.log(s.map((x) => x.name + ' ' + x.state).join(', ')); break; } }
for (const k of kinds) for (const m of modes) {
    await p.evaluate(async ([k, m]) => { S({ tsQ: k, tW: 1280, tH: 720, sW: 1280, sH: 720 }); while (G('tsQ')) await frame(); S({ histOk: 0 }); for (let i = 0; i < 16; i++) { S({ tsM: m, tsG: 3 }); while (G('tsG')) await frame(); } }, [k, m]);
    await g.screen(`test/shots/cam_${k}_${m}.png`);
}
console.log(await g.errors()); await g.close();
