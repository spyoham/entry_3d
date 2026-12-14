// Real-time variables and lists against a stand-in for Entry's server (test/cvserver.mjs), all in
// this process: the bytes are carried by hand, so every case decides what arrives when.
//   node test/cloud.mjs [--fuzz <rounds>] [--seed <n>]
import * as b from './real/build.mjs';
import { makeVm, seeded } from './harness.mjs';
import { CloudLink } from '../src/cloud.js';
import { CvServer, Net } from './cvserver.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? Number(args[i + 1]) : fallback; };

let failed = 0;
let checks = 0;
function eq(name, got, want) {
    checks++;
    const g = JSON.stringify(got);
    const w = JSON.stringify(want);
    if (g !== w) { failed++; console.log(`FAIL ${name}\n   got  ${g}\n   want ${w}`); }
}

/** A work, a server that holds its real-time variables, and players that join. */
function world(build, serverOpts = {}) {
    const p = new b.Project('cloud');
    const tick = p.variable('tick');
    p.object('clock', [b.onStart(b.forever([b.chgv(tick, 1)]))]);
    const stacks = [];
    const rt = (id) => { p.variables.find((v) => v.id === id).isRealTime = true; return id; };
    const ids = build({ p, tick, rt, script: (...body) => stacks.push(b.onStart(...body)), stack: (s) => stacks.push(s) }) ?? {};
    p.object('main', stacks);
    const project = p.json();
    const live = project.variables.filter((v) => v.isRealTime);
    const server = new CvServer(live.map((v) => ({ id: v.id, variableType: v.variableType, value: v.value, array: (v.array ?? []).map((x) => x.data) })), serverOpts);
    const net = new Net(server);
    const join = (vmOpts = {}, { connect = true } = {}) => {
        const link = new CloudLink({ WebSocket: net.WebSocket, setTimeout: net.clock.setTimeout, clearTimeout: net.clock.clearTimeout, random: () => 0.5 });
        const vm = makeVm(JSON.parse(JSON.stringify(project)), vmOpts);
        vm.cloud.attach(link);
        const states = [];
        link.onState = (s) => states.push(s);
        if (connect) link.connect({ url: 'https://cv.test', query: 'token' });
        const get = (name) => vm.globalGet[vm.model.globals.findIndex((v) => v.name === name)]();
        const list = (name) => vm.lists[vm.model.lists.findIndex((v) => v.name === name)].slice();
        const ticks = (n = 1) => { for (let i = 0; i < n; i++) vm.tick(); };
        return { vm, link, states, get, list, ticks, project };
    };
    return { project, server, net, join, ids };
}
const ops = (w) => w.server.log.map((x) => x.op);
const keyOf = (w, id, i) => w.server.lists.get(id).array[i].key;

/* ------------------------------------------------------------------ the welcome --- */
{
    const w = world(({ p, rt }) => ({ x: rt(p.variable('x', 0)), L: rt(p.list('L', ['a'])), plain: p.variable('plain', 3) }));
    w.server.vars.get(w.ids.x).value = '5';
    w.server.lists.get(w.ids.L).array.push({ key: 'kb', data: 'b' }, { key: 'kc', data: 12 });
    const c = w.join();
    eq('welcome: before', [c.get('x'), c.list('L'), c.link.state], [0, ['a'], 'connecting']);
    w.net.run();
    eq('welcome: after', [c.get('x'), c.list('L'), c.link.state, c.get('plain')], [5, ['a', 'b', 12], 'online', 3]);
    eq('welcome: address', w.net.sockets[0].url, 'wss://cv.test/cv/?type=undefined&q=token&stream=1&EIO=3&transport=websocket');
    // the values stay when the work is stopped and started again
    c.vm.start();
    c.ticks(2);
    c.vm.stop();
    c.vm.start();
    eq('welcome: kept over a stop', [c.get('x'), c.list('L')], [5, ['a', 'b', 12]]);
    // "are you there"
    w.server.check('probe-1');
    w.net.run();
    eq('check is answered', w.server.alive, [{ from: 'client1', id: 'probe-1' }]);
}

