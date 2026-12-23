/**
 * One work on several threads (mode 'js', where the page may share memory with workers).
 *
 * Works that calculate a great deal do it in loops: for every pixel, for every row, for every
 * particle. Mostly the rounds of such a loop have nothing to do with each other, but nobody says so,
 * and it cannot be told from the blocks for certain. So it is tried, and checked:
 *
 *   - Other threads run ahead: each takes some rounds of the loop (a chunk), beginning with a guess of
 *     what the variables will be by then. Nothing a chunk writes is seen by anybody else. It notes
 *     which items of lists it read as they were before it, and what it wrote.
 *   - The main thread takes the chunks in their order. When the guess was right, as far as the chunk
 *     looked at it, and no chunk before it wrote what it had read, then it did exactly what the loop
 *     would have done, and what it wrote is put into the memory. Otherwise it is thrown away, with
 *     everything after it, and the loop goes on in the old way from where it had got to.
 *
 * So the results are the same whatever the work does, to the last bit; a loop whose rounds do depend
 * on each other only gains nothing, and is left alone after a few tries. What a thread cannot do (move an
 * object, make a list longer, ask for a key) ends its chunk, and the main thread does those rounds.
 *
 * Two habits need more than that, because what a variable will be by then cannot be known ahead, although it
 * does not matter to the rounds: a sum that everything is added to (the chunk notes what is to be added,
 * and the main thread adds it, in the same order: see findSums), and a number that is only there to be a new
 * one every time ("the 512th ray"), with lists in which it marks what it has seen (see findMark).
 *
 * The parts:
 *   LoopCode   the module for one loop: `chunk` (its rounds, with everything it writes kept apart),
 *              `commit` (checks what was read and puts what was written into the memory), and later
 *              `ahead`, the few statements of the loop that give the next chunk's variables
 *   runner     what a thread does with a chunk; the workers' whole program besides receiving messages
 *   Pool       the workers
 *   Threads    of a Vm: finds the loops worth it while the work runs, and drives them
 */
import { Reader, Piece, Unsupported, no, visit, forget, assemble, LOCAL, F64, I32 } from './wasm.js';

/* ------------------------------------------------------------------ where things are --- */

/** The control block (32-bit integers; what different threads write is 64 bytes apart). */
const LIMIT = 0; // the last chunk given out
const NEXT = 16; // the next chunk to be taken
const CANCEL = 32; // chunks up to this one are not wanted any more
const COMMITTED = 48; // chunks up to this one are in the memory
const DONE = 64; // how many chunks were finished, wanted or not
const WAKE = 80; // changes when there may be something to do: sleeping workers wait on it
const SLEEP = 96; // how many sleep
const MAIL = 112; // messages sent to the workers
const READY = 128; // answers to them
const CLOCK = 144; // three floats: see Threads.setClock
const FULL = 156; // a chunk had more to note than there was room (1), or it used more pages of long lists than a thread has frames for (2)
const CROWD = 157; // workers with a higher number stand aside: see Threads.spare
const ASIDE = 158; // changes when there may be something new for these
const TABLE = 160; // for chunk c, at c % RING: where its record is, and the number of its loop
const RING = 64;
const CONTROL = TABLE + RING * 2;

/** The record of a chunk (bytes). Behind it: the variables at its start, at its end, a byte of flags for each, what it wrote, what it read. */
const STATUS = 0; // 1: given out, 2: done, 3: could not be done
const ASKED = 4;
const ROUNDS = 8;
const WRITES = 12;
const READS = 16;
const HORIZON = 20;
const ENDED = 24; // the loop's own condition was false
const FIRST_USED = 28; // see FIRST
const TOOK = 32; // milliseconds
const HEAD = 64;

/* ----------------------------------------------------------------- writing the module --- */

/** A piece of the module in which everything that is written is kept apart. */
class Apart extends Piece {
    /** @param code  the LoopCode */
    constructor(code, text, unit) {
        super(code.plan, text, unit);
        this.code = code;
    }
    abort() { this.op(0x00); }
    at0(global) { this.op(0x23, global); }

    // (a sum that is asked for after all, or given another value: that round is left to the main thread)
    getLocal(v) {
        if (v.sum) this.abort();
        if (v.w !== undefined) { this.get(v.w); this.op(0x45); this.get(v.r); this.op(0x72); this.set(v.r); } // r |= !w
        this.get(v.index);
    }
    wrote(v) { if (v.sum) this.abort(); if (v.w !== undefined) { this.i32(1); this.set(v.w); } }
    /** Is it the item of a list of marks compared with the mark? */
    ex(e) {
        const { mark } = this.code;
        if (mark !== null && e.k === 'bin' && /^[=!]==?$/.test(e.op)) {
            const read = markRead(e.a, mark) ?? markRead(e.b, mark);
            if (read) { this.seen(read, markRead(e.a, mark) ? e.b : e.a); if (e.op[0] === '!') this.op(0x45); return 'b'; }
        }
        return super.ex(e);
    }
    /** Something is added to a sum: noted, for the main thread to add. */
    effect(e) {
        const name = nameOf(e);
        // (a local variable of that name in a function is another one: the loop's function may call itself)
        const what = name === null || !this.code.sums.has(name) || (name[0] !== 'g' && !this.unit.loop) ? null : this.code.added(e, name);
        if (what === null) { super.effect(e); return; }
        this.count();
        this.i32(this.code.state + this.code.sums.get(name) * 8);
        this.value(what.e, 'f');
        if (what.minus) this.op(0x9a);
        this.call({ fn: '$add' });
    }
    /** The mark -> scratch variable. It has to be one that was made in this chunk, or the last one before it (which is noted). */
    mark(e) {
        const x = this.scratch('mark', F64);
        this.ex(e);
        this.tee(x);
        this.at0(MARK);
        this.op(0x64, 0x45);
        this.openLikely(false, 0x40);
        this.get(x);
        this.at0(MARK);
        this.op(0x62);
        this.open(0x04, 0x40);
        this.abort();
        this.close();
        this.i32(1);
        this.op(0x24, FIRST);
        this.close();
        return x;
    }
    /** Whether the item is this mark (1, 0): never one from before the chunk, which `commit` makes sure of. */
    seen({ list, i }, value) {
        this.type(i);
        const one = i.k === 'bin' && i.op === '-' && i.b.k === 'num' && i.b.v === 1;
        const x = this.mark(value);
        const at = this.find(list, one ? i.a : i, one);
        this.openLikely(true, I32);
        const s = this.slot(this.code.lists.get(list), at);
        const j = this.code.lists.get(list);
        this.get(s);
        this.load(0x28, 2, 8);
        this.at0(EPOCH);
        this.op(0x4b);
        this.open(0x04, I32);
        this.get(s);
        this.load(0x2b, 3, 0);
        this.get(x);
        this.op(0x61);
        this.otherwise();
        this.get(s);
        this.load(0x28, 2, 8);
        this.at0(EPOCH);
        this.op(0x47);
        this.open(0x04, 0x40);
        this.claim(j, s);
        this.get(s);
        this.address(list, at);
        this.call({ fn: '$unseen' });
        this.close();
        this.i32(0);
        this.close();
        this.otherwise();
        this.i32(0);
        this.close();
    }
    getGlobal(name) {
        const j = this.code.globals.get(Number(name.slice(1)));
        if (j === undefined) { super.getGlobal(name); return; }
        if (this.code.sums.has(name)) this.abort();
        const { own } = this.code;
        this.at0(BASE);
        this.load(0x2d, 0, own.w + j);
        this.op(0x45);
        this.openLikely(false, 0x40);
        this.at0(BASE);
        this.i32(1);
        this.load(0x3a, 0, own.r + j);
        this.close();
        this.at0(BASE);
        this.load(0x2b, 3, own.values + j * 8);
    }
    setGlobal(name, value) {
        const j = this.code.globals.get(Number(name.slice(1)));
        if (j === undefined) no('a variable nobody knew of');
        if (this.code.sums.has(name)) this.abort();
        const { own } = this.code;
        this.at0(BASE);
        value();
        this.load(0x39, 3, own.values + j * 8);
        this.at0(BASE);
        this.i32(1);
        this.load(0x3a, 0, own.w + j);
    }
    /**
     * The place of the item in this thread's own copy of the list -> scratch variable, returned. Its number (from 0) is in `k`.
     * Of a long list a thread has copies only of the pages it used lately (code.paged), and a table that says where these are;
     * the others are said to be at a page that is always empty.
     */
    slot(j, at) {
        const s = this.scratch('slot', I32);
        const k = this.scratch('k', I32);
        const { own, paged, page } = this.code;
        this.get(at);
        this.op(0xa7);
        this.tee(k);
        if (paged[j]) { this.i32(2 ** page - 1); this.op(0x71); }
        this.i32(4);
        this.op(0x74);
        this.at0(BASE);
        this.load(0x28, 2, own.slots + j * 4);
        if (paged[j]) {
            this.get(k);
            this.i32(page);
            this.op(0x76);
            this.i32(3);
            this.op(0x74, 0x6a);
            this.load(0x28, 2, 0);
        }
        this.op(0x6a);
        this.set(s);
        return s;
    }
    /** An item of a long list is used for the first time in this chunk: its page has to be there, and to stay. */
    claim(j, s) {
        if (!this.code.paged[j]) return;
        this.at0(BASE);
        this.load(0x28, 2, this.code.own.slots + j * 4);
        this.get(this.scratch('k', I32));
        this.call({ fn: '$claim' });
        this.set(s);
    }
    /** The address of the item in the memory everybody sees, and of the number of the chunk that wrote it last. */
    places(list, j) {
        const k = this.scratch('k', I32);
        this.get(k);
        this.i32(3);
        this.op(0x74);
        this.i32(0);
        this.load(0x28, 2, this.list(list));
        this.op(0x6a);
        this.get(k);
        if (this.code.coarse[j]) { this.i32(this.code.page); this.op(0x76); }
        if (this.code.wide[j]) { this.i32(2 ** this.code.wide[j] - 1); this.op(0x71); }
        this.i32(2);
        this.op(0x74);
        this.i32(0);
        this.load(0x28, 2, this.code.writers + j * 4);
        this.op(0x6a);
    }
    /**
     * An item of a long list, when only its page is noted as read (code.coarse). What a page is to this chunk, whose number is E: E: read,
     * and as everybody sees it; E + 1: written to; -E: both; anything else: not used yet.
     */
    pageItem(j, list, at) {
        const k = this.scratch('k', I32);
        const entry = this.scratch('entry', I32);
        this.at0(BASE);
        this.load(0x28, 2, this.code.own.slots + j * 4);
        this.get(at);
        this.op(0xa7);
        this.tee(k);
        this.i32(this.code.page);
        this.op(0x76);
        this.i32(3);
        this.op(0x74, 0x6a);
        this.tee(entry);
        this.load(0x28, 2, 4);
        this.at0(EPOCH);
        this.op(0x46);
        this.openLikely(true, F64);
        this.get(k);
        this.i32(3);
        this.op(0x74);
        this.i32(0);
        this.load(0x28, 2, this.list(list));
        this.op(0x6a);
        this.load(0x2b, 3, 0);
        this.otherwise();
        this.get(entry);
        this.get(k);
        this.places(list, j);
        this.call({ fn: '$page' });
        this.close();
    }
    item(read) {
        const j = this.code.lists.get(read.list);
        if (j === undefined) return super.item(read);
        const { i } = read;
        const one = i.k === 'bin' && i.op === '-' && i.b.k === 'num' && i.b.v === 1;
        const at = this.find(read.list, one ? i.a : i, one);
        this.openLikely(true, F64);
        if (this.code.coarse[j]) {
            this.pageItem(j, read.list, at);
            this.otherwise();
            this.f64(0);
            this.close();
            return 'f';
        }
        const s = this.slot(j, at);
        this.get(s);
        this.load(0x28, 2, 8);
        this.at0(EPOCH);
        this.op(0x4f);
        this.openLikely(true, F64);
        this.get(s);
        this.load(0x2b, 3, 0);
        this.otherwise();
        this.claim(j, s);
        this.get(s);
        this.places(read.list, j);
        this.call({ fn: '$read' });
        this.close();
        this.otherwise();
        this.f64(0);
        this.close();
        return 'f';
    }
    store({ list, i, v }) {
        const j = this.code.lists.get(list);
        if (j === undefined) no('a list nobody knew of');
        if (this.plan.listKind(list) === '' || this.type(v) === 'b') no('list ' + list);
        const marks = this.code.mark?.lists.has(list) === true;
        // (the index first when the value calls something, as in Piece.store)
        let where = i;
        const simple = v.k === 'num' || (v.k === 'id' && LOCAL.test(v.n));
        if (!simple && i.k !== 'num' && !(i.k === 'id' && LOCAL.test(i.n))) {
            this.type(i);
            this.ex(i);
            where = { index: this.names.get('#i')?.index ?? this.fresh(F64), t: 'f', int: this.type(i) === 'i' };
            this.names.set('#i', where);
            this.set(where.index);
            where = { k: 'id', n: '#i' };
        }
        const x = marks ? this.mark(v) : this.scratch('w', F64);
        if (!marks) { this.value(v, 'f'); this.set(x); }
        const at = this.find(list, where, true);
        this.openLikely(true, 0x40);
        const s = this.slot(j, at);
        const value = () => { this.get(s); this.get(x); this.load(0x39, 3, 0); };
        if (!this.code.paged[j]) value();
        this.get(s);
        this.load(0x28, 2, 8);
        this.at0(EPOCH);
        this.i32(1);
        this.op(0x6a, 0x47);
        this.openLikely(false, 0x40);
        this.claim(j, s);
        this.get(s);
        if (marks) { this.address(list, at); this.i32(0); } else this.places(list, j);
        this.call({ fn: '$write' });
        if (this.code.coarse[j]) {
            this.at0(BASE);
            this.load(0x28, 2, this.code.own.slots + j * 4);
            this.get(this.scratch('k', I32));
            this.i32(this.code.page);
            this.op(0x76);
            this.i32(3);
            this.op(0x74, 0x6a);
            this.call({ fn: '$written' });
        }
        this.close();
        if (this.code.paged[j]) value(); // (only now is the page there)
        this.close();
    }
    push() { this.abort(); }
    guard() {
        this.get(this.spin);
        this.i32(1);
        this.op(0x6a);
        this.tee(this.spin);
        this.i32(63);
        this.op(0x71, 0x45);
        this.openLikely(false, 0x40);
        this.wantedStill();
        this.close();
    }
    wantedStill() {
        this.i32(0);
        this.load(0x28, 2, this.code.control + CANCEL * 4);
        this.at0(CHUNK);
        this.op(0x4e);
        this.openLikely(false, 0x40);
        this.abort();
        this.close();
    }
    counted(what) { this.call(what); }
    calling(e, value) {
        const f = e.f;
        if (f.k === 'id' && /^f\d+$/.test(f.n)) this.code.need(f.n);
        return super.calling(e, value);
    }
    bridgeCall(e, value) {
        const n = e.f.n;
        const t = this.type(e);
        if (n === 'o_timerValue' && value) { this.call({ timer: true }); return 'f'; }
        if ((n === 'h_randInt' || n === 'h_randB') && value && this.code.random && e.a.length === 2 && e.a.every((x) => this.type(x) === 'i' || this.type(x) === 'f')) {
            this.ex(e.a[0]);
            this.ex(e.a[1]);
            this.call({ random: n.slice(2) });
            return 'f';
        }
        if (value && t === '') return no('a value of ' + n);
        this.abort();
        return !value ? null : t === 'b' ? 'b' : 'f';
    }
    bridge(node, wanted) { this.abort(); return wanted; }
    exit() { this.abort(); }

