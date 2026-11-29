// (v3.5, 11-29) A server's record written short (net.js): 'R2', then strings of cells, twelve letters a cell -
// the room server gives back NOTHING of a room whose lists hold more than about 120,000 items, and a record was
// five numbers a changed block (test/realbig.mjs is the same against the real room server, with the installed
// extension's own scripts).
//   1 the form itself: what is written is read back number for number, in order, backwards, by jumps; added to;
//     written whole again when it has too many small items; a record of before read as it is and written short
//   2 a room left by the work of before (records of numbers): the list of a game of this work writes them short,
//     the settings' first line gets its 20th field; coming in, the blocks are there; what the host and a guest put
//     is kept and read by one who comes after
//   3 what the WORK was saved with (lists baked into it) is not shown: the room's values are
//   4 the room lost and 코딩재미있어's game coming with copies made by the work of before (records of numbers):
//     the servers go back into the room written short
//   node test/recshort35.mjs  (the harness is netmob.mjs's)
import { createSim } from '../sim.mjs';
const LAT = 0.08;
const WALL0 = Date.UTC(2026, 10, 9, 3, 0, 0);
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const PA = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz+/';
// a record's cells, whatever its form
const cellsIn = (l) => {
  const out = [];
  if (!l || !l.length) return out;
  if (String(l[0]) !== 'R2') { for (let i = 0; i + 4 < l.length; i += 5) out.push([+l[i], +l[i + 1], +l[i + 2], +l[i + 3], +l[i + 4]]); return out; }
  for (const it of l.slice(1)) { const s = String(it); for (let j = 0; j + 12 <= s.length; j += 12) { const v = (a, n) => { let r = 0; for (let q = 0; q < n; q++) r = r * 64 + PA.indexOf(s[j + a + q]); return r; }; const yd = v(8, 2); out.push([v(0, 4) - 8388608, yd % 256, v(4, 4) - 8388608, v(10, 2), Math.floor(yd / 256)]); } }
  return out;
};

