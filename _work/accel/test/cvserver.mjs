// A stand-in for Entry's real-time variable server (socket.io 2 at /cv), for tests: it speaks the
// protocol as Entry's own client expects it (the client is the only description of it there is)
// and keeps the variables the way that client's data model does. It is not Entry's server; what
// it answers to an operation is what the client code shows the answer must look like.
//
// A connection is anything with send(text) and close(); what it receives is handed to
// conn.receive(text) by whoever carries the bytes (the in-process net below, or a browser's
// WebSocket through playwright's routeWebSocket).

export class CvServer {
    /**
     * @param variables [{ id, variableType: 'variable' | 'slide' | 'list', value, array: [data, ...] }]
     * @param opts { chunk: items per piece of a welcome sent in pieces (0: one welcome), anonymous: turn everybody away as the real server does a viewer who is not signed in }
     */
    constructor(variables, opts = {}) {
        this.opts = opts;
        this.keys = 0;
        const newKey = () => this.newKey();
        this.vars = new Map();
        this.lists = new Map();
        for (const v of variables) {
            const base = { _id: 'db-' + v.id, id: v.id, variableType: v.variableType };
            if (v.variableType === 'list') this.lists.set(v.id, { ...base, array: (v.array ?? []).map((data) => ({ key: newKey(), data })) });
            else this.vars.set(v.id, { ...base, value: v.value });
        }
        this.seq = opts.seq ?? 0;
        this.clients = new Set();
        this.log = []; // every action as it came in: { from, op (the text of it) }
        this.alive = [];
        this.connections = 0;
        this.refuse = null; // (op) => true to refuse an action
    }
    /** Keys count up from one in every server, so that two servers given the same writes hold the same. */
    newKey() { return 'k' + (++this.keys).toString(36).padStart(4, '0'); }
    snapshot() {
        const out = [];
        for (const v of this.vars.values()) out.push({ ...v });
        for (const l of this.lists.values()) out.push({ ...l, array: l.array.map((c) => ({ ...c })) });
        return out;
    }
    /** The plain values, for comparing. */
    values() {
        const out = { vars: {}, lists: {} };
        for (const v of this.vars.values()) out.vars[v.id] = v.value;
        for (const l of this.lists.values()) out.lists[l.id] = l.array.map((c) => c.data);
        return out;
    }