    /** A function the loop calls. */
    write() {
        const { unit } = this;
        this.spin = this.fresh(I32);
        this.open(0x02, 0x40, null, 'piece');
        this.stmts(unit.body);
        this.close();
        if (unit.ret) this.value(unit.ret, unit.retType);
        this.op(0x0b);
        return this;
    }
    /** A loop with something done at the beginning of every round. */
    rounds(n, before) {
        this.depth++;
        this.open(0x03, 0x40, null, n.k === 'for' ? 'again' : 'continue');
        before();
        if (n.k === 'for') this.open(0x02, 0x40, null, 'continue');
        this.stmt(n.b);
        if (n.k === 'for') {
            this.close();
            if (n.u !== null) this.effect(n.u);
            this.jump((b) => b.k === 'again');
        } else this.jump((b) => b.k === 'continue');
        this.close();
        this.depth--;
    }
    ends(n, label) {
        if (n.c === null || (n.c.k === 'truth' && n.c.v)) return;
        this.value(n.c, 'b');
        this.op(0x45);
        this.jump((b) => b.k === label, 0x0d);
    }
}

/** The numbers of the module's global variables. */
const BASE = 0; // where this thread's own things are
const EPOCH = 1; // of this chunk: an item of the thread's own copy of a list counts when its mark is this (read) or one more (written)
const CHUNK = 2;
const WRITE = 3; // where the next note of something written, something read goes, and where the room ends
const WRITE_END = 4;
const READ = 5;
const READ_END = 6;
const MARK = 7; // the mark (a float) as it was at the beginning of the chunk
const FIRST = 8; // whether the chunk used that one itself

/** The loop itself: a number of its rounds. chunk(record, number, epoch) */
class Chunk extends Apart {
    write() {
        const { code } = this;
        const { hook, own, record } = code;
        const n = this.unit.body[0];
        const set = (global, f) => { f(); this.op(0x24, global); };
        set(CHUNK, () => this.get(1));
        if (code.mark) set(MARK, () => { this.get(0); this.load(0x2b, 3, record.start + code.mark.place * 8); });
        if (code.mark) set(FIRST, () => this.i32(0));
        set(EPOCH, () => this.get(2));
        const place = (offset) => { this.get(0); this.i32(offset); this.op(0x6a); };
        set(WRITE, () => place(record.writes));
        set(WRITE_END, () => place(record.reads));
        set(READ, () => place(record.reads));
        set(READ_END, () => place(record.size));
        // what the variables are thought to be
        hook.vars.forEach(({ name, t, int, written }, i) => {
            const v = { index: this.fresh(t === 'b' ? I32 : F64), t, int };
            if (written) { v.w = this.fresh(I32); v.r = this.fresh(I32); }
            v.sum = code.sums.has(name);
            this.names.set(name, v);
            this.get(0);
            this.load(0x2b, 3, record.start + i * 8);
            if (t === 'b') { this.f64(0); this.op(0x62); }
            this.set(v.index);
        });
        for (const name of hook.alias) this.alias.add(name);
        const first = hook.vars.length;
        for (const j of code.globals.values()) {
            this.at0(BASE);
            this.get(0);
            this.load(0x2b, 3, record.start + (first + j) * 8);
            this.load(0x39, 3, own.values + j * 8);
        }
        if (code.globals.size) { this.at0(BASE); this.i32(own.w); this.op(0x6a); this.i32(0); this.i32(own.r + code.globals.size - own.w); this.op(0xfc, 0x0b, 0x00); }
        // the rounds
        this.spin = this.fresh(I32);
        const left = this.fresh(I32);
        const ended = this.fresh(I32);
        this.get(0);
        this.load(0x28, 2, ASKED);
        this.set(left);
        this.open(0x02, 0x40, null, 'over');
        this.open(0x02, 0x40, null, 'ended');
        this.rounds(n, () => {
            this.wantedStill();
            this.get(left);
            this.op(0x45);
            this.jump((b) => b.k === 'over', 0x0d);
            this.ends(n, 'ended');
            this.get(left);
            this.i32(1);
            this.op(0x6b);
            this.set(left);
        });
        this.close();
        this.i32(1);
        this.set(ended);
        this.close();
        // what became of them
        hook.vars.forEach(({ name, t, written }, i) => {
            if (!written) return;
            const v = this.names.get(name);
            this.get(0);
            this.get(v.index);
            if (t === 'b') this.op(0xb8);
            this.load(0x39, 3, record.end + i * 8);
            this.get(0);
            this.get(v.w);
            this.get(v.r);
            this.i32(1);
            this.op(0x74, 0x72);
            this.load(0x3a, 0, record.flags + i);
        });
        for (const j of code.globals.values()) {
            this.get(0);
            this.at0(BASE);
            this.load(0x2b, 3, own.values + j * 8);
            this.load(0x39, 3, record.end + (first + j) * 8);
            this.get(0);
            this.at0(BASE);
            this.load(0x2d, 0, own.w + j);
            this.at0(BASE);
            this.load(0x2d, 0, own.r + j);
            this.i32(1);
            this.op(0x74, 0x72);
            this.load(0x3a, 0, record.flags + first + j);
        }
        // the notes of what was written name the thread's own copy: the values take its place (what is to be added is a value already)
        const p = this.fresh(I32);
        place(record.writes);
        this.set(p);
        this.open(0x02, 0x40, null, 'all');
        this.open(0x03, 0x40, null, 'one');
        this.get(p);
        this.at0(WRITE);
        this.op(0x4f);
        this.jump((b) => b.k === 'all', 0x0d);
        if (code.sums.size) { this.get(p); this.load(0x28, 2, 4); this.i32(-1); this.op(0x47); this.open(0x04, 0x40); }
        this.get(p);
        this.get(p);
        this.load(0x28, 2, 8);
        this.load(0x2b, 3, 0);
        this.load(0x39, 3, 8);
        if (code.sums.size) this.close();
        this.get(p);
        this.i32(16);
        this.op(0x6a);
        this.set(p);
        this.jump((b) => b.k === 'one');
        this.close();
        this.close();
        const note = (offset, f) => { this.get(0); f(); this.load(0x36, 2, offset); };
        const many = (global, from, shift) => { this.at0(global); place(from); this.op(0x6b); this.i32(shift); this.op(0x76); };
        note(ROUNDS, () => { this.get(0); this.load(0x28, 2, ASKED); this.get(left); this.op(0x6b); });
        note(ENDED, () => this.get(ended));
        if (code.mark) note(FIRST_USED, () => this.at0(FIRST));
        note(WRITES, () => many(WRITE, record.writes, 4));
        note(READS, () => many(READ, record.reads, 2));
        this.op(0x0b);
        return this;
    }
}

/**
 * The statements of the loop that give some of its variables their next values, and nothing else: they are
 * run by the main thread to know where the next chunk begins. ahead(variables, rounds) -> how many
 * rounds there were. Whatever is hard to tell is left out, for it is only a guess.
 */
class Ahead extends Apart {
    getGlobal(name) {
        const j = this.code.globals.get(Number(name.slice(1)));
        if (j === undefined) { Piece.prototype.getGlobal.call(this, name); return; }
        this.get(0);
        this.load(0x2b, 3, (this.code.hook.vars.length + j) * 8);
    }
    setGlobal(name, value) {
        const j = this.code.globals.get(Number(name.slice(1)));
        this.get(0);
        value();
        this.load(0x39, 3, (this.code.hook.vars.length + j) * 8);
    }
    effect(e) { Piece.prototype.effect.call(this, e); }
    guard() {}
    /** An endless loop would hold up everybody: the rounds of all loops together have a limit. */
    limit() {
        this.get(this.spin);
        this.i32(1);
        this.op(0x6a);
        this.tee(this.spin);
        this.i32(1 << 20);
        this.op(0x4b);
        this.open(0x04, 0x40);
        this.abort();
        this.close();
    }
    stmt(n) {
        if (n.k === 'while' || n.k === 'for') { this.open(0x02, 0x40, null, 'break'); this.rounds(n, () => { this.limit(); this.ends(n, 'break'); }); this.close(); return; }
        super.stmt(n);
    }
    write() {
        const { hook } = this.code;
        const n = this.unit.body[0];
        hook.vars.forEach(({ name, t, int }, i) => {
            const v = { index: this.fresh(t === 'b' ? I32 : F64), t, int };
            this.names.set(name, v);
            this.get(0);
            this.load(0x2b, 3, i * 8);
            if (t === 'b') { this.f64(0); this.op(0x62); }
            this.set(v.index);
        });
        for (const name of hook.alias) this.alias.add(name);
        this.spin = this.fresh(I32);
        const left = this.fresh(I32);
        this.get(1);
        this.set(left);
        this.open(0x02, 0x40, null, 'break');
        this.rounds(n, () => {
            this.limit();
            this.get(left);
            this.op(0x45);
            this.jump((b) => b.k === 'break', 0x0d);
            this.ends(n, 'break');
            this.get(left);
            this.i32(1);
            this.op(0x6b);
            this.set(left);
        });
        this.close();
        hook.vars.forEach(({ name, t, written }, i) => {
            if (!written) return;
            this.get(0);
            this.get(this.names.get(name).index);
            if (t === 'b') this.op(0xb8);
            this.load(0x39, 3, i * 8);
        });
        this.get(1);
        this.get(left);
        this.op(0x6b, 0x0b);
        return this;
    }
}