/* ------------------------------------------- a write waits for the answer (Entry) --- */
{
    const w = world(({ p, rt, script, tick }) => {
        const x = rt(p.variable('x', 1));
        const log = p.list('log');
        script(b.setv(x, 7), b.push(log, b.getv(x)), b.push(log, b.getv(tick)), b.chgv(x, 2), b.push(log, b.getv(x)), b.setv(x, b.join('a', 'b')), b.push(log, b.getv(x)));
        return { x };
    });
    const c = w.join();
    w.net.run();
    c.vm.start();
    c.ticks();
    eq('write: not there before the answer', [c.get('x'), c.list('log')], [1, []]);
    c.ticks(2);
    eq('write: the thread waits', [c.get('x'), c.list('log'), c.get('tick')], [1, [], 3]);
    w.net.run();
    eq('write: there with the answer', [c.get('x'), c.list('log')], [7, []]);
    c.ticks();
    eq('write: the thread goes on in the next frame', c.list('log'), [7, 4]);
    w.net.run();
    c.ticks();
    w.net.run();
    c.ticks();
    eq('write: all', [c.get('x'), c.list('log')], ['ab', [7, 4, 9, 'ab']]);
    const id = w.ids.x;
    eq('write: what was sent', ops(w), [
        `{"_id":"db-${id}","id":"${id}","variableType":"variable","type":"set","value":7}`,
        `{"_id":"db-${id}","id":"${id}","variableType":"variable","type":"set","value":9}`,
        `{"_id":"db-${id}","id":"${id}","variableType":"variable","type":"set","value":"ab"}`,
    ]);
    eq('write: the server has it', w.server.values().vars[id], 'ab');
}

/* -------------------------------------------------------------------------- lists --- */
{
    const w = world(({ p, rt, script }) => {
        const L = rt(p.list('L', ['a', 'b', 'c']));
        const log = p.list('log');
        script(b.push(L, 'd'), b.push(log, b.len(L)), b.remove(L, 1), b.push(log, b.len(L)), b.insert(L, 2, 'x'), b.push(log, b.item(L, 2)),
            b.put(L, 1, 'y'), b.push(log, b.item(L, 1)), b.insert(L, b.add(b.len(L), 1), 'end'), b.push(log, b.len(L)));
        return { L };
    });
    const c = w.join();
    const other = w.join();
    w.net.run();
    const L = w.ids.L;
    const [ka, kb, kc] = [0, 1, 2].map((i) => keyOf(w, L, i));
    c.vm.start();
    for (let i = 0; i < 8; i++) { c.ticks(); w.net.run(); }
    eq('lists: the thread saw', c.list('log'), [3, 3, 'x', 'y', 5]);
    eq('lists: the writer has', c.list('L'), ['y', 'x', 'c', 'd', 'end']);
    eq('lists: another player has', other.list('L'), ['y', 'x', 'c', 'd', 'end']);
    eq('lists: the server has', w.server.values().lists[L], ['y', 'x', 'c', 'd', 'end']);
    const head = `{"_id":"db-${L}","id":"${L}","variableType":"list"`;
    eq('lists: what was sent', ops(w), [
        `${head},"type":"append","data":"d"}`,
        `${head},"key":"${ka}","type":"delete","index":0}`,
        `${head},"type":"insert","index":1,"data":"x","beforeKey":"${kc}"}`,
        `${head},"key":"${kb}","type":"replace","data":"y"}`,
        `${head},"type":"insert","index":4,"data":"end"}`,
    ]);
}