    accept(conn, name = 'client' + (this.connections + 1)) {
        this.connections++;
        const client = { conn, name, welcomed: false, acks: new Map(), ackId: 0, open: true };
        this.clients.add(client);
        conn.receive = (text) => { if (client.open) this.receive(client, String(text)); };
        conn.closed = () => { client.open = false; this.clients.delete(client); };
        conn.send('0' + JSON.stringify({ sid: 'sid' + this.connections, upgrades: [], pingInterval: this.opts.pingInterval ?? 25000, pingTimeout: this.opts.pingTimeout ?? 20000 }));
        conn.send('40');
        if (this.opts.anonymous) {
            conn.send('41');
            this.drop(client);
            return client;
        }
        if (this.opts.blocked) {
            this.emit(client, 'blocked', [{ reason: this.opts.blocked }]);
            return client;
        }
        if (this.opts.silent) return client; // a test sends the welcome itself
        this.welcome(client);
        return client;
    }
    drop(client) {
        if (!client.open) return;
        client.open = false;
        this.clients.delete(client);
        client.conn.close();
    }
    dropAll() { for (const c of [...this.clients]) this.drop(c); }
    emit(client, name, args, answered) {
        let id = '';
        if (answered) { id = String(client.ackId++); client.acks.set(Number(id), answered); }
        client.conn.send('42' + id + JSON.stringify([name, ...args]));
    }
    welcome(client) {
        const chunk = this.opts.chunk ?? 0;
        if (!chunk) {
            client.welcomed = true;
            this.emit(client, 'welcome', [{ variables: this.snapshot(), isOffline: this.opts.isOffline === true, seq: this.seq, snapshotSeq: {} }]);
            return;
        }
        // in pieces: the lists come after, each piece answered before the next is sent
        const lists = [...this.lists.values()].map((l) => ({ id: l.id, items: l.array.map((c) => ({ ...c })) }));
        const variables = this.snapshot().map((v) => (v.variableType === 'list' ? { ...v, array: undefined } : v));
        this.emit(client, 'welcome:begin', [{ variables, isOffline: false, seq: this.seq }]);
        client.welcomed = true; // operations go to it from here on; it holds them until the end
        const pieces = [];
        for (const l of lists) for (let i = 0; i < l.items.length; i += chunk) pieces.push({ id: l.id, items: l.items.slice(i, i + chunk) });
        const next = () => {
            const piece = pieces.shift();
            if (!piece) { this.emit(client, 'welcome:end', []); return; }
            this.emit(client, 'welcome:chunk', [{ id: piece.id, seq: this.seq, keys: piece.items.map((c) => c.key), values: piece.items.map((c) => c.data) }], next);
        };
        next();
    }
    receive(client, text) {
        if (text === '2') { client.conn.send('3'); return; }
        if (text === '41') { this.drop(client); return; }
        if (text[0] !== '4') return;
        const kind = text[1];
        let at = 2;
        while (at < text.length && text[at] >= '0' && text[at] <= '9') at++;
        const id = at > 2 ? Number(text.slice(2, at)) : null;
        if (kind === '3') {
            const fn = client.acks.get(id);
            client.acks.delete(id);
            fn?.(...JSON.parse(text.slice(at) || '[]'));
            return;
        }
        if (kind !== '2') return;
        const [name, ...args] = JSON.parse(text.slice(at));
        const answer = id === null ? () => {} : (...back) => client.conn.send('43' + id + JSON.stringify(back));
        if (name === 'imAlive') { this.alive.push({ from: client.name, id: args[0] }); return; }
        if (name === 'changeMode') { this.emit(client, 'changeMode', [args[0]]); return; }
        if (name !== 'action') return;
        this.log.push({ from: client.name, op: JSON.stringify(args[0]) });
        const done = this.act(args[0]);
        if (!done) { answer(false); return; }
        answer(true, done);
        for (const other of this.clients) if (other !== client && other.welcomed && other.open) this.emit(other, 'action', [done]);
    }
    /** Carries an action out; returns the operation as it goes to everybody, or null. */
    act(op) {
        if (!op || typeof op !== 'object' || this.refuse?.(op)) return null;
        if (op.variableType === 'variable' || op.variableType === 'slide') {
            const v = this.vars.get(op.id);
            if (!v || op.type !== 'set') return null;
            v.value = op.value;
            return { ...op, seq: ++this.seq };
        }
        const l = this.lists.get(op.id);
        if (!l) return null;
        const at = (key) => l.array.findIndex((c) => c.key === key);
        const newKey = () => this.newKey();
        switch (op.type) {
            case 'append': {
                const key = newKey();
                l.array.push({ key, data: op.data });
                return { ...op, key, seq: ++this.seq };
            }
            case 'insert': {
                // before the item the sender saw at that place; if that is gone, at the end
                const key = newKey();
                let anchor = '';
                let index = l.array.length;
                if (op.beforeKey !== undefined && op.beforeKey !== null && at(op.beforeKey) >= 0) { anchor = op.beforeKey; index = at(anchor); }
                l.array.splice(index, 0, { key, data: op.data });
                return { ...op, key, anchor, index, seq: ++this.seq };
            }
            case 'delete': {
                const i = at(op.key);
                if (i < 0) return null;
                l.array.splice(i, 1);
                return { ...op, seq: ++this.seq };
            }
            case 'replace': {
                const i = at(op.key);
                if (i < 0) return null;
                const newKeyOfItem = newKey();
                l.array[i] = { key: newKeyOfItem, data: op.data };
                return { ...op, newKey: newKeyOfItem, seq: ++this.seq };
            }
            default:
                return null;
        }
    }
    /** Something the server does itself (as if a client that is not here had written). */
    write(op) {
        const done = this.act(op);
        if (done) for (const c of this.clients) if (c.welcomed && c.open) this.emit(c, 'action', [done]);
        return done;
    }
    check(id) { for (const c of this.clients) if (c.open) this.emit(c, 'check', [id]); }
}