/* The forms the compiler writes an item of a list in, without a look at the kinds of values: { list, i, v } */
const listName = (x) => (x.k === 'id' && /^L\d+$/.test(x.n) ? Number(x.n.slice(1)) : -1);
function readOf(e) {
    if (e.k !== 'cond' || e.c.k !== 'bin' || e.c.op !== '!==' || e.c.a.k !== 'set' || e.c.a.r.k !== 'item' || e.c.b.k !== 'id' || e.c.b.n !== 'undefined') return null;
    const list = listName(e.c.a.r.a);
    return list < 0 ? null : { list, i: e.c.a.r.i };
}
function writeOf(e) {
    if (e.k === 'cond' && e.a.k === 'set' && e.a.l.k === 'item' && e.b.k === 'call' && e.b.f.n === 'h_lset') e = e.b;
    if (e.k !== 'call' || e.f.k !== 'id' || e.f.n !== 'h_lset') return null;
    const list = listName(e.a[0]);
    return list < 0 ? null : { list, i: e.a[1], v: e.a[2] };
}
const markRead = (e, mark) => { const r = readOf(e); return r !== null && mark.lists.has(r.list) ? r : null; };

/** The variable an assignment gives a value to; null for a temporary, an item, or something else. */
const nameOf = (x) => { const v = x.k === 'set' ? x.l : x.k === 'step' ? x.a : null; return v?.k === 'id' && !/^t\d+$/.test(v.n) ? v.n : null; };
/** What `x = x + e` adds to x: { e, minus }; null when it is something else. */
function addend(s, name) {
    if (s.k === 'step') return { e: { k: 'num', v: 1, s: s.s, e: s.e }, minus: s.op === '--' };
    if (s.op !== '=') return { e: s.r, minus: s.op === '-=' };
    const { r } = s;
    if (r.k !== 'bin' || (r.op !== '+' && r.op !== '-')) return null;
    if (r.a.k === 'id' && r.a.n === name) return { e: r.b, minus: r.op === '-' };
    return r.op === '+' && r.b.k === 'id' && r.b.n === name ? { e: r.a, minus: false } : null;
}
/** Whether anything is ever added to the variable. */
function isAddedTo(code, trees, name) {
    let found = false;
    trees.forEach((tree, u) => { if (u === 0 || name[0] === 'g') visit(tree, (x) => { if (nameOf(x) === name && code.added(x, name)) found = true; return !found; }); });
    return found;
}
/** Sums: variables the loop does nothing with but add to them. (The order of two additions matters in the last bit, so they are not added up in the chunks.) */
function findSums(code, trees, forced) {
    const { hook, globals } = code;
    const sums = new Map([...globals].map(([g, j]) => ['g' + g, hook.vars.length + j]));
    hook.vars.forEach(({ name, t, written }, i) => { if (written && t !== 'b' && /^(?:v_|G\d)/.test(name)) sums.set(name, i); });
    trees.forEach((tree, u) => {
        const look = (node) => visit(node, (x) => {
            const name = nameOf(x);
            if (name !== null && sums.has(name) && (u === 0 || name[0] === 'g')) {
                const what = code.added(x, name);
                if (what === null) { sums.delete(name); return true; }
                look(what.e);
                return false;
            }
            if (x.k === 'id' && (u === 0 || x.n[0] === 'g')) sums.delete(x.n);
            if (x.k === 'id' && x.n[0] === 'G') sums.delete('g' + x.n.slice(1));
            return true;
        });
        look(tree);
    });
    for (const name of forced) sums.set(name, name[0] === 'g' ? hook.vars.length + globals.get(Number(name.slice(1))) : hook.vars.findIndex((v) => v.name === name));
    return sums;
}
/**
 * A mark: a variable that the loop only ever adds a whole number to, and whose value goes nowhere but into
 * lists (through local variables or not) that are only ever asked whether an item is the mark. Such a
 * number may as well start anywhere, as long as no mark from before is taken for a new one: a chunk
 * starts with any, and what it leaves behind is moved to where it should have started.
 * @param trees  all the code of the loop: its own, and that of the functions it calls
 * @returns { place (among the variables), lists: Set, copies: places of the loop's variables that hold a mark } or null
 */
function findMark(code, trees) {
    const { vars } = code.hook;
    const at = new Map(vars.map((v, i) => [v.name, i]));
    // the names a mark may have: a global variable is lifted into G12 for the time of some loops
    const all = [...[...code.globals].filter(([g]) => !at.has('G' + g)).map(([g, j]) => [['g' + g, 'G' + g], vars.length + j]),
        ...vars.map(({ name, t, written }, i) => [[name], i, written && t !== 'b' && /^[vG]/.test(name)]).filter((x) => x[2])];
    for (const [names, place] of all) {
        const itself = (x) => x.k === 'id' && names.includes(x.n);
        const steps = (x) => { const what = addend(x, nameOf(x)); return (what !== null && what.e.k === 'num' && Number.isInteger(what.e.v)) || (x.k === 'set' && x.op === '=' && itself(x.r)); };
        const lists = new Set();
        const holds = trees.map((_, u) => new Set(place < vars.length && u > 0 ? [] : names)); // the names that hold it, in every function
        const isMark = (x, u) => x.k === 'id' && holds[u].has(x.n);
        const nothing = (x) => x.k === 'num' && x.v <= 0; // (what a local variable starts with: no mark of a chunk is as small)
        for (let size = -1, now = 0; size !== now;) {
            size = now;
            trees.forEach((tree, u) => visit(tree, (x) => {
                if (x.k === 'set' && x.op === '=' && x.l.k === 'id' && /^v_/.test(x.l.n) && isMark(x.r, u)) holds[u].add(x.l.n);
                const w = writeOf(x);
                if (w && isMark(w.v, u)) lists.add(w.list);
                return true;
            }));
            now = lists.size + holds.reduce((n, h) => n + h.size, 0);
        }
        if (!lists.size || [...lists].some((l) => !code.lists.has(l))) continue;
        let good = true;
        trees.forEach((tree, u) => {
            const look = (node) => visit(node, (x) => {
                if (!good) return false;
                const name = nameOf(x);
                if (name !== null && holds[u].has(name)) {
                    if (!(names.includes(name) ? steps(x) : x.k === 'set' && x.op === '=' && (isMark(x.r, u) || nothing(x.r)))) good = false;
                    return false;
                }
                if (x.k === 'let') {
                    for (const [n, init] of x.d) {
                        if (init === null || (names.includes(n) ? itself(init) : holds[u].has(n) && nothing(init))) continue;
                        if (holds[u].has(n)) good = false; else look(init);
                    }
                    return false;
                }
                const w = writeOf(x);
                if (w && lists.has(w.list)) { if (isMark(w.v, u)) look(w.i); else good = false; return false; }
                if (x.k === 'bin' && /^[=!]==?$/.test(x.op)) {
                    const [r, other] = readOf(x.a) ? [readOf(x.a), x.b] : [readOf(x.b), x.a];
                    if (r && lists.has(r.list)) { if (isMark(other, u)) look(r.i); else good = false; return false; }
                }
                if (x.k === 'id' && (holds[u].has(x.n) || lists.has(listName(x)))) good = false;
                return true;
            });
            look(tree);
        });
        if (good) return { place, lists, copies: [...holds[0]].filter((n) => !names.includes(n) && at.has(n)).map((n) => at.get(n)) };
    }
    return null;
}

/** What becomes of a loop on several threads: its modules, and where its things are. */
export class LoopCode {
    /**
     * @param plan    the Plan of the work's own module
     * @param hook    the loop (Piece.hookOf)
     * @param mem     the Memory
     * @param opts    { control: address of the control block, threads: how many, random: whether the threads may take random numbers, notes: room for what a chunk writes, tables: (list) -> { paged, wide } (Threads.table), page: items on a page of a long list (a power of 2), empty: where the empty page is, coarse: whether of long lists only the pages are noted as read, sums: names of variables to be taken for sums although they are asked for now and then }
     */
    constructor(plan, hook, mem, { control, threads, random, notes, sums, tables, page, empty, coarse }) {
        const { parts } = plan;
        this.hook = hook;
        this.parts = parts;
        this.control = control;
        this.random = random;
        this.plan = Object.create(plan, { helpers: { value: new Set() }, hooks: { value: null }, callees: { value: new Map([...plan.callees].filter(([name]) => parts.chosen.has(name))) } });
        const loop = this.find();
        this.changes = new Map(); // function -> the global variables it, and what it calls, gives values to
        // what the loop, and what it calls, writes
        const globals = new Set();
        const lists = new Set();
        const seen = new Set();
        const look = (node) => visit(node, (x) => {
            const g = x.k === 'set' ? x.l : x.k === 'step' ? x.a : null;
            if (g?.k === 'id' && /^[gG]\d+$/.test(g.n)) globals.add(Number(g.n.slice(1)));
            if (g?.k === 'item' && g.a.k === 'id' && /^L\d+$/.test(g.a.n)) lists.add(Number(g.a.n.slice(1)));
            if (x.k === 'call' && x.f.k === 'id') {
                if (x.f.n === 'h_lset' && x.a[0].k === 'id') lists.add(Number(x.a[0].n.slice(1)));
                if (this.plan.callees.has(x.f.n) && !seen.has(x.f.n)) { seen.add(x.f.n); look(this.read(x.f.n).body); }
            }
            return true;
        });
        look(loop);
        this.globals = new Map([...globals].filter((g) => parts.globals.has(g)).map((g, j) => [g, j]));
        this.lists = new Map([...lists].filter((l) => parts.lists.has(l)).map((l, j) => [l, j]));
        this.paged = [...this.lists.keys()].map((l) => tables(l).paged);
        this.page = page;
        this.empty = empty;
        this.wide = [...this.lists.keys()].map((l) => tables(l).wide);
        this.count = hook.vars.length + this.globals.size;
        const trees = [loop, ...[...seen].map((name) => this.read(name).body)];
        this.sums = findSums(this, trees, sums); // name -> its place among the variables
        this.canBeSum = (name) => /^(?:[gG]\d|v_)/.test(name) && !this.sums.has(name) && isAddedTo(this, trees, name);
        this.mark = findMark(this, trees);
        this.coarse = [...this.lists.keys()].map((l, j) => coarse && this.paged[j] && !this.mark?.lists.has(l));
        this.canBeCoarse = !coarse && [...this.lists.keys()].some((l, j) => this.paged[j] && !this.mark?.lists.has(l));
        this.state = mem.allocate(this.count + 1); // the variables where the chunks have got to
        // a thread's own things, and the record of a chunk
        const ng = this.globals.size;
        const own = { slots: 0, frames: this.lists.size * 4, values: (this.lists.size * 4 + 4 + 7) & ~7 };
        own.w = own.values + ng * 8;
        own.r = own.w + ng;
        own.size = own.r + ng;
        this.own = own;
        this.layout(notes);
        this.writers = mem.allocate((this.lists.size >> 1) + 1);
        this.bytes = this.module(loop);
        this.tables = [...this.lists].map(() => null); // where the threads have their copies now (Threads.table)
        this.stride = (own.size + 127) & ~63;
        this.base = mem.allocate(threads * this.stride / 8);
        this.kept = [[this.writers, (this.lists.size >> 1) + 1], [this.base, threads * this.stride / 8], [this.state, this.count + 1]]; // [address, floats]
    }
    /** What the assignment adds to the variable (addend), if that is all it does: in x = x + f() whatever f itself makes of x is lost. */
    added(s, name) {
        const what = addend(s, name);
        if (what === null) return null;
        let lost = false;
        visit(what.e, (x) => {
            if (nameOf(x) === name || (x.k === 'call' && x.f.k === 'id' && this.plan.callees.has(x.f.n) && this.changed(x.f.n).has(name))) lost = true;
            return !lost;
        });
        return lost ? null : what;
    }
    changed(fn) {
        let names = this.changes.get(fn);
        if (names) return names;
        this.changes.set(fn, names = new Set());
        const seen = new Set([fn]);
        for (const f of seen) {
            visit(this.read(f).body, (x) => {
                const name = nameOf(x);
                if (name !== null) names.add(name[0] === 'G' ? 'g' + name.slice(1) : name);
                if (x.k === 'call' && x.f.k === 'id' && this.plan.callees.has(x.f.n)) seen.add(x.f.n);
                return true;
            });
        }
        return names;
    }
    layout(notes) {
        const n = this.count;
        const r = { start: HEAD };
        r.end = r.start + n * 8;
        r.flags = r.end + n * 8;
        r.writes = (r.flags + n + 15) & ~15;
        r.reads = r.writes + notes * 16;
        r.size = (r.reads + notes * 2 * 4 + 63) & ~63;
        this.record = r;
        this.notes = notes;
    }
    /** The loop, read again. */
    find() {
        const { text, start } = this.hook;
        let found = null;
        visit(new Reader(text).fn().body, (x) => { if (found === null && (x.k === 'while' || x.k === 'for') && x.s === start) found = x; return found === null; });
        return found ?? no('the loop');
    }
    read(name) { return new Reader(this.parts.texts.get(name)).fn(); }
    /** A function the loop calls is wanted in the module. */
    need(name) { if (this.plan.callees.has(name)) this.wanted.add(name); }