/* ------------------------------------------------- inside a function (after the frame) --- */
{
    const w = world(({ p, rt, script, tick }) => {
        const x = rt(p.variable('x', 0));
        const log = p.list('log');
        const f = p.func('f', [], [], () => ({ body: [b.setv(x, 1), b.push(log, b.getv(tick)), b.push(log, b.getv(x))] }));
        script(f(), b.push(log, b.getv(tick)));
        return { x };
    });
    const c = w.join();
    w.net.run();
    c.vm.start();
    c.ticks(3);
    eq('function: waits', c.list('log'), []);
    w.net.run();
    eq('function: the answer alone runs nothing', c.list('log'), []);
    c.ticks();
    eq('function: the rest runs after the frame of the answer, the caller a frame later', c.list('log'), [4, 1]);
    c.ticks();
    eq('function: the caller', c.list('log'), [4, 1, 5]);
}

/* ------------------------------------------------------- two players, and the order --- */
{
    const w = world(({ p, rt, script }) => {
        const x = rt(p.variable('x', 10));
        const log = p.list('log');
        script(b.chgv(x, 1), b.push(log, b.getv(x)));
        return { x };
    }, { seq: 100 }); // the server numbers its operations (one that says 0 in its welcome does not)
    const a = w.join();
    const c = w.join();
    w.net.run();
    a.vm.start();
    c.vm.start();
    a.ticks();
    c.ticks();
    w.net.run();
    a.ticks();
    c.ticks();
    // both made 11 of the 10 they saw: the second answer wins, as in Entry
    eq('race: both', [a.get('x'), c.get('x'), a.list('log'), c.list('log')], [11, 11, [11], [11]]);

    // operations that arrive out of their order are carried out in it
    const x = w.ids.x;
    const base = { _id: 'db-' + x, id: x, variableType: 'variable', type: 'set' };
    const socket = w.net.sockets[0];
    const push = (op) => socket.onmessage({ data: '42' + JSON.stringify(['action', op]) });
    const seq = w.server.seq;
    push({ ...base, value: 'third', seq: seq + 3 });
    eq('order: ahead of its turn', a.get('x'), 11);
    push({ ...base, value: 'first', seq: seq + 1 });
    eq('order: its turn', a.get('x'), 'first');
    push({ ...base, value: 'second', seq: seq + 2 });
    eq('order: the ones behind it follow', a.get('x'), 'third');
    push({ ...base, value: 'again', seq: seq + 2 });
    eq('order: one that was carried out already is not again', a.get('x'), 'third');
    // one that never comes is given up after a while
    push({ ...base, value: 'sixth', seq: seq + 6 });
    w.net.clock.advance(1400);
    eq('gap: still waiting', a.get('x'), 'third');
    w.net.clock.advance(200);
    eq('gap: given up', a.get('x'), 'sixth');
    push({ ...base, value: 'late', seq: seq + 5 });
    eq('gap: the late one is dropped', a.get('x'), 'sixth');
}

/* ------------------------------------- the answer comes before an earlier operation --- */
{
    const w = world(({ p, rt, script }) => {
        const x = rt(p.variable('x', 0));
        const log = p.list('log');
        script(b.setv(x, 'mine'), b.push(log, b.getv(x)));
        return { x };
    }, { seq: 100 });
    const a = w.join();
    w.net.run();
    a.vm.start();
    a.ticks(); // the write is on its way
    const x = w.ids.x;
    const socket = w.net.sockets[0];
    const seq = w.server.seq;
    // somebody else's write got there first (seq+1), ours is seq+2, and our answer arrives first
    socket.onmessage({ data: '430' + JSON.stringify([true, { _id: 'db-' + x, id: x, variableType: 'variable', type: 'set', value: 'mine', seq: seq + 2 }]) });
    a.ticks();
    eq('answer first: nothing yet', [a.get('x'), a.list('log')], [0, []]);
    socket.onmessage({ data: '42' + JSON.stringify(['action', { _id: 'db-' + x, id: x, variableType: 'variable', type: 'set', value: 'theirs', seq: seq + 1 }]) });
    eq('answer first: both, in order', a.get('x'), 'mine');
    a.ticks();
    eq('answer first: the thread goes on', a.list('log'), ['mine']);
    w.net.queue.length = 0;
}

