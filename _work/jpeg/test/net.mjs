// Sending and receiving through the real-time list: the whole work in several runtimes (Node),
// all joined to a stand-in for Entry's real-time server (the accelerator's test/cvserver.mjs).
//   node test/net.mjs [--mode entry|js]
import fs from 'node:fs';
import path from 'node:path';
import { HERE, DATA } from './lib.mjs';
import { buildWork } from '../build.mjs';
import { Vm } from '../../accel/src/runtime.js';
import { CloudLink } from '../../accel/src/cloud.js';
import { CvServer, Net } from '../../accel/test/cvserver.mjs';

const args = process.argv.slice(2);
const mode = args.includes('--mode') ? args[args.indexOf('--mode') + 1] : 'entry';
let bad = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) bad++; };

// (without the sample: the runtimes start at once)
const { project } = buildWork(path.join(HERE, '..', '.bench.ent'), { sample: false });
// the runner's own variable, which nothing sets in Node
project.variables.find((v) => v.name === '$ACCEL').value = 1;
const live = project.variables.filter((v) => v.isRealTime);
const liveLists = live.filter((v) => v.variableType === 'list'), liveVars = live.filter((v) => v.variableType !== 'list');
check(liveLists.length === 1 && liveLists[0].name === 'NET' && liveVars.map((v) => v.name).sort().join() === 'LV1,LV2,LV3,LV4,LV5,LV6,LVWHO',
    'the work has one real-time list (files) and seven real-time variables (live pictures)');
const server = new CvServer(live.map((v) => (v.variableType === 'list' ? { id: v.id, variableType: 'list', array: [] } : { id: v.id, variableType: v.variableType, value: v.value })));
const net = new Net(server);
const players = [];
function join(nickname) {
    const link = new CloudLink({ WebSocket: net.WebSocket, setTimeout: net.clock.setTimeout, clearTimeout: net.clock.clearTimeout, random: () => 0.5 });
    const vm = new Vm(JSON.parse(JSON.stringify(project)), { mode, clock: 'frame', tessvm: false, spinLimit: 0, host: { nickname: () => nickname } });
    vm.cloud.attach(link);
    link.connect({ url: 'https://cv.test', query: 'token' });
    const gi = (name) => { const i = vm.model.globals.findIndex((v) => v.name === name); if (i < 0) throw new Error('no variable ' + name); return i; };
    const p = {
        vm, link, nickname,
        get: (name) => vm.globalGet[gi(name)](),
        set: (name, v) => vm.globalSet[gi(name)](v),
        list: (name) => vm.lists[vm.model.lists.findIndex((v) => v.name === name)],
        open(file) {
            const L = p.list('$FILE');
            L.length = 0;
            for (const byte of fs.readFileSync(file)) L.push(byte);
            p.set('$FILE_NAME', path.basename(file));
            p.set('$FILE_N', Number(p.get('$FILE_N')) + 1);
        },
        press: (code) => p.set('p' + code, 1),
    };
    vm.start();
    players.push(p);
    return p;
}
let frames = 0;
function run(until, limit = 4000) {
    for (let i = 0; i < limit; i++) {
        if (until()) return true;
        for (const p of players) p.vm.tick();
        net.run();
        net.clock.advance(16);
        frames++;
        for (const p of players) if (p.vm.errors.length) throw new Error(`${p.nickname}: ${p.vm.errors[0].message}`);
    }
    return false;
}
const same = (p, file) => { const a = fs.readFileSync(file), D = p.list('D'); if (D.length !== a.length) return false; for (let i = 0; i < a.length; i++) if (D[i] !== a[i]) return false; return true; };
const serverItems = () => [...server.lists.values()][0].array.length;

const A = join('코딩재미있어');
const B = join('viewer');
run(() => A.link.state === 'online' && B.link.state === 'online' && A.get('uPhase') === 1, 200);
check(A.link.state === 'online' && B.link.state === 'online', 'two viewers are joined to the server');

