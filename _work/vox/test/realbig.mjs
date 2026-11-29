// (v3.5, 11-29) A room as LARGE as the work's own had become, the installed Entry Sync as it is, the real room server,
// and a reload that takes as long as a real one (the page away from the room for half a minute).
// The user, after the room was kept awake (test/realext.mjs): "아직 서버 삭제가 새로고침하면 반영이 안됨".
// Measured on the real room server (rooms of their own, made-up letters): a room whose lists hold more than about
// 120,000 ITEMS in all is given back EMPTY once everybody has been out of it for half a minute - 116,000 numbers are
// kept, 120,000 are not, 140,000 short strings are not, while 600 strings of 5,000 letters (3 M letters) are. The
// servers' records were five numbers a changed block: the work's room held about 150,000 of them. Coming back, the
// page found the room empty and showed what the WORK was saved with - the servers as they were days before.
// Here: the room is filled as the work of before left it (NS servers, their records as numbers - more than 120,000)
// by a socket that stays and writes a line every 3 s (the others in the room - while somebody is there the room
// server holds it all), the work's own lists hold the same (a work saved in the editor with the room's servers in
// them); then a player's own server is deleted and another made in its place, everybody leaves, AWAY s, the page
// comes back. The work of before: the room is empty then and the page shows the work's own lists - the OLD server.
//   node ../tessvm/tsrv.mjs &   node test/realbig.mjs      NS=30 CELLS=900 AWAY=35   EXT=<the extension's folder>
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { buildProject } from '../build.mjs';
const require = createRequire(new URL('../../../entry-vibe-coding/package.json', import.meta.url));
const { chromium } = require('@playwright/test');
const HERE = path.dirname(url.fileURLToPath(import.meta.url));
let EXT = process.env.EXT;
if (!EXT) {
  const base = path.join(process.env.LOCALAPPDATA || '', 'Google/Chrome/User Data/Default/Extensions/ppkhmgmenfkjiajhfjpoepaldalhicll');
  if (fs.existsSync(base)) { const v = fs.readdirSync(base).sort().pop(); if (v) EXT = path.join(base, v); }
}
if (!EXT || !fs.existsSync(path.join(EXT, 'content.js'))) { console.log('Entry Sync is not installed here (EXT=<its folder>): left out'); process.exit(0); }
const contentJs = fs.readFileSync(path.join(EXT, 'content.js'), 'utf8'), injectJs = fs.readFileSync(path.join(EXT, 'inject.js'), 'utf8');
console.log('Entry Sync', JSON.parse(fs.readFileSync(path.join(EXT, 'manifest.json'), 'utf8')).version);
const file = path.join(HERE, 'realsync.ent');
buildProject(file, { name: 'realsync', more: { TESTRUN: 1 } });
const room = [...Array(24)].map(() => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');
const WSURL = 'wss://entry-sync.entry-sync.workers.dev/ws';
const NS = +(process.env.NS || 30), CELLS = +(process.env.CELLS || 900), AWAY = +(process.env.AWAY || 35);
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PORT = 3100;
await fetch(`http://localhost:${PORT}/load?file=${encodeURIComponent(file)}`).then((r) => r.text()).then((t) => { if (t !== 'ok') throw new Error(t); });

// ---- the room as the work of before left it: NS servers of somebody's in places 2.., their records as numbers
const DAY = (() => { const now = new Date(); let y = now.getFullYear(), m = now.getMonth() + 1; const d = now.getDate(); let mm = m - 3; if (m <= 2) { y -= 1; mm = m + 9; } return 365 * y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) + Math.floor((153 * mm + 2) / 5) + d - 738000; })();
const filled = {};
const cellsOf = (k) => { const c = []; for (let j = 0; j < CELLS; j++) c.push([200 + (j % 40), 70 + (Math.floor(j / 40) % 60), 300 + k * 3 + Math.floor(j / 2400), 1 + ((j + k) % 5), 0]); return c; };
for (let k = 2; k <= NS + 1; k++) {
  filled['?!m' + k] = [`H^채움 ${k}^somebody^ ^${1000 + k}^1^1^16^0^${k}^-^${700000000000 + k}^${DAY}^1^1^1^123456s${k}^3^0`, 'P^환영^1^join^*^me^/title @s title {server}'];
  filled['?!e' + k] = cellsOf(k).flat();
}
const itemsOf = (l) => Object.values(l).reduce((a, x) => a + (Array.isArray(x) ? x.length : 0), 0);
let tabN = 0;
const plain = async () => {
  const ws = new WebSocket(`${WSURL}?room=${room}&tab=t${++tabN}_${Date.now()}`);
  const st = { ws, init: null, heard: new Set() };
  ws.onmessage = (ev) => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } if (m.type === 'INIT_ROOM_STATUS' && !st.init) st.init = m.data || {}; if (m.type === 'LIST_UPDATE') st.heard.add(m.name); };
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('socket error')); });
  for (let i = 0; i < 400 && !st.init; i++) await sleep(50);
  return st;
};
// what the room gives a newcomer: its lists
const given = async () => { const s = await plain(); const l = ((s.init || {}).syncData || {}).lists || {}; s.ws.close(); await sleep(200); return l; };
let others = null, othersT = null;
{
  const A = await plain(), L = await plain();
  others = A;
  A.ws.send(JSON.stringify({ type: 'VAR_CHANGE', name: '?!zz', value: 1 }));
  await sleep(400);
  let slow = 0;
  for (const n of Object.keys(filled)) { A.ws.send(JSON.stringify({ type: 'LIST_CHANGE', name: n, array: filled[n] })); let i = 0; for (; i < 400 && !L.heard.has(n); i++) await sleep(50); if (!L.heard.has(n)) slow++; }
  await sleep(1500);
  L.ws.close();
  let zz = 1; othersT = setInterval(() => { try { A.ws.send(JSON.stringify({ type: 'VAR_CHANGE', name: '?!zz', value: ++zz })); } catch (e) { /* closed */ } }, 3000);
  console.log(`room ${room}: filled with ${NS} servers, ${itemsOf(filled)} items (${(JSON.stringify(filled).length / 1e6).toFixed(2)} M letters)${slow ? ', ' + slow + ' lists not heard' : ''}`);
}
// the record of a server as cells, whatever its form (five numbers a cell; or 'R2', then strings of twelve letters a cell)
const PA = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz+/';
const cellsIn = (l) => {
  const out = [];
  if (!l || !l.length) return out;
  if (String(l[0]) !== 'R2') { for (let i = 0; i + 4 < l.length; i += 5) out.push([+l[i], +l[i + 1], +l[i + 2], +l[i + 3], +l[i + 4]]); return out; }
  for (const it of l.slice(1)) {
    const s = String(it);
    for (let j = 0; j + 12 <= s.length; j += 12) { const v = (a, n) => { let r = 0; for (let q = 0; q < n; q++) r = r * 64 + PA.indexOf(s[j + a + q]); return r; }; const yd = v(8, 2); out.push([v(0, 4) - 8388608, yd % 256, v(4, 4) - 8388608, v(10, 2), Math.floor(yd / 256)]); }
  }
  return out;
};

