// One small picture by the card and by the processor, pixel for pixel: node test/cmp.mjs work.ent "x,y,z,yaw,pitch,fov" [w] [h]  -> where they differ, and both as pictures
import { open } from './page.mjs'; import { writePng } from './lib.mjs';
const [file, view = '797,234,733,-36,-3,70', w = 160, h = 90] = process.argv.slice(2), g = await open(file, { quiet: true }), [x, y, z, yaw, pitch, fov] = view.split(',').map(Number);
await g.page.waitForFunction(() => G('state') > 0); await g.set({ tsN: 1, cX: x, cY: y, cZ: z, tsY: yaw, tsP: pitch, tsF: fov, tW: +w, tH: +h, sW: +w, sH: +h });
const r = await g.page.evaluate(async () => {
    const { gpu } = window.player.vm, old = gpu.compare, res = []; let n = 0;
    gpu.compare = function (x) { if (/trace/.test(x.loop.name)) { const lists = [...x.hold.lists.entries()].map(([k, v]) => [window.player.vm.model.lists[k]?.name, Array.from(v.items.slice(0, G('tW') * G('tH'))), Array.from(L(window.player.vm.model.lists[k].name)).slice(0, G('tW') * G('tH')).map(Number)]); res.push(lists); } return old.call(this, x); };
    const t = gpu.loops.find((x) => /trace/.test(x.loop.name)); while ((!res.length || t.state === 'making' || t.state === 'checking') && n++ < 700) { S({ tsG: 2 }); while (G('tsG')) await frame(); await new Promise((q) => setTimeout(q, 60)); }
    return { lists: res.at(-1), times: res.length, say: window.player.vm.gpu.report().detail };
});
console.log(r.say, r.times, 'comparisons'); if (!r.lists) { console.log('nothing was compared'); await g.close(); process.exit(1); }
const W = +w, H = +h; for (const [name, a, b] of r.lists) { let d = 0, nan = 0, first = -1; for (let i = 0; i < a.length; i++) { if (!Number.isFinite(a[i])) nan++; if (Math.abs(a[i] - b[i]) > 0.01) { d++; if (first < 0) first = i; } } console.log(name, 'differ', d, 'of', a.length, 'not numbers', nan, 'first', first % W, Math.floor(first / W), a[first], b[first]); }
const pic = (k) => { const rgb = Buffer.alloc(W * H * 3); const L3 = ['$GPU_PR', '$GPU_PG', '$GPU_PB'].map((n) => r.lists.find((l) => l[0] === n)[k]); for (let i = 0; i < W * H; i++) for (let c = 0; c < 3; c++) rgb[i * 3 + c] = Math.max(0, Math.min(255, Math.sqrt(L3[c][i]) * 255)) || 0; return rgb; };
writePng('test/shots/cmp_gpu.png', { w: W, h: H, rgb: pic(1) }); writePng('test/shots/cmp_cpu.png', { w: W, h: H, rgb: pic(2) }); await g.close();