// ---------------------------------------------------------------- 1. the form
{
  const s = createSim({ consts: { TESTRUN: 1, ANIMALS: 0 } });
  for (let i = 0; i < 20; i++) s.frame();
  const call = (f) => s.as('pen', () => f(s.fn));
  const setNEW = (cells) => { const N = s.peek('NEW'); N.length = 0; for (const c of cells) N.push(...c); };
  const cells = [];
  for (let j = 0; j < 1234; j++) cells.push([(j * 37) % 4001 - 2000, j % 256, (j * 91) % 3001 - 1500, 1 + (j % 1100), j % 3]);
  // the edges of what a cell holds
  cells.push([-8388608, 0, 8388607, 4095, 15], [8388607, 255, -8388608, 0, 0], [0, 0, 0, 0, 9], [-1, 255, -1, 1, 8]);
  setNEW(cells);
  call((fn) => fn.editsPut(1));
  const raw = s.peek('SY_e1');
  ok(String(raw[0]) === 'R2' && raw.length === 1 + Math.ceil(cells.length / 500) && raw.slice(1).every((x) => typeof x === 'string' && x.length % 12 === 0), `1. ${cells.length} cells written: 'R2' and ${raw.length - 1} items of ${raw.slice(1).map((x) => x.length / 12).join(', ')} cells (${JSON.stringify(raw).length} letters; as numbers ${JSON.stringify(cells.flat()).length})`);
  const n = call((fn) => fn.editLen(1));
  ok(n === cells.length * 5, `   editLen says ${n} numbers (${cells.length * 5})`);
  const flat = cells.flat();
  let bad = 0;
  for (let i = 1; i <= n; i++) if (+call((fn) => fn.editItem(1, i)) !== flat[i - 1]) bad++;
  ok(bad === 0, `   read in order: every number as written (${bad} other)`);
  bad = 0;
  for (let i = n; i >= 1; i -= 7) if (+call((fn) => fn.editItem(1, i)) !== flat[i - 1]) bad++;
  for (const i of [1, n, 2501, 5, 2500, 2505, 6170, 3, n - 4, 1]) if (+call((fn) => fn.editItem(1, i)) !== flat[i - 1]) bad++;
  ok(bad === 0, `   read backwards and by jumps: the same (${bad} other)`);
  ok(JSON.stringify(cellsIn(raw)) === JSON.stringify(cells), '   and a reader of its own (the test\'s) finds the same cells in the list');
  // a cell too far is not kept; the rest is
  setNEW([[5, 5, 5, 5, 0], [9000000, 5, 5, 5, 0], [6, 6, 6, 6, 0], [5, 300, 5, 5, 0], [7, 7, 7, 7, 0]]);
  call((fn) => fn.editsPut(2));
  ok(JSON.stringify(cellsIn(s.peek('SY_e2'))) === JSON.stringify([[5, 5, 5, 5, 0], [6, 6, 6, 6, 0], [7, 7, 7, 7, 0]]) && call((fn) => fn.editLen(2)) === 15, `   a cell farther than 8,388,608 (and one above the world) is left out, the others kept: ${JSON.stringify(cellsIn(s.peek('SY_e2')))}`);
  // added to: an item each time; written whole again past forty items too many
  setNEW(cells);
  call((fn) => fn.editsPut(1));
  const base = s.peek('SY_e1').length;
  const all = cells.slice();
  let maxRaw = 0, whole = 0;
  for (let t = 0; t < 100; t++) {
    const before = s.peek('NEW').length;
    const add = [[t, 70, t, 5, 0], [t, 71, t, 6, 0]].slice(0, 1 + (t % 2));
    for (const c of add) { s.peek('NEW').push(...c); all.push(c); }
    const r0 = s.peek('SY_e1').length;
    call((fn) => fn.editsAdd(1, before + 1));
    const r1 = s.peek('SY_e1').length;
    if (r1 < r0) whole++;
    maxRaw = Math.max(maxRaw, r1);
  }
  ok(JSON.stringify(cellsIn(s.peek('SY_e1'))) === JSON.stringify(all) && call((fn) => fn.editLen(1)) === all.length * 5, `   added to a hundred times: all ${all.length} cells in order (${s.peek('SY_e1').length} items now)`);
  ok(whole >= 1 && maxRaw <= base + 44, `   it was written whole again ${whole} times - never more than ${maxRaw} items (${base} when whole)`);
  // a record of the work of before: numbers
  const old = s.peek('SY_e3'); old.length = 0; old.push(...flat);
  ok(call((fn) => fn.recForm(3)) === 1 && call((fn) => fn.editLen(3)) === flat.length && +call((fn) => fn.editItem(3, 12)) === flat[11] && +call((fn) => fn.editItem(3, flat.length)) === flat[flat.length - 1], `   a record of numbers (${flat.length}) is read as it is`);
  const mine = s.peek('NEW').slice();
  call((fn) => fn.recShort(3));
  ok(call((fn) => fn.recForm(3)) === 2 && JSON.stringify(cellsIn(s.peek('SY_e3'))) === JSON.stringify(cells) && s.peek('SY_e3').length === 1 + Math.ceil(cells.length / 500), `   written short: ${flat.length} items -> ${s.peek('SY_e3').length}, the same cells`);
  ok(JSON.stringify(s.peek('NEW')) === JSON.stringify(mine), '   the record I hold as a host (NEW) is as it was');
  // numbers put on a short record by a game of the work of before hold nothing
  s.peek('SY_e3').push(1, 2, 3, 4, 0);
  ok(call((fn) => fn.editLen(3)) === cells.length * 5 && +call((fn) => fn.editItem(3, cells.length * 5)) === flat[flat.length - 1], '   five numbers put on it by a game of before: not read');
  // an empty record, and one emptied
  ok(call((fn) => fn.editLen(9)) === 0 && call((fn) => fn.recForm(9)) === 0, '   a place never used: nothing');
  setNEW([]);
  call((fn) => fn.editsPut(9));
  ok(JSON.stringify(s.peek('SY_e9')) === '["R2"]' && call((fn) => fn.editLen(9)) === 0, `   an empty record is one item (the room keeps no empty list): ${JSON.stringify(s.peek('SY_e9'))}`);
  // how long: a large record written and read whole
  const big = []; for (let j = 0; j < 8000; j++) big.push([(j * 37) % 4001 - 2000, j % 256, (j * 91) % 3001 - 1500, 1 + (j % 1100), 0]);
  setNEW(big);
  let t0 = Date.now(); call((fn) => fn.editsPut(4)); const tw = Date.now() - t0;
  t0 = Date.now(); call((fn) => { const m = fn.editLen(4); let q = 0; for (let i = 1; i <= m; i++) q += +fn.editItem(4, i); return q; }); const tr = Date.now() - t0;
  console.log(`     (8,000 cells: written in ${tw} ms, read number by number in ${tr} ms - the simulator's time)`);
}