/* ------------------------------------ a server that does not number: as they come --- */
{
    const w = world(({ p, rt }) => ({ x: rt(p.variable('x', 0)) }));
    const a = w.join();
    w.net.run();
    const x = w.ids.x;
    const push = (value, seq) => w.net.sockets[0].onmessage({ data: '42' + JSON.stringify(['action', { _id: 'db-' + x, id: x, variableType: 'variable', type: 'set', value, seq }]) });
    push('b', 3);
    push('a', 2);
    eq('not numbered: the last to come', a.get('x'), 'a');
}

/* --------------------------------------------- a viewer the server turns away (Entry's) --- */
{
    const w = world(({ p, rt, script }) => {
        const x = rt(p.variable('x', 1));
        const log = p.list('log');
        script(b.setv(x, 7), b.push(log, b.getv(x)));
        return { x };
    }, { anonymous: true });
    const c = w.join();
    w.net.run();
    w.net.clock.advance(60000);
    w.net.run();
    eq('turned away', [c.link.state, w.server.connections, c.states], ['offline', 1, ['connecting', 'offline']]);
    eq('turned away: the line is hung up, and no heartbeat is left', [w.net.sockets[0].readyState, w.net.clock.pending()], [3, 0]);
    c.vm.start();
    c.ticks();
    eq('turned away: the write lands after the frame', [c.get('x'), c.list('log')], [7, []]);
    c.ticks();
    eq('turned away: the thread goes on', c.list('log'), [7]);
    eq('turned away: nothing was sent', w.server.log.length, 0);
}

/* ------------------------------------------------------- no server, and none at all --- */
{
    const w = world(({ p, rt, script }) => {
        const x = rt(p.variable('x', 1));
        const log = p.list('log');
        script(b.setv(x, 7), b.push(log, b.getv(x)));
        return { x };
    });
    w.net.down = true;
    const c = w.join();
    for (let i = 0; i < 10; i++) { w.net.run(); w.net.clock.advance(10000); }
    eq('no server: tries', [c.link.state, w.net.sockets.length], ['offline', 3]);
    c.vm.start();
    c.ticks(2);
    eq('no server: runs alone', [c.get('x'), c.list('log')], [7, [7]]);
    const d = w.join({}, { connect: false });
    d.vm.start();
    d.ticks(2);
    eq('no link at all', [d.get('x'), d.list('log'), d.link.state], [7, [7], 'idle']);
}

/* ----------------------------------------------------------- the line drops and returns --- */
{
    const w = world(({ p, rt, script, tick }) => {
        const x = rt(p.variable('x', 1));
        const L = rt(p.list('L', ['a']));
        const log = p.list('log');
        script(b.waitUntil(b.cmp(b.getv(tick), 'GREATER', 4)), b.setv(x, 7), b.push(log, b.getv(x)), b.push(L, 'local'), b.remove(L, 1), b.push(log, b.len(L)));
        return { x, L };
    });
    const c = w.join();
    w.net.run();
    c.vm.start();
    c.ticks(2);
    w.net.cut();
    w.net.down = true;
    w.net.run();
    eq('dropped', c.link.state, 'offline');
    c.ticks(3);
    eq('dropped: a write is there at once', [c.get('x'), c.list('log')], [7, []]);
    c.ticks();
    c.ticks();
    eq('dropped: the work goes on alone', [c.list('log'), c.list('L')], [[7, 1], ['local']]);
    eq('dropped: the server heard nothing', w.server.log.length, 0);
    // back: what the server has counts again
    w.net.down = false;
    w.net.clock.advance(5000);
    w.net.run();
    eq('back', [c.link.state, c.get('x'), c.list('L'), w.server.connections], ['online', 1, ['a'], 2]);
    eq('states', c.states, ['connecting', 'online', 'offline', 'online']);
}