    importOf(what) {
        if (what.math) return { key: 'math ' + what.math, from: 'math', name: what.math, params: [F64], results: [F64] };
        if (what.mod) return { name: 'mod', params: [F64, F64], results: [F64] };
        if (what.timer) return { name: 'timer', params: [], results: [F64] };
        if (what.random) return { name: what.random, params: [F64, F64], results: [F64] };
        return no('something of the work');
    }
    module(loop) {
        const wasm = (t) => (t === 'b' ? I32 : F64);
        const { hook, plan } = this;
        this.wanted = new Set();
        const unit = { key: hook.key, params: [['#record', 'b'], ['#chunk', 'b'], ['#epoch', 'b']], body: [loop], ret: null, retType: null, types: hook.types, loop: true };
        const chunk = new Chunk(this, hook.text, unit).write();
        const functions = [{ name: 'chunk', params: [I32, I32, I32], results: [], o: chunk.o, relocs: chunk.relocs, locals: chunk.locals, hints: chunk.hints, out: true }];
        for (const name of this.wanted) { // (it grows while it is gone through)
            const { fn, params, ret } = plan.callees.get(name);
            const text = this.parts.texts.get(name);
            const body = this.read(name).body.b;
            const last = body[body.length - 1];
            const back = fn.isValue && last?.k === 'return' ? body.pop().a : null;
            let piece;
            try {
                piece = new Apart(this, text, { key: name, params: params.map((t, i) => ['p' + i, t]), body, ret: back, retType: ret === 'b' ? 'b' : 'f', types: this.parts.typesOf(fn) }).write();
            } catch (err) {
                if (!(err instanceof Unsupported)) throw err;
                piece = { o: [0x00, 0x0b], relocs: [], locals: [], hints: [] };
            }
            functions.push({ name, params: params.map(wasm), results: ret === '' ? [] : [wasm(ret)], o: piece.o, relocs: piece.relocs, locals: piece.locals, hints: piece.hints });
        }
        for (const name of plan.helpers) functions.push({ name, ...plan.helper(name), results: [F64] });
        functions.push(this.claiming(), this.pages(), this.written(), this.reading(), this.writing(), this.adding(), this.unseen(), this.commit());
        const zero = [I32, 1, 0x41, 0, 0x0b];
        return assemble({ functions, importOf: (what) => this.importOf(what), shared: true, constants: ['base'], globals: [zero, zero, zero, zero, zero, zero, [F64, 1, 0x44, 0, 0, 0, 0, 0, 0, 0, 0, 0x0b], zero] });
    }
    /** Is there room for one more note? */
    room(p, next, end) { p.op(0x23, next, 0x23, end, 0x4f); p.openLikely(false, 0x40); p.i32(0); p.i32(1); p.load(0x36, 2, this.control + FULL * 4); p.op(0x00); p.close(); }
    small() { return new Piece(this.plan, '', { params: [], body: [], types: () => 0 }); }
    /**
     * $claim(table, number of the item) -> its place in the thread's copy. When its page is not there it gets a frame: the next one
     * that was not used in this chunk. (The thread's frames: see Threads.frames. What is in them of other chunks counts for nothing.)
     */
    claiming() {
        const p = this.small();
        p.nParams = 2;
        const [entry, frames, info, left, hand, at] = Array.from({ length: 6 }, () => p.fresh(I32));
        const { page, empty } = this;
        const bytes = 4 + page; // of a frame, as a power of 2
        p.get(0); p.get(1); p.i32(page); p.op(0x76); p.i32(3); p.op(0x74, 0x6a); p.set(entry);
        p.op(0x23, BASE); p.load(0x28, 2, this.own.frames); p.set(frames);
        p.get(entry); p.load(0x28, 2, 0); p.tee(at); p.i32(empty); p.op(0x46); p.open(0x04, 0x40);
        p.get(frames); p.load(0x28, 2, 4); p.set(left);
        p.get(frames); p.load(0x28, 2, 0); p.set(hand);
        p.open(0x03, 0x40, null, 'next');
        // (one frame on)
        p.get(hand); p.i32(1); p.op(0x6a); p.tee(hand); p.get(frames); p.load(0x28, 2, 4); p.op(0x4f); p.open(0x04, 0x40); p.i32(0); p.set(hand); p.close();
        p.get(left); p.op(0x45); p.open(0x04, 0x40); p.i32(0); p.i32(2); p.load(0x36, 2, this.control + FULL * 4); p.op(0x00); p.close();
        p.get(left); p.i32(1); p.op(0x6b); p.set(left);
        p.get(frames); p.i32(16); p.op(0x6a); p.get(hand); p.i32(3); p.op(0x74, 0x6a); p.tee(info);
        p.load(0x28, 2, 4); p.op(0x23, EPOCH, 0x46); p.jump((b) => b.k === 'next', 0x0d);
        p.close();
        p.get(frames); p.get(hand); p.load(0x36, 2, 0);
        // the page that was there is not there any more
        p.get(info); p.load(0x28, 2, 0); p.open(0x04, 0x40); p.get(info); p.load(0x28, 2, 0); p.i32(empty); p.load(0x36, 2, 0); p.close();
        p.get(info); p.get(entry); p.load(0x36, 2, 0);
        p.get(entry); p.get(frames); p.load(0x28, 2, 8); p.get(hand); p.i32(bytes); p.op(0x74, 0x6a); p.tee(at); p.load(0x36, 2, 0);
        p.close();
        // it was used in this chunk
        p.get(frames); p.i32(16); p.op(0x6a); p.get(at); p.get(frames); p.load(0x28, 2, 8); p.op(0x6b); p.i32(bytes); p.op(0x76); p.i32(3); p.op(0x74, 0x6a); p.op(0x23, EPOCH); p.load(0x36, 2, 4);
        p.get(at); p.get(1); p.i32(2 ** page - 1); p.op(0x71); p.i32(4); p.op(0x74, 0x6a, 0x0b);
        return { name: '$claim', params: [I32, I32], results: [I32], o: p.o, relocs: [], locals: p.locals, hints: [] };
    }
    /** $page(entry, number of the item, item, writer of its page) -> the item: its page is not (known to be) as everybody sees it */
    pages() {
        const p = this.small();
        p.nParams = 4;
        const s = p.fresh(I32);
        const state = p.fresh(I32);
        p.get(0); p.load(0x28, 2, 4); p.set(state);
        // written to in this chunk: is it this item?
        p.get(state); p.op(0x23, EPOCH); p.i32(1); p.op(0x6a, 0x46);
        p.get(state); p.i32(0); p.op(0x23, EPOCH, 0x6b, 0x46, 0x72);
        p.open(0x04, 0x40);
        p.get(0); p.load(0x28, 2, 0); p.get(1); p.i32(2 ** this.page - 1); p.op(0x71); p.i32(4); p.op(0x74, 0x6a); p.tee(s);
        p.load(0x28, 2, 8); p.op(0x23, EPOCH, 0x4b); p.open(0x04, 0x40); p.get(s); p.load(0x2b, 3, 0); p.op(0x0f); p.close();
        p.close();
        // noted before?
        p.get(state); p.i32(0); p.op(0x23, EPOCH, 0x6b, 0x47); p.open(0x04, 0x40);
        this.room(p, READ, READ_END);
        p.op(0x23, READ); p.get(3); p.load(0x36, 2, 0);
        p.op(0x23, READ); p.i32(4); p.op(0x6a, 0x24, READ);
        p.get(0);
        p.i32(0); p.op(0x23, EPOCH, 0x6b); p.op(0x23, EPOCH); p.get(state); p.op(0x23, EPOCH); p.i32(1); p.op(0x6a, 0x46, 0x1b); // written to: -E, else E
        p.load(0x36, 2, 4);
        p.close();
        p.get(2); p.load(0x2b, 3, 0); p.op(0x0b);
        return { name: '$page', params: [I32, I32, I32, I32], results: [F64], o: p.o, relocs: [], locals: p.locals, hints: [] };
    }
    /** $written(entry): this chunk has written to the page */
    written() {
        const p = this.small();
        p.nParams = 1;
        const state = p.fresh(I32);
        p.get(0); p.load(0x28, 2, 4); p.set(state);
        p.get(0);
        p.i32(0); p.op(0x23, EPOCH, 0x6b);
        p.op(0x23, EPOCH); p.i32(1); p.op(0x6a);
        p.get(state); p.op(0x23, EPOCH, 0x46); p.get(state); p.i32(0); p.op(0x23, EPOCH, 0x6b, 0x46, 0x72, 0x1b);
        p.load(0x36, 2, 4); p.op(0x0b);
        return { name: '$written', params: [I32], results: [], o: p.o, relocs: [], locals: p.locals, hints: [] };
    }
    /** $read(slot, item, writer): an item is read for the first time in this chunk */
    reading() {
        const p = this.small();
        p.nParams = 3;
        p.get(0); p.get(1); p.load(0x2b, 3, 0); p.load(0x39, 3, 0);
        p.get(0); p.op(0x23, EPOCH); p.load(0x36, 2, 8);
        this.room(p, READ, READ_END);
        p.op(0x23, READ); p.get(2); p.load(0x36, 2, 0);
        p.op(0x23, READ); p.i32(4); p.op(0x6a, 0x24, READ);
        p.get(0); p.load(0x2b, 3, 0); p.op(0x0b);
        return { name: '$read', params: [I32, I32, I32], results: [F64], o: p.o, relocs: [], locals: [], hints: [] };
    }
    /** $write(slot, item, writer): an item is written for the first time in this chunk */
    writing() {
        const p = this.small();
        p.nParams = 3;
        p.get(0); p.op(0x23, EPOCH); p.i32(1); p.op(0x6a); p.load(0x36, 2, 8);
        this.room(p, WRITE, WRITE_END);
        for (const [i, offset] of [[1, 0], [2, 4], [0, 8]]) { p.op(0x23, WRITE); p.get(i); p.load(0x36, 2, offset); }
        p.op(0x23, WRITE); p.i32(16); p.op(0x6a, 0x24, WRITE, 0x0b);
        return { name: '$write', params: [I32, I32, I32], results: [], o: p.o, relocs: [], locals: [], hints: [] };
    }
    /** $add(variable, value): the value is to be added to the variable */
    adding() {
        const p = this.small();
        p.nParams = 2;
        this.room(p, WRITE, WRITE_END);
        p.op(0x23, WRITE); p.get(0); p.load(0x36, 2, 0);
        p.op(0x23, WRITE); p.i32(-1); p.load(0x36, 2, 4);
        p.op(0x23, WRITE); p.get(1); p.load(0x39, 3, 8);
        p.op(0x23, WRITE); p.i32(16); p.op(0x6a, 0x24, WRITE, 0x0b);
        return { name: '$add', params: [I32, F64], results: [], o: p.o, relocs: [], locals: [], hints: p.hints };
    }
    /** $unseen(slot, item): an item of a list of marks was not written in this chunk, and is not the mark */
    unseen() {
        const p = this.small();
        p.nParams = 2;
        p.get(0); p.op(0x23, EPOCH); p.load(0x36, 2, 8);
        this.room(p, READ, READ_END);
        p.op(0x23, READ); p.get(1); p.i32(-1); p.op(0x73); p.load(0x36, 2, 0);
        p.op(0x23, READ); p.i32(4); p.op(0x6a, 0x24, READ, 0x0b);
        return { name: '$unseen', params: [I32, I32], results: [], o: p.o, relocs: [], locals: [], hints: [] };
    }
    /**
     * commit(record, chunk, mark, further) -> 1, or 0 when it read something that a chunk before it wrote after that.
     * mark: the largest that no mark of the chunk is; further: how much larger than the chunk thought they all are.
     */
    commit() {
        const p = this.small();
        p.nParams = 4;
        const at = p.fresh(I32);
        const end = p.fresh(I32);
        const it = p.fresh(I32);
        const each = (from, count, shift, f) => {
            p.get(0); p.i32(from); p.op(0x6a); p.tee(at);
            p.get(0); p.load(0x28, 2, count); p.i32(shift); p.op(0x74, 0x6a); p.set(end);
            p.open(0x02, 0x40, null, 'all');
            p.open(0x03, 0x40, null, 'one');
            p.get(at); p.get(end); p.op(0x4f); p.jump((b) => b.k === 'all', 0x0d);
            f();
            p.get(at); p.i32(1 << shift); p.op(0x6a); p.set(at);
            p.jump((b) => b.k === 'one');
            p.close();
            p.close();
        };
        each(this.record.reads, READS, 2, () => {
            p.get(at); p.load(0x28, 2, 0); p.tee(it);
            if (this.mark) {
                // a mark from before the chunk: it is another one than those of the chunk when it is not larger than that
                p.i32(0); p.op(0x48); p.open(0x04, 0x40);
                p.get(it); p.i32(-1); p.op(0x73); p.load(0x2b, 3, 0); p.get(2); p.op(0x64); p.open(0x04, 0x40); p.i32(0); p.op(0x0f); p.close();
                p.otherwise();
                p.get(it);
            }
            p.load(0x28, 2, 0);
            p.get(0); p.load(0x28, 2, HORIZON);
            p.op(0x4a); p.open(0x04, 0x40); p.i32(0); p.op(0x0f); p.close();
            if (this.mark) p.close();
        });
        each(this.record.writes, WRITES, 4, () => {
            if (this.sums.size) {
                p.get(at); p.load(0x28, 2, 4); p.i32(-1); p.op(0x46); p.open(0x04, 0x40);
                p.get(at); p.load(0x28, 2, 0); p.get(at); p.load(0x28, 2, 0); p.load(0x2b, 3, 0); p.get(at); p.load(0x2b, 3, 8); p.op(0xa0); p.load(0x39, 3, 0);
                p.otherwise();
            }
            if (this.mark) {
                p.get(at); p.load(0x28, 2, 4); p.op(0x45); p.open(0x04, 0x40);
                p.get(at); p.load(0x28, 2, 0); p.get(at); p.load(0x2b, 3, 8); p.get(3); p.op(0xa0); p.load(0x39, 3, 0);
                p.otherwise();
            }
            p.get(at); p.load(0x28, 2, 0); p.get(at); p.load(0x2b, 3, 8); p.load(0x39, 3, 0);
            p.get(at); p.load(0x28, 2, 4); p.get(1); p.load(0x36, 2, 0);
            if (this.mark) p.close();
            if (this.sums.size) p.close();
        });
        p.i32(1);
        p.op(0x0b);
        return { name: 'commit', params: [I32, I32, F64, F64], results: [I32], o: p.o, relocs: [], locals: p.locals, hints: [], out: true };
    }