// ---------------------------------------------------------------- the room (netmob.mjs's model)
class Server {
  constructor() { this.vars = {}; this.lists = {}; this.t = 0; this.q = []; this.k = 0; this.clients = []; this.msgs = 0; this.bytes = 0; }
  at(t, f) { this.q.push({ t, f, k: this.k++ }); }
  step(dt) { this.t += dt; this.q.sort((a, b) => a.t - b.t || a.k - b.k); while (this.q.length && this.q[0].t <= this.t) this.q.shift().f(); }
}
class Client {
  constructor(srv, nick, baked) {
    this.srv = srv; this.nick = nick; this.on = true; this.pend = new Map();
    this.sim = createSim({ consts: { TESTRUN: 1, ANIMALS: 0 } });
    this.sim.R.nick = nick;
    this.sim.R.syNet = this;
    this.sim.R.wallNow = () => WALL0 + srv.t * 1000;
    this.starting = true;
    // (what the work was saved with)
    if (baked) for (const [n, a] of Object.entries(baked)) { const L = this.sim.R.syLists[n]; if (L) L.splice(0, L.length, ...a); }
    srv.clients.push(this);
    srv.at(srv.t + 0.05, () => { this.sim.R.syLocal.SY_ = 1; });
    srv.at(srv.t + 0.5, () => {
      for (const [n, v] of Object.entries(srv.vars)) this.sim.R.syLocal[n] = v;
      for (const [n, a] of Object.entries(srv.lists)) this.applyList(n, a);
      this.starting = false;
    });
    srv.at(srv.t + 4, () => { this.starting = false; });
  }
  applyList(n, a) { const L = this.sim.R.syLists[n]; if (L) L.splice(0, L.length, ...a); }
  send(f, size) {
    if (this.starting || !this.on) return;
    const s = this.srv;
    this.up = Math.max(s.t + LAT, (this.up || 0) + 1e-6);
    s.at(this.up, () => { f(s); s.msgs++; s.bytes += size; });
  }
  relay(apply) { const s = this.srv; for (const c of s.clients) if (c !== this && c.on) { c.down = Math.max(s.t + LAT, (c.down || 0) + 1e-6); s.at(c.down, () => apply(c)); } }
  changed(n, a) { this.pend.set(n, a); }
  flush() { for (const [n, a] of this.pend) this.send((s) => { s.lists[n] = a; this.relay((c) => c.applyList(n, a)); }, JSON.stringify(a).length); this.pend.clear(); }
  varChanged(n, v) { this.send((s) => { s.vars[n] = v; this.relay((c) => { c.sim.R.syLocal[n] = v; }); }, String(v).length); }
  g(e) { return this.sim.peek(e); }
  call(f) { return this.sim.as('pen', () => f(this.sim.fn)); }
  frame() { try { this.sim.frame(); } catch (e) { console.log('ERR', this.nick, e.message, e.stack.split('\n').slice(1, 5).join(' | ')); process.exit(1); } this.flush(); }
}
const srv = new Server();
const cs = [];
const run = (secs, until) => { for (let f = 0; f < Math.round(secs * 60); f++) { for (const c of cs) if (c.on) c.frame(); srv.step(1 / 60); if (until && until()) return true; } return false; };
const close = (c) => { c.on = false; cs.splice(cs.indexOf(c), 1); srv.clients.splice(srv.clients.indexOf(c), 1); };
const open = (nick, baked) => { const c = new Client(srv, nick, baked); cs.push(c); run(1); c.call((fn) => { fn.netEnter(); fn.menuGo(4); }); run(6); return c; };
const find = (c, name) => { const n = c.g('NSRV'); for (let k = 1; k <= n; k++) if (c.call((fn) => fn.srvHas(k)) === 1 && String(c.g('shName')) === name) return k; return 0; };
const join = (c, name) => { const k = find(c, name); const e = c.call((fn) => fn.netJoinCheck(k)); if (String(e).length > 1) console.log('   join', c.nick, k, e); c.call((fn) => fn.serverJoin(k)); return run(60, () => c.g('gState') === 2) && run(2) !== null; };
const put = (c, x, y, z, b) => c.call((fn) => { c.sim.poke('netUserAct', 1); c.sim.poke('logOn', 1); fn.setBlock(x, y, z, b); c.sim.poke('logOn', 0); c.sim.poke('netUserAct', 0); });
const blockSeen = (c, x, y, z) => c.call((fn) => fn.blockAt(x, y, z));
const items = () => Object.values(srv.lists).reduce((a, l) => a + l.length, 0);