/* ---------------------------------------------- the answer is lost with the line --- */
{
    const w = world(({ p, rt, script }) => {
        const x = rt(p.variable('x', 1));
        const log = p.list('log');
        script(b.setv(x, 7), b.push(log, b.getv(x)));
        return { x };
    });
    const c = w.join();
    w.net.run();
    c.vm.start();
    c.ticks();
    w.net.queue.length = 0; // the write never arrives
    w.net.cut();
    w.net.down = true;
    w.net.run();
    c.ticks();
    eq('lost answer: the thread is not left waiting', [c.get('x'), c.list('log')], [7, [7]]);
}

/* -------------------------------------------------------------------------- blocked --- */
{
    const w = world(({ p, rt }) => ({ x: rt(p.variable('x', 1)) }), { blocked: 'items' });
    const c = w.join();
    w.net.run();
    w.net.clock.advance(60000);
    w.net.run();
    eq('blocked', [c.link.state, c.link.blockedBy, w.server.connections], ['blocked', 'items', 1]);
}

/* ------------------------------------------------------------ a welcome in pieces --- */
{
    const w = world(({ p, rt }) => ({ L: rt(p.list('L', [1, 2, 3, 4, 5, 6, 7])), M: rt(p.list('M', ['m'])), x: rt(p.variable('x', 4)) }), { chunk: 3 });
    const first = w.join();
    w.net.run();
    eq('pieces: whole', [first.list('L'), first.list('M'), first.get('x'), first.link.state], [[1, 2, 3, 4, 5, 6, 7], ['m'], 4, 'online']);
    // an operation that arrives between the pieces is kept until the end
    const second = w.join();
    for (let i = 0; i < 6; i++) w.net.step(); // open, hello, connect, begin, first piece and its answer
    w.server.write({ _id: 'db-' + w.ids.L, id: w.ids.L, variableType: 'list', type: 'append', data: 'late' });
    w.server.write({ _id: 'db-' + w.ids.x, id: w.ids.x, variableType: 'variable', type: 'set', value: 99 });
    w.net.run();
    eq('pieces: with what came between', [second.list('L'), second.get('x'), first.list('L')], [[1, 2, 3, 4, 5, 6, 7, 'late'], 99, [1, 2, 3, 4, 5, 6, 7, 'late']]);
}

/* ------------------------------------------------------------------- the heartbeat --- */
{
    const w = world(({ p, rt }) => ({ x: rt(p.variable('x', 1)) }), { pingInterval: 1000, pingTimeout: 500 });
    const c = w.join();
    w.net.run();
    w.net.clock.advance(1000);
    eq('heartbeat: asked', w.net.sockets[0].sent.filter((t) => t === '2').length, 1);
    w.net.run();
    w.net.clock.advance(1000);
    w.net.run();
    eq('heartbeat: goes on', [w.net.sockets[0].sent.filter((t) => t === '2').length, c.link.state], [2, 'online']);
    // no answer: the line is taken for dead and made anew
    w.net.clock.advance(1000);
    w.net.queue.length = 0;
    w.net.clock.advance(500);
    eq('heartbeat: silence', c.link.state, 'offline');
    w.net.run();
    w.net.clock.advance(5000);
    w.net.run();
    eq('heartbeat: back', [c.link.state, w.server.connections], ['online', 2]);
}

/* ---------------------------------------- a new runtime on the same link (another mode) --- */
{
    const w = world(({ p, rt }) => ({ x: rt(p.variable('x', 1)), L: rt(p.list('L', ['a'])) }));
    const c = w.join();
    w.net.run();
    w.server.write({ _id: 'db-' + w.ids.x, id: w.ids.x, variableType: 'variable', type: 'set', value: 42 });
    w.net.run();
    const again = makeVm(JSON.parse(JSON.stringify(w.project)), { mode: 'js' });
    again.cloud.attach(c.link);
    eq('rebuild: the new runtime has the values', [again.globalGet[again.model.globals.findIndex((v) => v.name === 'x')](), w.net.sockets.length], [42, 1]);
    w.server.write({ _id: 'db-' + w.ids.x, id: w.ids.x, variableType: 'variable', type: 'set', value: 43 });
    w.net.run();
    eq('rebuild: and follows; the old one does not', [again.globalGet[again.model.globals.findIndex((v) => v.name === 'x')](), c.get('x')], [43, 42]);
}