    /**
     * The module with `ahead` in it, for these variables (their places); null: there is nothing in the loop that can be told ahead.
     */
    foresight(places) {
        const { hook } = this;
        const loop = this.find();
        const globalAt = [...this.globals.keys()];
        const wanted = new Set(places.map((i) => (i < hook.vars.length ? hook.vars[i].name : 'g' + globalAt[i - hook.vars.length])));
        const written = new Set();
        visit(loop, (x) => { const n = nameOf(x); if (n) written.add(n); return true; });
        for (const g of globalAt) written.add('g' + g);
        // an expression that is quick to work out, from things that are known
        const plain = (node) => {
            let good = true;
            visit(node, (x) => {
                if (x.k === 'str' || x.k === 'yield' || x.k === 'other') good = false;
                if (x.k === 'id' && x.n !== 'e' && this.hook.alias.has(x.n)) good = false;
                if (x.k === 'id' && /^L\d+$/.test(x.n) && (this.lists.has(Number(x.n.slice(1))) || !this.parts.lists.has(Number(x.n.slice(1))))) good = false;
                if (x.k === 'set' && !(x.l.k === 'id' && /^t\d+$/.test(x.l.n))) good = false;
                if (x.k === 'call' && !(x.f.k === 'of' && x.f.a.k === 'id' && x.f.a.n === 'Math') && !(x.f.k === 'id' && /^h_(?:num|cv|sin|cos|tan)$/.test(x.f.n))) good = false;
                return good;
            });
            return good;
        };
        const uses = (node) => visit(node, (x) => { if (x.k === 'id' && written.has(x.n)) wanted.add(x.n); return true; });
        const block = (b, n) => ({ k: 'block', b, s: n.s, e: n.e });
        const dropped = new Set(); // variables some of whose values are left out
        const prune = (n) => {
            if (n === null) return null;
            switch (n.k) {
                case 'block': { const b = n.b.map(prune).filter(Boolean); return b.length ? block(b, n) : null; }
                case 'label': { const a = prune(n.a); return a && { ...n, a }; }
                case 'let': return n.d.every(([, init]) => init === null || plain(init)) ? (n.d.forEach(([name, init]) => { if (init) uses(init); written.add(name); }), n) : null;
                case 'break': case 'continue': return n;
                case 'expr': {
                    const parts = n.a.k === 'seq' ? n.a.a : [n.a];
                    const keep = [];
                    for (const x of parts) {
                        const name = nameOf(x);
                        if (name === null) { if (x.k === 'set' && plain(x.r)) keep.push(x); continue; } // (a temporary)
                        if (!wanted.has(name)) continue;
                        if (x.k === 'set' && !plain(x.r)) { dropped.add(name); continue; }
                        if (x.k === 'set') uses(x.r);
                        keep.push(x);
                    }
                    if (!keep.some((x) => nameOf(x) !== null)) return null;
                    return { ...n, a: keep.length === 1 ? keep[0] : { ...n.a, k: 'seq', a: keep } };
                }
                case 'if': {
                    if (this.small().isGuard(n)) return null;
                    const a = prune(n.a);
                    const b = prune(n.b);
                    if (a === null && b === null) return null;
                    if (!plain(n.c)) { visit(n, (x) => { const v = nameOf(x); if (v) dropped.add(v); return true; }); return null; }
                    uses(n.c);
                    return { ...n, a: a ?? block([], n), b };
                }
                case 'while': case 'for': {
                    const b = prune(n.b);
                    if (b === null || (n.c && !plain(n.c)) || (n.u && !plain(n.u) && nameOf(n.u) === null)) return null;
                    if (n.c) uses(n.c);
                    if (n.u) uses(n.u);
                    let blind = false;
                    if (n.c) visit(n.c, (x) => { if (x.k === 'id' && dropped.has(x.n)) blind = true; return true; });
                    return blind ? null : { ...n, b };
                }
                default: return null;
            }
        };
        const cond = loop.c !== null && plain(loop.c);
        let body = null;
        for (let size = -1; size !== wanted.size;) {
            size = wanted.size;
            if (cond) uses(loop.c);
            if (loop.u) { const n = nameOf(loop.u); if (n) wanted.add(n); }
            body = prune(loop.b);
        }
        let blind = false;
        if (cond) visit(loop.c, (x) => { if (x.k === 'id' && dropped.has(x.n)) blind = true; return true; });
        const slim = { ...loop, c: cond && !blind ? loop.c : null, b: body ?? block([], loop) };
        if (body === null && !loop.u) return null;
        forget(slim);
        this.plan.helpers.clear();
        const unit = { key: hook.key, params: [['#vars', 'b'], ['#rounds', 'b']], body: [slim], ret: null, retType: null, types: hook.types, loop: true };
        let piece;
        try { piece = new Ahead(this, hook.text, unit).write(); } catch (err) { if (err instanceof Unsupported) return null; throw err; }
        const functions = [{ name: 'ahead', params: [I32, I32], results: [I32], o: piece.o, relocs: piece.relocs, locals: piece.locals, hints: piece.hints, out: true }];
        for (const name of this.plan.helpers) functions.push({ name, ...this.plan.helper(name), results: [F64] });
        return assemble({ functions, importOf: (what) => this.importOf(what), shared: true, globals: [] });
    }
}

/* ------------------------------------------------------------------- what a thread does --- */

/**
 * Runs chunks. The workers get this function as text, so it may not use anything from outside of it.
 * @param memory   the WebAssembly.Memory
 * @param control  the control block's place (in integers)
 * @param me       the number of the thread (0: the main one)
 * @param N        the constants above
 * @param jitter   for the tests: every chunk is held up for so many ms at most, at random
 */
function runner(memory, control, me, N, jitter = 0) {
    let I = new Int32Array(memory.buffer);
    let D = new Float64Array(memory.buffer);
    const works = new Map();
    let epoch = 0;
    const timer = () => {
        const at = (control + N.CLOCK) >> 1;
        return D[at] === 1 ? Math.max((performance.now() + (performance.timeOrigin - D[at + 1]) - D[at + 2]) / 1000, 0) : D[at + 2];
    };
    // (the same as in helpers.js)
    const randInt = (a, b) => { const lo = a < b ? a : b; const hi = a < b ? b : a; return Math.floor(Math.random() * (hi - lo + 1) + lo); };
    const randB = (a, b) => {
        const lo = Math.min(a, b);
        const hi = Math.max(a, b);
        return /\d+\.\d+$/.test(a) || /\d+\.\d+$/.test(b) ? Number((Math.random() * (hi - lo) + lo).toFixed(2)) : Math.floor(Math.random() * (hi - lo + 1) + lo);
    };
    const js = { memory, mod: (a, b) => a % b, timer, randInt, randB };
    const self = {
        add(id, module, base) { const e = new WebAssembly.Instance(module, { js: { ...js, base: base }, math: Math }).exports; works.set(id, e); return e; },
        drop(id) { works.delete(id); },
        /** Takes the next chunk that nobody has; 0: there is none. */
        claim() {
            for (;;) {
                const n = Atomics.load(I, control + N.NEXT);
                if (n > Atomics.load(I, control + N.LIMIT)) return 0;
                if (Atomics.compareExchange(I, control + N.NEXT, n, n + 1) === n) return n;
            }
        },
        run(c) {
            const at = control + N.TABLE + (c % N.RING) * 2;
            const record = I[at];
            if (record + 64 > I.length * 4 || I.buffer.byteLength !== memory.buffer.byteLength) { I = new Int32Array(memory.buffer); D = new Float64Array(memory.buffer); }
            let status = 3;
            if (Atomics.load(I, control + N.CANCEL) < c) {
                I[(record + N.HORIZON) >> 2] = Atomics.load(I, control + N.COMMITTED);
                epoch += 2;
                if (jitter > 0) { const until = performance.now() + Math.random() * jitter; while (performance.now() < until); }
                const t = performance.now();
                try { works.get(I[at + 1]).chunk(record, c, epoch); status = 2; } catch (err) { self.error = err; /* something a thread cannot do, or nobody wants it any more */ }
                D[(record + N.TOOK) >> 3] = performance.now() - t;
            }
            Atomics.store(I, record >> 2, status);
            Atomics.add(I, control + N.DONE, 1);
        },
        /** Works until there is a message (its number is not `mail` any more). */
        serve(mail) {
            for (;;) {
                const wake = Atomics.load(I, control + N.WAKE);
                const aside = Atomics.load(I, control + N.ASIDE);
                if (Atomics.load(I, control + N.MAIL) !== mail) return;
                if (me > Atomics.load(I, control + N.CROWD)) { Atomics.wait(I, control + N.ASIDE, aside); continue; }
                const c = self.claim();
                if (c > 0) { self.run(c); continue; }
                // the next one is often there in a moment, and waking up takes longer than looking
                const until = performance.now() + 0.05;
                while (Atomics.load(I, control + N.WAKE) === wake && performance.now() < until);
                if (Atomics.load(I, control + N.WAKE) !== wake) continue;
                Atomics.add(I, control + N.SLEEP, 1);
                Atomics.wait(I, control + N.WAKE, wake);
                Atomics.sub(I, control + N.SLEEP, 1);
            }
        },
        answer() { Atomics.add(I, control + N.READY, 1); },
    };
    return self;
}
const NAMES = { LIMIT, NEXT, CANCEL, COMMITTED, DONE, WAKE, SLEEP, CROWD, ASIDE, MAIL, READY, CLOCK, TABLE, RING, HORIZON, TOOK };