/**
 * Carries the bytes between WebSockets made with net.WebSocket and a server, only when told to:
 * every message waits in a queue until step() or run() delivers it, so a test decides what
 * arrives when. net.clock is a clock of the same kind for the client's timers.
 */
export class Net {
    constructor(server) {
        this.server = server;
        this.queue = []; // { to: 'server' | 'client', socket, text } | { open: socket } | { close: socket, by }
        this.sockets = [];
        this.down = false; // no connection can be made
        const net = this;
        this.WebSocket = class {
            constructor(url) {
                this.url = url;
                this.readyState = 0;
                this.onmessage = null;
                this.onclose = null;
                this.onerror = null;
                this.conn = null;
                this.sent = [];
                net.sockets.push(this);
                net.queue.push({ open: this });
            }
            send(text) {
                if (this.readyState !== 1) return;
                this.sent.push(text);
                net.queue.push({ to: 'server', socket: this, text });
            }
            close() {
                if (this.readyState >= 2) return;
                this.readyState = 2;
                net.queue.push({ close: this, by: 'client' });
            }
        };
        const timers = [];
        let now = 0;
        let ids = 0;
        this.clock = {
            setTimeout: (fn, ms) => { const t = { id: ++ids, at: now + Math.max(0, ms), fn }; timers.push(t); return t.id; },
            clearTimeout: (id) => { const i = timers.findIndex((t) => t.id === id); if (i >= 0) timers.splice(i, 1); },
            advance: (ms) => {
                const end = now + ms;
                for (;;) {
                    timers.sort((a, b) => a.at - b.at || a.id - b.id);
                    if (!timers.length || timers[0].at > end) break;
                    const t = timers.shift();
                    now = t.at;
                    t.fn();
                }
                now = end;
            },
            pending: () => timers.length,
        };
    }
    /** Delivers one queued thing; false when there is nothing. `pick`: which of the queue (default the first). */
    step(pick = 0) {
        if (!this.queue.length) return false;
        const item = this.queue.splice(pick, 1)[0];
        if (item.open) {
            const socket = item.open;
            if (socket.readyState !== 0) return true;
            if (this.down) { socket.readyState = 3; socket.onerror?.({}); socket.onclose?.({}); return true; }
            socket.readyState = 1;
            const conn = {
                send: (text) => { this.queue.push({ to: 'client', socket, text }); },
                close: () => { this.queue.push({ close: socket, by: 'server' }); },
                receive: null,
                closed: null,
            };
            socket.conn = conn;
            this.server.accept(conn);
        } else if (item.close) {
            const socket = item.close;
            if (socket.readyState === 3) return true;
            socket.readyState = 3;
            socket.conn?.closed?.();
            socket.onclose?.({});
        } else if (item.to === 'server') {
            if (item.socket.readyState === 1 || item.socket.readyState === 2) item.socket.conn?.receive?.(item.text);
        } else if (item.socket.readyState === 1) item.socket.onmessage?.({ data: item.text });
        return true;
    }
    /** Delivers until nothing is on its way. */
    run(limit = 100000) {
        let n = 0;
        while (this.step()) if (++n > limit) throw new Error('the net does not come to rest');
        return n;
    }
    /** Cuts every line, as a network that went away does. */
    cut() {
        for (const socket of this.sockets) if (socket.readyState < 2) this.queue.push({ close: socket, by: 'net' });
    }
}
