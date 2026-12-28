// The garage's numbers: what the first plate is and what there is to go through, at many places of every tank (of the era in ERAN), from ahead, aslant and from the side.   node test/plumb.mjs out/test.ent [places] -> out/plumb_<era>.json, a line for each tank and side
import fs from 'node:fs'; import { start } from './lib.mjs';
const [work = 'out/test.ent', many = '150', out = ''] = process.argv.slice(2), w = await start(work), vm = w.vm; vm.tick(); w.set('tsN', 1); w.one(); for (let i = 0; i < 3000 && w.get('state') === 0; i++) w.one();
const G = (n) => Number(w.get(n)), names = w.items('TNM'), first = G('erF'), n = G('erM'), rows = []; let seed = 5; const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return seed / 4294967296; };
for (let k = 1; k <= n; k++) {
    w.set('tsN', 4); w.set('tsU', k); w.one(); w.live('TTU')[0] = 0; w.live('TGU')[0] = 0; w.one();
    for (const yaw of [180, 140, 90]) {
        const l = []; for (let i = 0; i < +many; i++) { const u = (rnd() * 2 - 1) * 150, v = (rnd() * 2 - 1) * 70; vm.mouseMove(u + 30, v); w.set('gaA', G('hmA') + yaw); w.set('gaP', -6); w.set('gaD', 9); w.one(); if (G('gaF') > 0) l.push([Math.round(u), Math.round(v), G('gaO'), +G('gaF').toFixed(0), +G('gaI').toFixed(0), +G('gaM').toFixed(0), +G('gaR').toFixed(0), +G('gaC').toFixed(0), Array.from(w.items('GAL'))]); else l.push(null); }
        rows.push([names[first + k - 1], yaw, l]); const h = l.filter(Boolean), md = (j) => { const s = h.map((q) => q[j]).sort((a, b) => a - b); return s.length ? `${s[s.length >> 2]} ${s[s.length >> 1]} ${s[(s.length * 3) >> 2]}` : '-'; }; console.log(names[first + k - 1].padEnd(16), String(yaw).padStart(4), 'places on it', h.length, '| first plate', md(3), '| to go through', md(5), '(quarter, half, three quarters)');
    }
}
if (out) fs.writeFileSync(out, JSON.stringify(rows)); process.exit(0);