/** The program of a worker. scope: { post, listen } */
function worker(runner, N, listen) {
    let run = null;
    listen((m) => {
        if (m.memory) run = runner(m.memory, m.control, m.me, N, m.jitter);
        else if (m.module) run.add(m.id, m.module, m.base);
        else if (m.drop) run.drop(m.drop);
        run.answer();
        run.serve(m.mail);
    });
}
const program = (listen) => `(${worker})(${runner}, ${JSON.stringify(NAMES)}, ${listen});`;

/** The workers. They are kept when another work is opened, or the same one again. */
export class Pool {
    /** @param make  (program for a browser's worker, for one of Node) -> something with postMessage and terminate */
    constructor(count, make = null) {
        this.count = count;
        this.sizes = { most: 1 << 16, page: 8, frames: 256, wide: 20 }; // see Threads.table: a list of more items is long; items on a page, places for the numbers of the chunks (as powers of 2)
        this.patience = 60; // ms the page waits for a thread, at least, before it does the work itself
        this.eager = false; // for the tests: every loop is run on all threads, whether it is worth it or not
        make ??= () => {
            const url = URL.createObjectURL(new Blob([program('(f) => { onmessage = (e) => f(e.data); }')], { type: 'text/javascript' }));
            const w = new Worker(url, { name: 'Entry accelerator' });
            w.addEventListener('error', () => { this.broken = true; });
            setTimeout(() => URL.revokeObjectURL(url), 10000);
            return w;
        };
        this.make = () => make(program("(f) => { require('node:worker_threads').parentPort.on('message', f); }"));
        this.broken = false; // no use any more: the page may not have workers, or one of them failed
        this.workers = [];
        this.owner = null; // the Threads whose memory the workers wait in
    }
    /** The workers are made when a work first has something for them to do. */
    start() {
        if (this.workers.length || this.broken) return;
        try { for (let i = 0; i < this.count; i++) this.workers.push(this.make()); } catch { this.close(); }
    }
    post(message) { this.workers.forEach((w, i) => w.postMessage(message(i + 1))); }
    close() { for (const w of this.workers) w.terminate(); this.workers = []; this.broken = true; }
}
/** How many threads a computer with so many is best used with, the main one included (measured: more than 12 gain nothing). */
export const goodCount = (cores) => (cores <= 4 ? cores : Math.min(12, Math.round(cores * 0.75)));

/* ------------------------------------------------------------------- the main thread --- */

/** What a loop is worth looking at for. */
const LEAST_SHARE = 0.12; // of the time of a frame
const LEAST_ENTRY = 0.2; // ms from the loop's beginning to its end
const LEAST_TICK = 2.5; // ms: a frame shorter than this is well as it is
const CHUNK_TIME = 0.12; // ms a chunk should take
const middle = (list) => { const s = [...list].sort((a, b) => a - b); const h = s.length >> 1; return s.length & 1 ? s[h] : (s[h - 1] + s[h]) / 2; };
const LEAST_GAIN = 0.04; // of a frame
const MOST_BYTES = 500 * 1048576; // for the threads' own copies of the lists
const NEVER = 0x3fffffff;

export class Threads {
    /**
     * @param vm    the Vm, whose module was made with hooks (compiler option `threads`)
     * @param pool  the Pool
     */
    constructor(vm, pool) {
        this.vm = vm;
        this.pool = pool;
        this.mem = vm.mem;
        this.plan = vm.module.plan;
        this.count = pool.count + 1;
        this.random = vm.random === Math.random;
        const at = this.mem.allocate(CONTROL / 2 + 8);
        this.control = at >> 2;
        this.controlAt = at;
        this.look();
        Atomics.store(this.I, this.control + NEXT, 1);
        this.crowd = this.count; // how many threads may be at work: see spare
        Atomics.store(this.I, this.control + CROWD, this.crowd);
        this.runner = runner(this.mem.memory, this.control, 0, NAMES);
        this.mail = 0;
        this.answers = 0;
        this.joined = false; // the workers have the memory
        if (pool.eager) this.join();
        const now = performance.now();
        this.loops = [...this.plan.hooks.values()].map((hook) => ({ hook, id: hook.id, cell: hook.at >> 2, phase: 'watch', armed: 0, step: 64, at: now, entries: 0, seen: 0,
            each: 0, rounds: 0, spent: 0, lengths: 0, code: null, bad: 0, until: 0, regions: 0 }));
        this.byId = new Map(this.loops.map((L) => [L.id, L]));
        for (const L of this.loops) this.arm(L, L.step);
        this.tables = new Map(); // list -> the threads' own copies of it
        this.taken = 0; // bytes for these
        this.paging = null; // see frames
        this.trial = null; // the loop whose module is being handed out
        this.checked = now;
        this.idle = 0; // how often there was nothing to hand out
        this.off = false;
        this.stats = { regions: 0, chunks: 0, conflicts: 0, wrong: 0, aborted: 0, crowded: 0, late: 0 };
    }
    /** The workers come to this work. (They are made, or leave the one they are at.) */
    join() {
        const { pool } = this;
        this.joined = true;
        if (pool.owner !== this) pool.owner?.retire();
        pool.start();
        if (pool.broken) { this.stop(); return; }
        pool.owner = this;
        this.send((me) => ({ memory: this.mem.memory, control: this.control, me, jitter: pool.eager ? 0.03 : 0 }));
    }
    /** How many threads are at work now (1: only the page's own). */
    get active() { return !this.off && this.loops.some((L) => L.phase === 'run') ? this.crowd : 1; }
    /**
     * Something else needs the computer (the browser makes a large shader): two thirds of the threads stand aside until that is over.
     * With all 12 of them at work it took 84 s, with 5 56 s, with 3 49 s, with none 38 s.
     */
    spare(on) {
        const crowd = on && this.count > 3 ? this.pool.spared ?? Math.max(2, Math.round(this.count / 3)) : this.count;
        if (crowd === this.crowd || this.off) return;
        this.crowd = crowd;
        Atomics.store(this.I, this.control + CROWD, crowd - 1); // (the page's own thread is one of them)
        this.call();
    }
    /** To those who stand aside: look again. */
    call() { Atomics.add(this.I, this.control + ASIDE, 1); Atomics.notify(this.I, this.control + ASIDE); }
    look() { this.I = new Int32Array(this.mem.memory.buffer); this.F = new Float64Array(this.mem.memory.buffer); }
    send(message) {
        this.mail++;
        this.pool.post((me) => ({ ...message(me), mail: this.mail }));
        this.answers += this.pool.count;
        Atomics.store(this.I, this.control + MAIL, this.mail);
        this.wake(true);
    }
    /** The workers leave this work. */
    retire() {
        const { I, control } = this;
        this.stop();
        Atomics.store(I, control + CANCEL, Atomics.load(I, control + LIMIT));
        Atomics.add(I, control + MAIL, 1);
        this.wake(true);
        if (this.pool.owner === this) this.pool.owner = null;
    }
    wake(all) {
        const { I, control } = this;
        Atomics.add(I, control + WAKE, 1);
        if (all || Atomics.load(I, control + SLEEP) > 0) Atomics.notify(I, control + WAKE, all ? Infinity : 1);
        if (all) this.call();
    }
    get answered() { return Atomics.load(this.I, this.control + READY) === this.answers; }
    /** Whether no thread is at a chunk any more. */
    get quiet() { return Atomics.load(this.I, this.control + DONE) === Atomics.load(this.I, this.control + LIMIT); }

    /** par is called at the L's round after next `rounds`. */
    arm(L, rounds) { L.armed = rounds; this.I[L.cell] = rounds; }

    /* -------------- finding the loops -------------- */