// ---------------------------------------------------------------- 2. a room left by the work of before
const DAY = (() => { const s = createSim({ consts: { TESTRUN: 1, ANIMALS: 0 } }); s.R.wallNow = () => WALL0; s.frame(); return s.as('pen', () => s.fn.dayNow()); })();
const was = {};
for (let k = 1; k <= 3; k++) {
  const c = []; for (let j = 0; j < 400 * k; j++) c.push([8 + (j % 16), 90 + (Math.floor(j / 16) % 60), 8 + Math.floor(j / 960), 1 + ((j + k) % 4), 0]);
  was[k] = c;
  srv.lists['SY_m' + k] = [`H^옛 ${k}^somebody^ ^${1000 + k}^1^1^${k === 2 ? 8 : 16}^0^${k}^-^${700000000000 + k}^${DAY}^1^1^1^123456s${k}^3^0`, 'P^환영^1^join^*^me^/title @s title {server}'];
  srv.lists['SY_e' + k] = c.flat();
}
srv.vars['SY_hb'] = 5;
const before = items();
const A = open('alice');
ok(find(A, '옛 1') === 1 && find(A, '옛 3') === 3, `2. alice's list shows the servers of before (${before} items in the room)`);
run(40);
{
  const forms = [1, 2, 3].map((k) => String((srv.lists['SY_e' + k] || [])[0]));
  ok(forms.every((f) => f === 'R2') && [1, 2, 3].every((k) => JSON.stringify(cellsIn(srv.lists['SY_e' + k])) === JSON.stringify(was[k])), `   forty seconds on the room holds them short: ${items()} items (${before}), the same cells`);
  const h = [1, 2, 3].map((k) => String(srv.lists['SY_m' + k][0]).split('^'));
  ok(h.every((f) => f.length === 20 && f[7] === '0') && h[0][19] === '16' && h[1][19] === '8', `   their first lines: the 8th field 0, the 20th how many may come in (${h.map((f) => f[19]).join(', ')})`);
  ok([1, 2, 3].every((k) => srv.lists['SY_m' + k].length === 2 && String(srv.lists['SY_m' + k][1]).startsWith('P^')), '   their other lines as they were');
}
ok(join(A, '옛 2'), '   alice is in 옛 2');
{
  const n = A.g('EDX').length;
  ok(n >= was[2].length, `   its ${was[2].length} changed blocks are in her log (${n})`);
  const c = was[2][37];
  run(4);
  const X = Math.floor(A.g('px')), Z = Math.floor(A.g('pz')), Y = Math.floor(A.g('py')) + 4;
  put(A, X, Y, Z, 1); run(2);
  const got = cellsIn(srv.lists['SY_e2']);
  ok(got.length === was[2].length + 1 && got[got.length - 1].join() === [X, Y, Z, 1, 0].join(), `   a block she puts goes on the record: ${got.length} cells, the last ${JSON.stringify(got[got.length - 1])} (${srv.lists['SY_e2'].length} items)`);
  const B = open('bob');
  ok(join(B, '옛 2'), '   bob is in too');
  run(3);
  ok(blockSeen(B, X, Y, Z) === 1 || B.g('EDX').length > was[2].length, `   and has her block (${blockSeen(B, X, Y, Z)})`);
  put(B, X + 1, Y, Z, 2); run(3);
  const got2 = cellsIn(srv.lists['SY_e2']);
  ok(got2.some((q) => q.join() === [X + 1, Y, Z, 2, 0].join()), `   what bob (a guest) puts is on the record too: ${got2.length} cells`);
  // sixty more, one at a time: the record stays short
  let mx = 0;
  for (let t = 0; t < 60; t++) { put(A, X + 2 + (t % 6), Y + 1 + Math.floor(t / 6), Z, 3); run(0.7); mx = Math.max(mx, srv.lists['SY_e2'].length); }
  run(2);
  const got3 = cellsIn(srv.lists['SY_e2']);
  ok(got3.length >= was[2].length + 62 && mx <= 1 + Math.ceil(got3.length / 500) + 44, `   sixty more blocks one by one: ${got3.length} cells in never more than ${mx} items (${srv.lists['SY_e2'].length} now)`);
  // a third comes after and has them
  const C = open('carol');
  ok(join(C, '옛 2'), '   carol comes in after');
  run(3);
  ok(C.g('EDX').length >= was[2].length + 62, `   and has all of it in her log (${C.g('EDX').length})`);
  close(C); close(B);
  A.call((fn) => fn.netLeave()); run(3);
}
// ---------------------------------------------------------------- 3. what the work was saved with
{
  // a work saved in the editor with servers in its lists that the room has not (deleted since): not shown
  const baked = { 'SY_m7': ['H^파일의 서버^somebody^ ^1^1^1^16^0^3^-^700000000099^' + DAY + '^1^1^1^1s1^3^0'], 'SY_e7': [1, 2, 3, 1, 0], 'SY_m1': ['H^파일의 옛 1^somebody^ ^1^1^1^16^0^1^-^700000000001^' + DAY + '^1^1^1^1s1^3^0'] };
  const D = open('dave', baked);
  ok(find(D, '파일의 서버') === 0 && find(D, '파일의 옛 1') === 0 && find(D, '옛 1') === 1 && find(D, '옛 3') === 3, `3. a game whose work was saved with other servers in its lists shows the room's: 옛 1 in ${find(D, '옛 1')}, 옛 3 in ${find(D, '옛 3')}, the file's own nowhere`);
  run(30);
  ok(!srv.lists['SY_m7'] && String(srv.lists['SY_m1'][0]).includes('옛 1'), '   and half a minute on nothing of the file went to the room');
  close(D);
}
close(A);
// ---------------------------------------------------------------- 4. the copies of before, put back
{
  for (const c of cs.slice()) close(c);
  for (const n of Object.keys(srv.lists)) delete srv.lists[n];
  for (const n of Object.keys(srv.vars)) delete srv.vars[n];
  const SUPER = '코딩재미있어';
  const copy = [], lines = {};
  for (let k = 1; k <= 3; k++) {
    const id = String(800000000000 + k), owner = k === 1 ? SUPER : 'somebody';
    lines[k] = [`H^사본 ${k}^${owner}^ ^${2000 + k}^1^1^16^0^${5 + k}^-^${id}^${DAY}^1^1^1^123456s${k}^3^0`, 'P^환영^1^join^*^me^/title @s title {server}', 'U^somebody^1^2^3'];
    const e = was[k].flat();
    copy.push('SB', id, `사본 ${k}`, owner, 5 + k, lines[k].length, ...lines[k], e.length, ...e);
  }
  const S = new Client(srv, SUPER); S.sim.poke('AT_확장프로그램', 1); S.sim.poke('AT_서버백업', copy); cs.push(S); run(1);
  S.call((fn) => { fn.netEnter(); fn.menuGo(4); });
  ok([1, 2, 3].every((k) => find(S, '사본 ' + k) === 0), `4. the room is empty and 코딩재미있어's game holds ${copy.length} items of copies made before (records of numbers): no server on the list yet`);
  run(50);
  const at = [1, 2, 3].map((k) => find(S, '사본 ' + k));
  ok(at.every((p) => p > 0), `   fifty seconds on they are back, in places ${at.join(', ')}: ${String(S.g('netMsg')).slice(0, 40)}`);
  ok(at.every((p, i) => p > 0 && String((srv.lists['SY_e' + p] || [])[0]) === 'R2' && JSON.stringify(cellsIn(srv.lists['SY_e' + p])) === JSON.stringify(was[i + 1])), `   their records went into the room short, the same cells: ${items()} items in the room (${copy.length} in the copies)`);
  ok(at.every((p, i) => p > 0 && srv.lists['SY_m' + p].length === 3 && srv.lists['SY_m' + p][2] === 'U^somebody^1^2^3' && String(srv.lists['SY_m' + p][0]).split('^').length === 20 && String(srv.lists['SY_m' + p][0]).split('^')[1] === '사본 ' + (i + 1)), '   their settings as the copies had them, the first line with its 20th field');
  const sc = S.g('AT_서버백업');
  ok(sc.length < 200 && sc.filter((x) => x === 'R2').length === 3, `   and the copies follow: ${sc.length} items now, the records short`);
  close(S);
}
console.log(fails ? fails + ' FAILED' : 'all ok');
process.exit(fails ? 1 : 0);
