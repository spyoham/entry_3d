// Turrets without a roof: how often a bullet of a machine gun finds a man, and what high explosive that bursts on or beside the tank does to its men.
//   ERAN=2 node test/bullets.mjs out/test.ent [rounds] ["target kind,…"] ["shooter kind:shell,target kind,metres,degrees;…"]
import fs from 'node:fs'; import { start } from './lib.mjs';
const [work = 'out/test.ent', many = '150', kinds = '18,20,19', what = '13:3,20,300,0;13:3,20,300,90;13:3,18,300,0;13:3,18,300,90;13:3,19,300,0'] = process.argv.slice(2), w = await start(work), vm = w.vm; vm.tick(); w.set('tsN', 3); w.set('tsF', 0); while (w.get('state') !== 2) w.one();
const own = JSON.parse(fs.readFileSync(work + '.json', 'utf8')).map, VS = vm.model.lists.findIndex((v) => v.name === 'vmS'), A = (n) => w.live(n), G = (n) => Number(w.get(n)), names = w.items('TNM'), SPN = A('TKS').length / names.length, X = 1760, Z = 700, R = Math.PI / 180;
const quiet = () => { for (let c = 0; c < 16; c++) { if (c < A('UAL').length) { A('URL')[c] = 999; A('URS')[c] = 999; } A('AIC')[c] = 999; A('AIW')[c] = 999; A('WMO')[c] = 2; A('WTI')[c] = -99999; A('AIT')[c] = 0; } A('TKT')[0] = 100; A('TKT')[1] = 100; w.set('btT', 1); w.set('cpV', 0); w.set('cpO', 0); };
const place = (c, k, x, z, h) => { const L = (n, v) => { A(n)[c - 1] = v; }; L('TNK', k); L('TSC', k); L('TPX', x); L('TPZ', z); L('UHD', h); L('UVL', 0); L('UTN', 0); L('UAL', 1); for (const n of ['UTH', 'UST', 'TTU', 'TGU', 'TBR', 'THW', 'UKL', 'UKR', 'UFI', 'UBN', 'UPA', 'URA', 'UPV', 'URV']) L(n, 0); for (const n of ['UEN', 'UGB', 'UBR', 'UTG']) L(n, 1); for (let i = 0; i < 30; i++) A('MDS')[(c - 1) * 30 + i] = 100; };
const men = (c, k) => { const b = A('TKS')[(k - 1) * SPN + 27] * 9, n = A('TKS')[(k - 1) * SPN + 28], o = []; for (let i = 0; i < n; i++) if (A('INS')[b + i * 9] < 6) o.push(100 - A('MDS')[(c - 1) * 30 + i]); return o; };
const bullet = (r) => { const S = vm.listItems(VS); ['BUX', 'BUY', 'BUZ', 'BUU', 'BUV', 'BUW', 'BUP', 'BUQ', 'BUR', 'BUT', 'BUO'].forEach((n, j) => { const o = own[n]; S[o[0] - 1] = r ? 1 : 0; if (r) S[o[0]] = r[j]; }); };
quiet(); for (let c = 1; c <= 10; c++) if (c !== 6) place(c, 1, 60 + c * 14, 1980, 0); w.set('tsF', 2); w.one();
console.log('one bullet at a window 2 m wide, 1.6 to 3.1 m high');
for (const k of kinds.split(',').map(Number)) for (const [turn, up] of [[0, 0], [90, 0], [180, 0], [0, 6]]) {
    let hurt = 0;
    for (let r = 0; r < +many; r++) {
        quiet(); place(6, k, X, Z, 180 + turn); bullet(null); w.set('tsF', 1); w.one(); const y0 = A('TPY')[5], x = X + (Math.random() - 0.5) * 2, y = y0 + 1.6 + Math.random() * 1.5, l = 20, v = 780;
        bullet([x, y + Math.sin(up * R) * l, Z - Math.cos(up * R) * l, 0, -Math.sin(up * R) * v, Math.cos(up * R) * v, x, y, Z - l, 0, 1]); w.set('tsF', 2); w.one(); if (men(6, k).some((q) => q > 0)) hurt++;
    }
    console.log(' ', names[k - 1].padEnd(18), 'turned', String(turn).padStart(3), `from ${up} degrees above: finds a man`, (100 * hurt / +many).toFixed(0).padStart(3) + '%');
}
bullet(null); console.log('high explosive; by the height of the hit: somebody hurt / hits');
for (const q of what.split(';')) {
    const [a, kb, dist, turn] = q.split(',').map((v, i) => (i ? +v : v)), [ka, sh] = a.split(':').map(Number), s = A('TKS')[(ka - 1) * SPN + 25] + sh - 1, v = A('SHL')[s * 11 + 3] * Math.exp(-A('SHL')[s * 11 + 10] * dist), at = {}; let hits = 0, through = 0, hurt = 0, out = 0, lost = 0;
    for (let i = 0; i < +many; i++) {
        quiet(); place(6, kb, X, Z, 180 + turn); for (let j = 0; j < 16; j++) A('SHA')[j] = 0; w.set('tsF', 1); w.one(); const y = A('TPY')[5], ax = (Math.random() * 2 - 1) * 1.5, ay = 0.35 + Math.random() * 2.35, h0 = G('htN'), dead = A('SCD')[5];
        A('SHX')[0] = X + ax; A('SHY')[0] = y + ay + 0.02; A('SHZ')[0] = Z - 25; A('SHU')[0] = 0; A('SHV')[0] = 0; A('SHW')[0] = v; A('SHO')[0] = 1; A('SHI')[0] = s; A('SHD')[0] = dist - 25; A('SHA')[0] = 1; w.set('tsF', 4); w.one();
        if (G('htN') > h0) { hits++; const m = men(6, kb), b = Math.floor(ay / 0.6); at[b] ??= [0, 0]; at[b][0]++; if (G('htR') === 1) through++; if (m.some((x) => x > 0)) { hurt++; at[b][1]++; } out += m.filter((x) => x >= 100).length; if (A('SCD')[5] > dead) lost++; }
    }
    console.log(' ', `${names[ka - 1]} ${w.items('SHM')[s]} > ${names[kb - 1]} turned ${turn}`.padEnd(46), `${hits} hits, ${through} through, somebody hurt ${hurt}, men out ${out}, tank lost ${lost} | ${Object.entries(at).map(([k, x]) => `${(k * 0.6).toFixed(1)} m: ${x[1]}/${x[0]}`).join('  ')}`);
}
process.exit(0);