    /** Called by the module at the beginning of a round (its variables are in the memory). Gives 1 when it did some rounds. */
    enter(id) {
        const L = this.byId.get(id);
        if (this.I.buffer.byteLength !== this.mem.memory.buffer.byteLength) this.look();
        if (this.off) { this.arm(L, NEVER); return 0; }
        const now = performance.now();
        if (this.pool.eager) return this.enterEagerly(L, now);
        if (L.phase === 'run' && now >= L.until) return this.run(L, now);
        try {
            this.watch(L, now);
            if (now - this.checked > 12 && now - this.vm.frameStart > 12) this.consider(now, now - this.checked); // (in the middle of a long frame)
        } catch (err) { this.fail(err); }
        return 0;
    }
    /** Something is wrong here: the work goes on without the threads. */
    fail(err) {
        this.error ??= err;
        this.stop();
        console.warn('[엔트리 가속기] 스레드를 쓰지 않습니다:', err);
    }
    enterEagerly(L, now) {
        const settle = () => { while (!this.answered || !this.quiet) { const c = this.runner.claim(); if (c > 0) this.runner.run(c); } };
        if (L.until === Infinity) { this.arm(L, NEVER); return 0; }
        if (L.shut || !L.code) {
            settle();
            if (L.shut) { L.shut = false; this.clear(L); }
            try { this.build(L); } catch (err) { if (!(err instanceof Unsupported)) throw err; L.until = Infinity; this.arm(L, NEVER); return 0; }
            Object.assign(L, { phase: 'run', until: 0, won: 0, cost: 0, regions: 0, next1: Infinity });
        }
        settle();
        L.length = 1 + ((this.seed = ((this.seed ?? 1) * 48271) % 2147483647) % 97);
        const r = this.run(L, now);
        if (L.until !== Infinity) { L.until = 0; L.phase = 'run'; this.arm(L, 1 + this.seed % 3); }
        return r;
    }
    /** How long a round takes: from one call to the next, when the loop was not left in between. */
    watch(L, now) {
        const entry = this.I[L.cell + 1];
        const took = now - L.at;
        L.rounds += L.armed;
        if (entry === L.seen) {
            const each = took / L.armed;
            L.each = L.each ? L.each * 0.7 + each * 0.3 : each;
            if (took < 0.3) L.step = Math.min(L.step * 2, 1 << 24);
            else if (took > 4) L.step = Math.max(L.step >> 1, 1);
        } else if (L.step > 1) L.step = Math.max(L.step >> 1, 1);
        else L.step = -1; // (hardly ever two rounds: it is looked at now and then)
        L.seen = entry;
        L.at = now;
        const next = L.step > 0 ? L.step : ((L.step = 1), 200);
        this.arm(L, next);
    }
    /** After every frame. */
    afterTick(ms) {
        if (this.off || this.pool.eager) return;
        try { this.ticked(ms); } catch (err) { this.fail(err); }
    }
    ticked(ms) {
        if (this.pool.broken) { this.stop(); return; }
        const now = performance.now();
        this.busy = (this.busy ?? 0) + ms;
        this.ticks = (this.ticks ?? 0) + 1;
        if (this.ticks >= 6 && this.busy > 12) {
            if (this.busy / this.ticks >= LEAST_TICK) this.consider(now, this.busy);
            else for (const L of this.loops) this.forgetCounts(L);
            this.busy = 0;
            this.ticks = 0;
        } else if (this.ticks >= 60) { this.busy = 0; this.ticks = 0; for (const L of this.loops) this.forgetCounts(L); }
    }
    forgetCounts(L) { L.rounds = 0; L.armed = this.I[L.cell]; L.entries = this.I[L.cell + 1]; }
    /** Looks where the time went (ms of it since the last look), and begins with the loop that promises most. */
    consider(now, ms) {
        this.checked = now;
        if (this.I.buffer.byteLength !== this.mem.memory.buffer.byteLength) this.look();
        if (this.trial) { this.handOut(this.trial, now); if (this.trial) return; }
        let best = null;
        let most = LEAST_GAIN;
        let last = null; // the last choice: see judge
        for (const L of this.loops) {
            const rounds = L.rounds + L.armed - this.I[L.cell];
            const entries = Math.max(this.I[L.cell + 1] - L.entries, 1);
            this.forgetCounts(L);
            if (L.phase === 'run' || !L.each || rounds <= 0) continue;
            const length = rounds / entries;
            const share = Math.min(rounds * L.each / ms, 1);
            L.length = length;
            L.share = share;
            if (now < L.until || share < LEAST_SHARE || length * L.each < LEAST_ENTRY || length < 2) continue;
            // On n threads it takes an n-th of the time and, at the end, the longest round, which is waited for: say two common ones.
            const gain = share * (1 - 1 / this.count - 2 / length);
            if (L.weak) { if (gain > LEAST_GAIN) last = L; } else if (gain > most * 1.02) { most = gain; best = L; }
        }
        if (best) this.idle = 0;
        else if (last && !this.loops.some((L) => L.phase === 'run') && ++this.idle > 8) { best = last; this.idle = 0; }
        if (best) this.begin(best, now);
    }
    begin(L, now) {
        if (!this.joined) { this.join(); return; }
        if (!this.answered || !this.quiet) return; // (the workers are not up yet)
        if (L.shut) { L.shut = false; this.clear(L); }
        if (L.code) { this.trial = L; this.handOut(L, now); return; }
        try { this.build(L); } catch (err) {
            if (!(err instanceof Unsupported) && !(err instanceof RangeError)) throw err;
            this.leave(L, now, Infinity);
            return;
        }
        L.phase = 'wait';
        this.trial = L;
        this.handOut(L, now);
    }
    /** The modules of a loop, and the room for its chunks. */
    build(L) {
        const code = L.code = new LoopCode(this.plan, L.hook, this.mem, { control: this.controlAt, threads: this.count, random: this.random, notes: L.notes ??= 8192, sums: L.sums ??= new Set(), tables: (l) => this.table(l), page: this.pool.sizes.page, empty: this.frames(1).empty, coarse: L.coarse === true });
        const module = new WebAssembly.Module(code.bytes);
        L.exports = this.runner.add(L.id, module, code.base);
        const take = (floats) => { const at = this.mem.allocate(floats); code.kept.push([at, floats]); return at; };
        L.window = Math.min(this.count * 3, RING - 1);
        L.records = take((L.window + 1) * code.record.size / 8);
        L.state = code.state >> 3;
        L.next = take(code.count + 1); // and where the next one begins
        L.globals = [...code.globals.keys()];
        L.foresight = null;
        L.each2 = 0;
        this.look();
        this.send((me) => ({ id: L.id, module, base: code.base + me * code.stride }));
    }
    /** Its modules and its room are given back. */
    clear(L) {
        if (!L.code) return;
        const { code } = L;
        const { mem } = this;
        for (const [at, floats] of code.kept) mem.release(at, floats);
        this.runner.drop(L.id);
        this.send(() => ({ drop: L.id }));
        L.code = L.exports = L.ahead = L.foresight = null;
    }
    /**
     * The threads' own copies of a list, for all loops together: a place (16 bytes) for every item, or, of a long list, a table that says
     * where its pages are; and for every item (or 2 ** wide of them) the number of the chunk that wrote it last. Made anew when the list has grown.
     */
    table(l) {
        const { mem, tables, count } = this;
        const { most, page, wide: widest } = this.pool.sizes;
        const room = mem.I[mem.heads + l * 4 + 2];
        const had = tables.get(l) ?? null;
        const paged = room > most || had?.paged === true;
        const writers = Math.min(room, 2 ** widest);
        const floats = paged ? (room >> page) + 1 : room * 2; // of a thread
        if (had !== null && had.paged === paged && had.floats >= floats && had.writers >= writers) return had;
        const cost = (floats * count) * 8 + writers * 4;
        this.drop(l);
        if (this.taken + cost > MOST_BYTES) no('that much memory');
        const { empty } = this.frames(1);
        const t = { floats, paged, writers, wide: room > 2 ** widest ? widest : 0, cost, at: mem.allocate((writers + 1) >> 1), places: [] };
        for (let i = 0; i < count; i++) t.places.push(mem.allocate(floats));
        if (paged) for (const at of t.places) for (let i = 0; i < floats; i++) mem.I[(at >> 2) + i * 2] = empty;
        this.taken += cost;
        tables.set(l, t);
        this.look();
        return t;
    }
    drop(l) {
        const t = this.tables.get(l);
        if (!t) return;
        // (its pages are in the frames no more)
        if (t.paged) for (const { at, count } of this.paging.each) for (let i = 0; i < count; i++) { const e = (at >> 2) + 4 + i * 2; if (t.places.some((p) => this.mem.I[e] >= p && this.mem.I[e] < p + t.floats * 8)) this.mem.I[e] = 0; }
        this.mem.release(t.at, (t.writers + 1) >> 1);
        for (const at of t.places) this.mem.release(at, t.floats);
        this.taken -= t.cost;
        this.tables.delete(l);
    }
    /**
     * The frames every thread has for pages of long lists: { empty: the empty page, each: where the threads' frames are }.
     * There: the frame given out last, how many, where the first is, 0; and for each { the place in the table that names it, the chunk that used it last }.
     */
    frames(more) {
        const { mem } = this;
        const { page, frames: least } = this.pool.sizes;
        const size = 2 << page; // floats of a frame
        const had = this.paging;
        if (had && more === 1) return had;
        const count = (had?.count ?? least) * more;
        const cost = count * (size + 1) * 8 * this.count;
        if (had) for (const [l, t] of this.tables) if (t.paged) this.drop(l);
        if (this.taken - (had?.cost ?? 0) + cost > MOST_BYTES) no('that much memory');
        if (had) for (const f of had.each) { mem.release(f.at, f.count + 2); mem.release(f.first, f.count * size); }
        const each = Array.from({ length: this.count }, () => ({ at: mem.allocate(count + 2), first: mem.allocate(count * size), count }));
        for (const f of each) { mem.I[(f.at >> 2) + 1] = count; mem.I[(f.at >> 2) + 2] = f.first; }
        this.taken += cost - (had?.cost ?? 0);
        this.paging = { count, cost, each, empty: had?.empty ?? mem.allocate(size) };
        this.look();
        return this.paging;
    }
    /** As soon as every worker has the module, the loop is run on all of them. */
    handOut(L, now) {
        if (!this.answered) {
            if (this.pool.broken) this.stop();
            return;
        }
        this.trial = null;
        L.phase = 'run';
        L.until = 0;
        L.won = 0;
        L.cost = 0;
        L.regions = 0;
        L.warm = false;
        L.since = now;
        L.next1 = 1; // (when a few rounds are to be done on one thread, to compare)
        L.sample = 0;
        L.alone1 = 0;
        this.arm(L, 1);
    }
    /** The loop stays on one thread, for a while or for good. */
    leave(L, now, seconds) {
        L.phase = 'watch';
        L.until = now + seconds * 1000;
        L.seen = -1;
        this.arm(L, seconds === Infinity ? NEVER : L.step = 64);
    }
    stop() { this.off = true; for (const L of this.loops) this.arm(L, NEVER); }

    /* -------------- running one -------------- */

    /** The lists may have grown since: tells the loop's code where the threads' own copies are now. False: it has to be made anew. */
    fit(L) {
        const { code } = L;
        const { mem } = this;
        let good = true;
        [...code.lists.keys()].forEach((l, j) => {
            const t = this.table(l);
            if (t.paged !== code.paged[j] || t.wide !== code.wide[j]) good = false;
            if (!good || t === code.tables[j]) return;
            code.tables[j] = t;
            mem.I[(code.writers >> 2) + j] = t.at;
            t.places.forEach((at, i) => { mem.I[((code.base + i * code.stride + code.own.slots) >> 2) + j] = at; });
        });
        if (good && code.paging !== this.paging) {
            code.paging = this.paging;
            this.paging.each.forEach((f, i) => { mem.I[(code.base + i * code.stride + code.own.frames) >> 2] = f.at; });
        }
        return good;
    }
    setClock() {
        const t = this.vm.timer;
        const at = (this.control + CLOCK) >> 1;
        const live = t.init && !t.paused && !this.vm.frameClock;
        this.F[at] = live ? 1 : 0;
        this.F[at + 1] = performance.timeOrigin;
        this.F[at + 2] = live ? t.start + t.pausedTime : this.vm.O.timerValue();
    }

