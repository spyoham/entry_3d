// One against one at a place and distance of our choosing: the sight, a shot, the picture of the hit.   node test/duel.mjs work.ent name kindA kindB distance [turnB] [shell]
import { open } from './page.mjs';
const [work = 'out/test.ent', name = 'duel', ka = 1, kb = 2, dist = 300, turn = 0, shell = 1] = process.argv.slice(2), g = await open(work, { w: 1600, h: 1000 }), p = g.page, shot = (n) => p.screenshot({ path: `test/shots/${name}_${n}.png`, clip: { x: 250, y: 52, width: 1100, height: 619 } });
await p.waitForFunction(() => G('state') >= 1 || window.player.vm.errors.length, null, { timeout: 90000 }); const tap = async (k) => { await p.keyboard.down(k); await p.waitForTimeout(90); await p.keyboard.up(k); }; await p.waitForTimeout(600); await tap('Enter'); await p.waitForFunction(() => G('state') === 2); await p.waitForTimeout(400);
const put = async (c, k, x, z, a, w = 0) => { await g.set({ tsK: +k, tsX: x, tsZ: z, tsA: a, tsW: w, tsC: c }); await p.waitForFunction(() => G('tsC') === 0); };
// (a field without a hedge between, 1290 m long; the others far away and quiet)
const X = +(process.env.X ?? 1760), Z = +(process.env.Z ?? 400), A = +(process.env.A ?? 340), s = Math.sin(A * Math.PI / 180), d = Math.cos(A * Math.PI / 180); for (let c = 2; c <= 10; c++) if (c !== 6) await put(c, 1, 60 + c * 12, 1990, 0, 999);
await put(1, ka, X, Z, A); await put(6, kb, X + s * dist, Z + d * dist, A + 180 + +turn, 999); await g.set({ viA: A, viP: -1, viM: 0, btT: 30 }); await p.waitForTimeout(2600); await shot(1);
if (+shell > 1) { await tap(String(shell)); } await tap('v'); await p.waitForTimeout(500); await g.set({ rgS: +dist }); await p.waitForTimeout(2500);
// (aim at the middle of the other one)
const aim = () => p.evaluate((y) => { const r = Math.PI / 180, dx = L('TPX')[5] - G('cX'), dz = L('TPZ')[5] - G('cZ'), dy = L('TPY')[5] + y - G('cY'); S({ viA: Math.atan2(dx, dz) / r, viP: Math.atan2(dy, Math.hypot(dx, dz)) / r }); }, +(process.env.Y ?? 1.4)); for (let i = 0; i < 30; i++) { await aim(); await p.waitForTimeout(80); } await shot(2);
await tap('Enter'); for (const [n, t] of [[3, 250], [4, 700], [5, 900], [6, 1500]]) { await p.waitForTimeout(t); await shot(n); }
console.log(JSON.stringify(await p.evaluate(() => ({ hits: G('htN'), result: G('hsR'), armour: G('hsA'), angle: G('hsG'), crew: G('hsM'), ammo: G('hsB'), fire: G('hsF'), dead: G('hsD'), ways: G('hcN'), range: G('tgD'), ms: G('qMs'), errors: window.player.vm.errors.map((e) => e.message) })))); console.log((await g.loops()).map((x) => `${x.name}:${x.state}`).join(' ')); await g.close();