/* ------------------------------------------------- the server refuses an operation --- */
{
    const w = world(({ p, rt, script }) => {
        const x = rt(p.variable('x', 1));
        const log = p.list('log');
        script(b.setv(x, 7), b.push(log, b.getv(x)));
        return { x };
    });
    w.server.refuse = () => true;
    const c = w.join();
    w.net.run();
    c.vm.start();
    c.ticks();
    w.net.run();
    c.ticks();
    eq('refused: the thread goes on, the value is the server\'s', [c.get('x'), c.list('log')], [1, [1]]);
}

/* ------------------------------------------------------- as tessvm: nothing waits --- */
{
    const w = world(({ p, rt, script, tick }) => {
        const x = rt(p.variable('x', 1));
        const L = rt(p.list('L', ['a', 'b']));
        const log = p.list('log');
        script(b.setv(x, 7), b.push(log, b.getv(x)), b.chgv(x, 1), b.chgv(x, 1), b.push(log, b.getv(x)),
            b.push(L, 'c'), b.push(log, b.len(L)), b.put(L, 3, 'C'), b.insert(L, 1, 'first'), b.remove(L, 2), b.push(log, b.item(L, 3)), b.push(log, b.getv(tick)));
        return { x, L };
    });
    const c = w.join({ tessvm: true });
    const other = w.join({ tessvm: true });
    const stock = w.join(); // one that runs as Entry does
    w.net.run();
    c.vm.start();
    c.ticks();
    eq('tessvm: all in one frame, seen at once', [c.get('x'), c.list('log'), c.list('L')], [9, [7, 9, 3, 'C', 1], ['first', 'b', 'C']]);
    eq('tessvm: nothing arrived yet', [other.get('x'), other.list('L')], [1, ['a', 'b']]);
    for (let i = 0; i < 6; i++) { w.net.run(); c.ticks(); }
    w.net.run();
    const L = w.ids.L;
    eq('tessvm: the server', [w.server.values().vars[w.ids.x], w.server.values().lists[L]], [9, ['first', 'b', 'C']]);
    eq('tessvm: the writer after the answers', [c.get('x'), c.list('L')], [9, ['first', 'b', 'C']]);
    eq('tessvm: another tessvm player', [other.get('x'), other.list('L')], [9, ['first', 'b', 'C']]);
    eq('tessvm: a player that runs as Entry', [stock.get('x'), stock.list('L')], [9, ['first', 'b', 'C']]);
    eq('tessvm: one write of the variable for the frame', w.server.log.filter((e) => e.op.includes('"variable"')).length, 1);
}