    /** How many rounds a chunk is to have. */
    askFor(L, each) { return Math.max(1, Math.round(Math.min(CHUNK_TIME / each, (L.length || 1) / (this.count * 2.5), L.most ?? Infinity))); }
    /** The next rounds, about so many ms of them, are done on this thread alone and timed. */
    alone(L, ms) {
        L.sample = Math.max(1, Math.min(ms / (L.each2 || L.each || 0.001), (L.length || 1) / 8) | 0);
        L.sampleAt = performance.now();
        this.arm(L, L.sample);
    }
    /**
     * How much faster a round is when nothing has to be noted (ms alone, ms in a chunk): the one in the middle of
     * the last nine, for a thread that was put to sleep for a moment gives any number. It begins with a guess.
     */
    compare(L, alone, apart) {
        if (!L.compared) { L.compared = 0; L.ratios = [0.8]; }
        L.compared++;
        L.ratios.push(alone / Math.max(apart, 1e-6));
        if (L.ratios.length > 9) L.ratios.shift();
        L.ratio = Math.min(middle(L.ratios), 1);
    }
    /** The loop goes on from here on all threads. Gives 1 when some of its rounds were done. */
    run(L, begun) {
        const { vm, control, mem, stats, I: I0 } = this;
        // now and then a few rounds on this thread alone, to compare a chunk with
        const entry = I0[L.cell + 1];
        let stopAfter = Infinity; // chunks: then a few rounds are done alone
        if (L.sample > 0 && L.sampled === entry) {
            L.alone1 = (begun - L.sampleAt) / L.sample;
            if (L.before > 0) { this.compare(L, L.alone1, L.before); L.alone1 = 0; }
        } else {
            L.alone1 = 0;
            if (L.regions >= L.next1 && this.quiet) {
                const each = L.each2 || L.each || 0.001;
                L.next1 = L.regions + (L.regions < 4 ? 1 : L.last > 3 ? 4 : 12);
                L.sampled = entry;
                // The rounds of a loop are not alike (the sky, then the ground): those next to each other are compared, from anywhere in it.
                const chunks = (L.length || 1) / this.askFor(L, each);
                if (chunks > this.count + 5) stopAfter = this.count + 2 + Math.floor(Math.random() * (chunks - this.count - 4));
                else { this.alone(L, 0.06); return 0; }
            }
        }
        L.sample = 0;
        L.before = 0;
        if (!this.quiet) { this.arm(L, Math.max(1, Math.min(L.length ?? 1, 0.05 / (L.each || 1)) | 0)); return 0; }
        let fits;
        try { fits = this.fit(L); } catch (err) { if (!(err instanceof Unsupported) && !(err instanceof RangeError)) throw err; this.leave(L, begun, Infinity); return 0; }
        if (!fits) { L.shut = true; this.leave(L, begun, 0); return 0; }
        const { I, F } = this;
        const { code, exports, state, window } = L;
        const { record, count } = code;
        const locals = code.hook.vars.length;
        const frame = this.plan.hookState >> 3;
        for (let j = 0; j < locals; j++) F[state + j] = F[frame + j];
        for (let j = locals; j < count; j++) F[state + j] = F[L.globals[j - locals]];
        this.setClock();
        I[control + FULL] = 0;
        const mark = code.mark ? code.mark.place : -1;
        if (mark >= 0 && !(Number.isSafeInteger(F[state + mark] * 2) && F[state + mark] >= 1)) { this.arm(L, 2); return 0; } // (0 is no mark: see findMark)
        let head = Atomics.load(I, control + LIMIT) + 1;
        Atomics.store(I, control + COMMITTED, head - 1);
        let last = head - 1; // the last chunk given out
        const next = L.next >> 3;
        F.copyWithin(next, state, state + count);
        const place = (c) => L.records + (c % (window + 1)) * record.size;
        const each = L.each2 || L.each || 0.001;
        const asked = this.askFor(L, each);
        let more = true; // chunks are still to be given out
        let done = 0;
        let chunks = 0;
        let again = 0;
        let spent = 0; // in the chunks that were of use
        let ended = false;
        let why = '';
        const give = () => {
            const c = last + 1;
            const at = place(c);
            const s = at >> 2;
            I[s] = 1;
            I[s + (ASKED >> 2)] = asked;
            const t = control + TABLE + (c % RING) * 2;
            I[t] = at;
            I[t + 1] = L.id;
            F.copyWithin((at + record.start) >> 3, next, next + count);
            if (L.ahead) {
                let n = -1;
                try { n = L.ahead(L.next, asked); } catch { L.ahead = null; more = false; }
                if (n >= 0 && n < asked) more = false; // the loop ends in there
            }
            last = c;
            Atomics.store(I, control + LIMIT, c);
            this.wake(false);
        };
        // the first time: one chunk alone, to see which variables it takes over from the round before
        const alone = L.foresight === null;
        if (alone) { more = false; stopAfter = Infinity; give(); }
        const near = [0, 0, 0]; // ms a round took in the chunks before
        for (;;) {
            while (more && last - head + 1 < window && chunks + last - head + 1 < stopAfter) give();
            if (head > last) break;
            const at = place(head);
            const s = at >> 2;
            // wait for the oldest one: meanwhile take one oneself
            let waiting = 0;
            for (let spun = 0; Atomics.load(I, s) === 1; spun++) {
                const c = this.runner.claim();
                if (c > 0) { this.runner.run(c); continue; }
                // It may have begun with wrong values and never end, or its thread may have been put to sleep: this one does it then.
                if ((spun & 255) !== 255) continue;
                const t = performance.now();
                if (waiting === 0) waiting = t;
                else if (t - waiting > Math.max(this.pool.patience, 20 * asked * each)) { why = 'late'; break; }
            }
            if (why) break;
            if (Atomics.load(I, s) === 3) { why = I[control + FULL] === 1 ? 'full' : I[control + FULL] ? 'crowded' : 'aborted'; break; }
            // was the guess right, where it mattered?
            const from = (at + record.start) >> 3;
            const to = (at + record.end) >> 3;
            const flags = new Uint8Array(I.buffer, at + record.flags, count);
            let wrong = -1;
            for (let j = 0; j < count; j++) if (flags[j] & 2 && j !== mark && !Object.is(F[from + j], F[state + j])) { wrong = j; break; }
            const further = mark < 0 ? 0 : F[state + mark] - F[from + mark];
            // (a variable that was given a mark, but holds none now: it cannot be moved with the others)
            if (mark >= 0) for (const j of code.mark.copies) if (flags[j] & 1 && !(F[to + j] >= F[from + mark])) wrong = j;
            if (wrong >= 0 || exports.commit(at, head, mark < 0 ? 0 : F[state + mark] - I[s + (FIRST_USED >> 2)], further) === 0) {
                // everything from here on is thrown away, and given out anew
                if (wrong >= 0) { stats.wrong++; L.wrongAt = wrong; } else stats.conflicts++;
                again++;
                if (again > 3 + chunks / 4) { why = wrong >= 0 ? 'wrong' : 'conflict'; break; }
                Atomics.store(I, control + CANCEL, last);
                while (!this.quiet) { const c = this.runner.claim(); if (c > 0) this.runner.run(c); }
                Atomics.store(I, control + COMMITTED, last);
                head = last + 1;
                F.copyWithin(next, state, state + count);
                more = true;
                continue;
            }
            for (let j = 0; j < count; j++) if (flags[j] & 1) F[state + j] = F[to + j];
            if (further !== 0) for (const j of [mark, ...code.mark.copies]) if (flags[j] & 1) F[state + j] += further;
            chunks++;
            Atomics.store(I, control + COMMITTED, head);
            const n = I[s + (ROUNDS >> 2)];
            done += n;
            const took = F[(at + TOOK) >> 3];
            spent += took;
            // (not with the first ones: a thread that was asleep takes longer for these)
            if (n > 0 && L.alone1 > 0 && (chunks > this.count || I[s + (ENDED >> 2)])) {
                this.compare(L, L.alone1, took / n);
                L.alone1 = 0;
            }
            if (n > 0) near[chunks % 3] = took / n;
            if (n > 0) L.each2 = L.each2 ? L.each2 * 0.95 + took / n * 0.05 : took / n;
            if (alone) this.foresee(L, flags, from, to);
            head++;
            if (I[s + (ENDED >> 2)]) { ended = true; break; }
        }
        if (head <= last) { Atomics.store(I, control + CANCEL, last); }
        stats.chunks += chunks;
        // the loop goes on from where the chunks have got to
        if (done > 0 || ended) {
            for (let j = 0; j < locals; j++) F[frame + j] = F[state + j];
            for (let j = locals; j < count; j++) F[L.globals[j - locals]] = F[state + j];
        }
        const now = performance.now();
        L.regions++;
        stats.regions++;
        if (why === 'aborted') stats.aborted++;
        if (why === 'late') { stats.late++; L.bad++; if (!this.pool.eager) { this.leave(L, now, L.bad > 3 ? Infinity : 2 * 4 ** (L.bad - 1)); return done > 0 || ended ? 1 : 0; } }
        L.last = now - begun;
        try { this.judge(L, now, now - begun, done, ended, why, asked, alone, spent); } catch (err) { this.fail(err); }
        if (chunks >= stopAfter && !ended && !why && L.phase === 'run' && !L.shut && !this.off) {
            L.before = middle(near);
            this.alone(L, Math.max(0.06, Math.min(L.last * 0.3, 0.4)));
        }
        if (vm.spinLimit > 0 && now - vm.frameStart > vm.spinLimit) vm.O.spin();
        return done > 0 || ended ? 1 : 0;
    }
    /** The variables the first chunk found used from before it, and changed: they have to be known ahead. */
    foresee(L, flags) {
        const places = [];
        for (let j = 0; j < L.code.count; j++) if (flags[j] & 2 && j !== L.code.mark?.place) places.push(j);
        this.tell(L, places);
    }
    /** Makes what tells these variables ahead. */
    tell(L, places) {
        L.foresight = places;
        L.ahead = null;
        if (!places.length) return;
        let bytes = null;
        try { bytes = L.code.foresight(places); } catch (err) { if (!(err instanceof Unsupported)) throw err; }
        if (!bytes) return;
        const js = { memory: this.mem.memory, mod: (a, b) => a % b };
        L.ahead = new WebAssembly.Instance(new WebAssembly.Module(bytes), { js, math: Math }).exports.ahead;
    }
    /** What came of it, and when to come back. */
    judge(L, now, took, done, ended, why, asked, alone, spent) {
        if (why === 'full') {
            // too much to note for one chunk: a shorter one, or more room when it is a single round already
            if (asked > 1) { L.most = asked >> 1; this.arm(L, 1); }
            else { L.notes *= 8; L.shut = true; this.leave(L, now, L.notes > 1 << 20 ? Infinity : 0); }
            return;
        }
        if (why === 'crowded') {
            this.stats.crowded++;
            // more pages of long lists than there are frames: more of them, or a shorter chunk
            if (asked > 1 && this.paging.count >= 1024) { L.most = asked >> 1; this.arm(L, 1); return; }
            while (!this.quiet) { const c = this.runner.claim(); if (c > 0) this.runner.run(c); }
            try { this.frames(4); this.arm(L, 1); } catch (err) { if (!(err instanceof Unsupported) && !(err instanceof RangeError)) throw err; this.leave(L, now, Infinity); }
            return;
        }
        // taken for a sum, but it is asked for all the time
        L.failed = why === 'aborted' && done === 0 ? (L.failed ?? 0) + 1 : 0;
        if (L.failed >= 3 && L.sums.size) { L.noSums = new Set([...L.noSums ?? [], ...L.sums]); L.sums.clear(); L.failed = 0; L.bad = 0; L.shut = true; this.leave(L, now, 0); return; }
        if (alone) { this.arm(L, 1); if (why) { L.foresight = null; L.bad++; if (L.bad > 3) this.leave(L, now, Infinity); else this.arm(L, asked + 1); } return; }
        if (why === 'wrong') {
            // is it something that everything is added to?
            const { hook, canBeSum } = L.code;
            // (or something no chunk had asked for until now)
            if (!L.foresight.includes(L.wrongAt)) { this.tell(L, [...L.foresight, L.wrongAt]); this.arm(L, 1); return; }
            const name = L.wrongAt < hook.vars.length ? hook.vars[L.wrongAt].name : 'g' + L.globals[L.wrongAt - hook.vars.length];
            if (!L.sums.has(name) && !L.noSums?.has(name) && canBeSum(name)) { L.sums.add(name); L.shut = true; this.leave(L, now, 0); return; }
        }
        L.cost += took;
        if (this.pool.eager) { this.arm(L, 1); return; }
        L.won += spent * (L.ratio || 0.8);
        if (ended || !why) this.arm(L, 1);
        else this.arm(L, why === 'aborted' ? asked + 1 : Math.max(1, asked >> 1));
        if (!L.warm) {
            // (a browser makes a module's code fast only once it has run for a while)
            if (now - L.since < 60 || L.regions < 3) return;
            Object.assign(L, { warm: true, cost: 0, won: 0, regions: 0, next1: 1, compared: 0 });
            return;
        }
        if (!(L.compared >= 4) && L.regions < 40 && L.cost < 60) return;
        if ((L.regions >= 12 && L.cost > 4) || (L.regions >= 3 && L.cost > 25)) {
            // of long lists, noting every item that was read takes long: do the pages do?
            const gain = L.won / L.cost;
            if (L.code.canBeCoarse && L.fine === undefined && (L.ratio || 1) < 0.6) { L.fine = gain; L.coarse = true; L.ratio = L.compared = 0; L.shut = true; this.leave(L, now, 0); return; }
            if (L.coarse && gain < L.fine) { L.coarse = false; L.ratio = L.compared = 0; L.shut = true; this.leave(L, now, 0); return; }
            if (L.won < L.cost * 1.15) { L.bad++; this.leave(L, now, L.bad > 4 ? Infinity : 2 * 4 ** (L.bad - 1)); L.said = { won: L.won, cost: L.cost, why }; }
            L.gain = L.won / L.cost;
            // A few long rounds, which are waited for: the loops inside them may do better. This one is taken again when there are no others.
            // (and left now and then, for the work may be at something else by now)
            if (L.length < 2 * this.count && L.gain < 0.4 * this.count && (!L.weak || now - L.since > 1000)) { L.weak = true; this.leave(L, now, 0); return; }
            L.cost /= 2;
            L.won /= 2;
            L.regions = 6;
        }
    }
}