const browser = await chromium.launch({ args: ['--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errors = [];
let baked = { ...filled };
const stores = {};
const STUB = () => {
  window.__sock = { opened: 0, closed: 0 };
  const WS = window.WebSocket;
  window.WebSocket = function (u) {
    const w = new WS(u); window.__sock.opened++; window.__ws = w;
    w.addEventListener('close', () => { window.__sock.closed++; });
    w.addEventListener('message', (ev) => { try { const m = JSON.parse(ev.data); if (m.type === 'INIT_ROOM_STATUS') { const d = m.data || {}; const l = (d.syncData || {}).lists || {}; window.__sock.init = { n: Object.keys(l).length, items: Object.values(l).reduce((a, x) => a + (Array.isArray(x) ? x.length : 0), 0), bytes: String(ev.data).length }; } } catch (e) {} });
    return w;
  };
  window.WebSocket.OPEN = WS.OPEN; window.WebSocket.CONNECTING = WS.CONNECTING; window.WebSocket.CLOSED = WS.CLOSED; window.WebSocket.CLOSING = WS.CLOSING;
  window.chrome = {
    storage: { local: { get: (k, cb) => setTimeout(() => cb({}), 0), set: () => {} }, onChanged: { addListener: () => {} } },
    runtime: { getURL: (f) => '/__ext/' + f, sendMessage: () => Promise.resolve(), onMessage: { addListener: () => {} } },
  };
};
const URL0 = (nick) => `http://localhost:${PORT}/harness/index.html?nick=${nick}&project=${room}`;
async function setup(p) {
  const page = p.page;
  await page.waitForFunction(() => window.__ready, null, { timeout: 120000 });
  await page.evaluate(async () => {
    const vm = window.__vm;
    vm.save.host = { read: () => window.__storeRead(), write: (v) => window.__storeWrite(JSON.parse(JSON.stringify(v))) };
    await vm.save.load();
  });
  await page.addScriptTag({ content: contentJs });
  await page.waitForTimeout(700);
  await page.evaluate(() => window.__handle.start());
}
async function player(nick) {
  const p = { nick, page: null };
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  p.page = page;
  page.on('pageerror', (e) => errors.push(nick + ': ' + e.message));
  await page.addInitScript(STUB);
  await page.route('**/__ext/inject.js', (r) => r.fulfill({ contentType: 'text/javascript', body: injectJs }));
  await page.route(/playentry\.org/, (r) => r.abort());
  stores[nick] = stores[nick] || {};
  await page.exposeFunction('__storeRead', () => stores[nick]);
  await page.exposeFunction('__storeWrite', (v) => { stores[nick] = v; });
  await page.route('**/ent/temp/project.json', async (route) => {
    const res = await route.fetch(); const work = await res.json();
    for (const v of work.variables) if (v.variableType === 'list' && baked[v.name]) v.array = baked[v.name].map((data) => ({ data }));
    await route.fulfill({ response: res, json: work });
  });
  await page.goto(URL0(nick));
  await setup(p);
  return p;
}
// the page leaves the room (as a reload of a 16 MB work does, for longer than the room server waits) and comes back
const away = async (p, secs) => { await p.page.goto('about:blank'); await sleep(secs * 1000); await p.page.goto(URL0(p.nick)); await setup(p); };
const V = (p, n) => p.page.evaluate((n) => { const v = window.__vm.variables.find((v) => v.name === n && !v.isList); return v && v.value; }, n);
const Lst = (p, n) => p.page.evaluate((n) => { const l = window.__vm.variables.find((v) => v.name === n && v.isList); return l ? l.array.map((x) => x.data) : null; }, n);
const set = (p, n, x) => p.page.evaluate(([n, x]) => window.__vm.variables.find((v) => v.name === n && !v.isList).setValue(x), [n, x]);
const cmd = async (p, c, t) => { await set(p, 'tCmd', t); await set(p, 'testCmd', c); await sleep(200); };
const until = async (f, ms = 30000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await f()) return true; await sleep(250); } return false; };
const NP = NS + 4;
const names = async (p) => { const r = []; for (let k = 1; k <= NP; k++) { const l = await Lst(p, '?!m' + k); if (l && l.length && String(l[0]).startsWith('H^')) r.push(k + ':' + String(l[0]).split('^')[1]); } return r; };
const placeOf = async (p, name) => { for (let k = 1; k <= NP; k++) { const l = await Lst(p, '?!m' + k); if (l && l.length && String(l[0]).split('^')[1] === name) return k; } return 0; };
const up = async (p, why) => { const good = await until(async () => +(await V(p, '?!')) === 1, 30000); const s = await p.page.evaluate(() => window.__sock); ok(good, `${why}: the line is up (the room gave ${s.init ? s.init.n + ' lists, ' + s.init.items + ' items, ' + (s.init.bytes / 1e6).toFixed(2) + ' M letters' : 'nothing yet'})`); await sleep(1500); };
const inGame = (p) => until(async () => +(await V(p, 'gState')) === 2 && +(await V(p, 'netSt')) === 2, 90000);
const listScreen = async (p) => { await cmd(p, 12, '없는 서버'); await sleep(1500); };
const short = (a) => (a.length > 6 ? a.slice(0, 3).concat(['…' + (a.length - 5) + ' more…'], a.slice(-2)) : a);

let A = await player('alice');
await up(A, 'alice');
ok((await names(A)).length === NS, `the list shows the ${NS} servers of the room: ${JSON.stringify(short(await names(A)))}`);
// ---- 1. a server of her own, a block on it, left by the menu
await cmd(A, 11, '옛 서버');
ok(await inGame(A), 'alice made 옛 서버 and is in');
await sleep(1500);
const X = Math.floor(+(await V(A, 'px'))), Y = Math.floor(+(await V(A, 'py'))) + 3, Z = Math.floor(+(await V(A, 'pz')));
await cmd(A, 8, `/setblock ${X} ${Y} ${Z} gold_block`);
await sleep(1500);
await cmd(A, 15, ''); await sleep(1500);
const k0 = await placeOf(A, '옛 서버');
ok(k0 > 0, `1. 옛 서버 is in place ${k0}`);
// (the work as it would be saved in the editor now: this server in its lists too)
for (const n of ['?!m' + k0, '?!e' + k0]) baked[n] = await Lst(A, n);
// ---- 2. the servers of before are written short: wait for it (the work of before never does - then go on after a while)
await listScreen(A);
const packedAll = await until(async () => { const l = await given(); return itemsOf(l) < 20000; }, +(process.env.PACKWAIT || 150) * 1000);
{ const l = await given(); ok(packedAll, `2. the room's lists hold few items now: ${itemsOf(l)} items in ${Object.keys(l).length} lists (it was filled with ${itemsOf(filled)})`); }
// ---- 3. what the user did: the server deleted, another made in its place; the page away for AWAY s; back
await cmd(A, 23, '옛 서버'); await sleep(600);
ok((await placeOf(A, '옛 서버')) === 0, `3. 옛 서버 deleted: ${JSON.stringify(short(await names(A)))}`);
await A.page.evaluate(([n]) => { const v = window.__vm.variables; const f = (x) => v.find((y) => y.name === x && !y.isList); f('tCmd').setValue(n); f('testCmd').setValue(31); }, ['새 서버']);
await sleep(600);
ok((await placeOf(A, '새 서버')) === k0, `   새 서버 made in its place (${await placeOf(A, '새 서버')}, was ${k0})`);
await sleep(3000);
// (the others leave too: nobody is in the room while the page is away)
clearInterval(othersT); others.ws.close();
await away(A, AWAY);
await up(A, `   the page was away ${AWAY} s and is back`);
{
  const nm = await names(A);
  ok((await placeOf(A, '새 서버')) === k0 && (await placeOf(A, '옛 서버')) === 0, `   the NEW server is there and the old one is not: ${JSON.stringify(short(nm))}`);
  ok(nm.length === NS + 1, `   all ${NS + 1} servers are on the list (${nm.length})`);
  // the records of the room's servers are what they were, cell for cell
  let bad = 0, cells = 0;
  for (let k = 2; k <= NS + 1; k++) { const got = cellsIn(await Lst(A, '?!e' + k)), want = cellsOf(k); cells += got.length; if (got.length !== want.length || got.some((c, i) => c.join() !== want[i].join())) bad++; }
  ok(bad === 0, `   the ${NS} servers' records hold the same cells as before (${cells} cells; ${bad} servers differ)`);
}
await sleep(26000);
ok((await placeOf(A, '새 서버')) === k0 && (await placeOf(A, '옛 서버')) === 0, `   half a minute on (the copies checked) still: ${JSON.stringify(short(await names(A)))} ${String(await V(A, 'netMsg') || '').slice(0, 60)}`);
// ---- 4. one of the room's servers entered: its blocks are there
{
  await cmd(A, 12, '채움 2');
  const inn = await inGame(A);
  ok(inn, '4. alice is in 채움 2');
  if (inn) {
    await sleep(2500);
    const c = cellsOf(2)[5];
    // (asked of the game: the block of that cell once its chunk is made - /testblock says it in the chat; here the log of changes is looked at)
    const n = await A.page.evaluate(() => { const l = window.__vm.variables.find((v) => v.name === 'EDX' && v.isList); return l ? l.array.length : -1; });
    ok(n >= CELLS, `   its ${CELLS} changed blocks are in the game's log (${n}; the first ${JSON.stringify(c)})`);
    await cmd(A, 15, ''); await sleep(1500);
  }
}
{ const er = await A.page.evaluate(() => (window.__vm.errors || []).map((e) => String(e && e.message ? e.message : e))); ok(er.length === 0, 'no script stopped on an error ' + er.slice(0, 3).join(' | ')); }
ok(errors.length === 0, 'page errors: ' + (errors.length ? errors.slice(0, 3).join(' | ') : 'none'));
await browser.close();
// (the room emptied)
try { const s = await plain(); const l = ((s.init || {}).syncData || {}).lists || {}; const empty = {}; for (const n of Object.keys(l)) empty[n] = []; s.ws.send(JSON.stringify({ type: 'SAVE_DATA_ONLY', userId: null, isWorkspacePage: false, roomId: room, payload: null, syncData: { variables: {}, lists: empty } })); await sleep(1500); s.ws.close(); } catch (e) { /* left */ }
console.log(fails ? fails + ' FAILED' : 'all ok');
process.exit(fails ? 1 : 0);