/* ------------------------------------------ many players writing at once (tessvm way) --- */
{
    const rounds = opt('--fuzz', 300);
    const random = seeded(opt('--seed', 7));
    const pick = (n) => Math.floor(random() * n);
    let worst = 0;
    for (let round = 0; round < rounds; round++) {
        // every other server numbers its operations; one player in three writes the way Entry does
        const w = world(({ p, rt }) => ({ x: rt(p.variable('x', 0)), y: rt(p.variable('y', 0)), L: rt(p.list('L', ['a', 'b', 'c'])), M: rt(p.list('M', [])) }),
            { seq: round % 2 ? 500 : 0 });
        const players = [w.join({ tessvm: true }), w.join({ tessvm: true }), w.join(round % 3 ? { tessvm: true } : {})];
        const refuses = round % 5 === 4;
        if (refuses) w.server.refuse = () => random() < 0.15;
        const cuts = round % 7 === 6;
        w.net.run();
        const index = (vm, name, lists) => (lists ? vm.model.lists : vm.model.globals).findIndex((v) => v.name === name);
        let n = 0;
        const steps = 20 + pick(60);
        for (let s = 0; s < steps; s++) {
            const who = players[pick(players.length)];
            const cloud = who.vm.cloud;
            const what = pick(10);
            const listName = pick(2) ? 'L' : 'M';
            const li = index(who.vm, listName, true);
            const len = who.vm.lists[li].length;
            if (who.vm.tessvm) {
                if (what < 2) cloud.put(index(who.vm, pick(2) ? 'x' : 'y', false), ++n);
                else if (what < 5) cloud.add(li, 'v' + (++n));
                else if (what < 7) cloud.insertNow(li, 1 + pick(len + 1), 'i' + (++n));
                else if (what < 9) { if (len) cloud.removeNow(li, 1 + pick(len)); }
                else if (len) cloud.replaceNow(li, 1 + pick(len), 'r' + (++n));
            } else if (what < 2) cloud.set(index(who.vm, pick(2) ? 'x' : 'y', false), ++n, false, false);
            else if (what < 5) cloud.append(li, 'v' + (++n));
            else if (what < 7) cloud.insert(li, 1 + pick(len + 1), 'i' + (++n), false);
            else if (what < 9) { if (len) cloud.remove(li, 1 + pick(len), false); }
            else if (len) cloud.replace(li, 1 + pick(len), 'r' + (++n), false);
            if (pick(3) === 0) who.vm.cloud.flush();
            if (cuts && pick(25) === 0) {
                // the network goes away for everybody and comes back
                w.net.cut();
                w.net.run();
                for (const pl of players) pl.vm.cloud.flush();
                for (let t = 0; t < 12; t++) { w.net.clock.advance(500); w.net.run(); }
            }
            // some of what is on its way arrives, not always the oldest first between different lines
            for (let k = pick(4); k > 0 && w.net.queue.length; k--) {
                const first = w.net.queue[0];
                let at = 0;
                if (pick(4) === 0) {
                    // the first message of another line (the order within one line is kept)
                    const lines = new Map();
                    w.net.queue.forEach((item, i) => { const key = `${item.to ?? 'x'}:${w.net.sockets.indexOf(item.socket ?? item.open ?? item.close)}`; if (!lines.has(key)) lines.set(key, i); });
                    const firsts = [...lines.values()];
                    at = firsts[pick(firsts.length)];
                }
                void first;
                w.net.step(at);
            }
        }
        for (let i = 0; i < 50; i++) {
            for (const pl of players) pl.vm.cloud.flush();
            if (!w.net.run()) break;
        }
        w.net.clock.advance(2000); // an operation waited for in vain is given up
        for (const pl of players) {
            if (pl.link.state !== 'online') { failed++; if (worst++ < 3) console.log(`FAIL fuzz round ${round}: a player is ${pl.link.state}`); }
            const stuck = [...pl.vm.cloud.lists.values()].some((info) => info.pending.length || info.flying) || [...pl.vm.cloud.vars.values()].some((info) => info.dirty || info.flying);
            if (stuck) { failed++; if (worst++ < 3) console.log(`FAIL fuzz round ${round}: writes left over`); }
        }
        const truth = w.server.values();
        const want = JSON.stringify([truth.vars[w.ids.x], truth.vars[w.ids.y], truth.lists[w.ids.L], truth.lists[w.ids.M]]);
        for (const pl of players) {
            const got = JSON.stringify([pl.get('x'), pl.get('y'), pl.list('L'), pl.list('M')]);
            if (got !== want) {
                failed++;
                if (worst++ < 3) console.log(`FAIL fuzz round ${round}\n   player ${got}\n   server ${want}`);
            }
            checks++;
        }
    }
    console.log(`fuzz: ${rounds} rounds`);
}

console.log(failed ? `${failed} of ${checks} checks FAILED` : `ok: ${checks} checks`);
process.exit(failed ? 1 : 0);