// ---- the sender sends a photograph
const f1 = path.join(DATA, 'c_odd.jpg');
A.open(f1);
run(() => A.get('uName') === 'c_odd.jpg' && A.get('uPhase') === 1 && A.get('uIdx') > 0, 100);
A.press(83);
let t = frames;
let got = run(() => A.get('nTx') === 0 && B.get('uName') === 'c_odd.jpg' && B.get('uPhase') === 1 && B.get('uIdx') > 0);
check(got && same(B, f1) && B.get('uW0') === 1001 && B.get('uH0') === 563 && B.get('uErr') === 0 && B.get('uWarn') === 0,
    `the sender's photograph reaches the other viewer whole: ${fs.statSync(f1).size} bytes, ${serverItems()} items, ${frames - t} frames (${A.get('nNote')} / ${B.get('nNote')})`);

// ---- a viewer who is not the sender does not send
const before = server.log.length;
B.open(path.join(DATA, 'g_gray.jpg'));
run(() => B.get('uName') === 'g_gray.jpg' && B.get('uIdx') > 0, 100);
B.press(83);
run(() => false, 30);
check(server.log.length === before && B.get('nTx') === 0 && String(B.get('nNote')).includes('코딩재미있어'), `somebody else's S key sends nothing: "${B.get('nNote')}"`);
// G: back to what was received
B.press(71);
got = run(() => B.get('uName') === 'c_odd.jpg' && B.get('uPhase') === 1 && B.get('uIdx') > 0, 200);
check(got && same(B, f1), 'G shows what was received again');

// ---- a viewer who comes later gets it from the server
const C = join('late');
got = run(() => C.get('uName') === 'c_odd.jpg' && C.get('uPhase') === 1 && C.get('uIdx') > 0, 300);
check(got && same(C, f1), 'a viewer who joins later receives it too');

// ---- a second transmission replaces the first (a film: several pictures)
const f2 = path.join(HERE, '..', '.film.tmp');
fs.writeFileSync(f2, Buffer.concat(['c_odd.jpg', 'c_odd.jpg', 'c_odd.jpg'].map((f) => fs.readFileSync(path.join(DATA, f)))));
A.open(f2);
run(() => A.get('uName') === '.film.tmp' && A.get('uIdx') > 0, 100);
A.press(83);
t = frames;
got = run(() => A.get('nTx') === 0 && [B, C].every((p) => p.get('uName') === '.film.tmp' && p.get('uPhase') === 1 && p.get('uCount') === 3));
const full = serverItems();
run(() => A.get('nTx') === 0, 500);
check(got && same(B, f2) && same(C, f2) && serverItems() === 16 && A.get('nTx') === 0, `a film replaces it for everybody: ${fs.statSync(f2).size} bytes, ${frames - t} frames; the list had ${full} items, ${serverItems()} when the old ones were taken away`);
run(() => false, 30);
check(B.get('uName') === '.film.tmp' && B.get('uPhase') === 1 && B.get('nRxReady') === 0, 'taking the old items away does not start the film again');

// ---- another sender: only those who follow that name take it
const f3 = path.join(DATA, 'g_gray.jpg');
for (const p of [B, C]) { p.set('SENDER', 'viewer'); p.set('nScan', 0); p.set('nRxId', 0); }
B.open(f3);
run(() => B.get('uName') === 'g_gray.jpg' && B.get('uIdx') > 0, 100);
B.press(83);
got = run(() => B.get('nTx') === 0 && C.get('uName') === 'g_gray.jpg' && C.get('uPhase') === 1 && C.get('uIdx') > 0);
run(() => false, 60);
check(got && same(C, f3) && A.get('uName') === '.film.tmp', `with another name as the sender: its followers receive, the others do not (${A.get('uName')})`);

// ---- the sender opens another file while sending: the transmission stops, nothing half is shown
A.open(f2);
run(() => A.get('uName') === '.film.tmp' && A.get('uIdx') > 0, 100);
for (const p of [B, C]) { p.set('SENDER', '코딩재미있어'); p.set('nScan', 0); p.set('nRxId', 0); p.set('nRxDone', 0); }
A.press(83);
run(() => A.get('nTx') === 3 && A.get('nTxSent') > 2, 500);
A.open(f1);
run(() => false, 300);
check(A.get('nTx') === 0 && A.get('uName') === 'c_odd.jpg' && C.get('uName') === 'g_gray.jpg', `opening another file stops the sending (${A.get('nNote')})`);
fs.rmSync(f2);
console.log(bad ? `${bad} failed` : `all passed [${mode}]`);
process.exit(bad ? 1 : 0);
