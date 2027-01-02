// The second player's line to Entry's server (see test/online.mjs): a Worker in the page, whose timers go on in a tab behind others. Speaks what Entry's own client speaks (socket.io 2 over one WebSocket).
const now = () => performance.now(), wait = (ms) => new Promise((r) => setTimeout(r, ms)), q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(1) : null; };
class Line {
    constructor(url) { Object.assign(this, { url, acks: new Map(), n: 0, seq: 0, held: new Map(), early: [], on: false, vars: new Map(), lists: new Map(), notes: [], gaps: 0 }); }
    open() { return new Promise((ok) => { this.ready = ok; setTimeout(() => ok(false), 9000); const ws = (this.ws = new WebSocket(this.url)); ws.onmessage = (e) => this.frame(String(e.data)); ws.onclose = (e) => { this.notes.push('closed ' + e.code); clearInterval(this.beat); ok(false); }; }); }
    frame(t) {
        if (t[0] === '0') { const h = JSON.parse(t.slice(1)); this.beat = setInterval(() => this.ws.send('2'), Math.min(h.pingInterval, 20000)); return; } if (t[0] === '2') { this.ws.send('3'); return; } if (t[0] !== '4') return;
        const m = /^4([234])(\d*)([\s\S]*)$/.exec(t); if (!m) return; const a = JSON.parse(m[3]); if (m[1] === '3') { const f = this.acks.get(+m[2]); this.acks.delete(+m[2]); f?.(a); return; } if (m[1] === '4') { this.notes.push('error ' + m[3].slice(0, 80)); return; }
        const [ev, x] = a; if (ev === 'welcome') this.hello(x ?? {}); else if (ev === 'welcome:begin') { this.part = { ...x, by: {} }; for (const v of x.variables ?? []) if (v.variableType === 'list') this.part.by[v.id] = v.array = []; } else if (ev === 'welcome:chunk') { (x.keys ?? []).forEach((key, i) => this.part.by[x.id]?.push({ key, data: x.values[i] })); if (m[2] !== '') this.ws.send('43' + m[2] + '[]'); } else if (ev === 'welcome:end') this.hello(this.part); else if (ev === 'check') this.ws.send('42' + JSON.stringify(['imAlive', x])); else if (ev === 'action') { if (this.on) this.op(x, false); else this.early.push(x); } else this.notes.push(ev);
    }
    hello(w) { this.seq = Number(w.seq) || 0; this.offline = w.isOffline; for (const v of w.variables ?? []) if (v.variableType === 'list') this.lists.set(v.id, { _id: v._id, cells: (v.array ?? []).map((c) => ({ key: c.key, data: c.data })) }); else this.vars.set(v.id, { _id: v._id, value: v.value }); this.on = true; for (const x of this.early) this.op(x, false); this.early = []; this.ready(true); }
    // (in the order of the server's numbers)
    op(o, mine) { if (!o) return; if (!o.seq || !this.seq) { this.carry(o, mine); return; } if (o.seq <= this.seq || this.held.has(o.seq)) return; this.held.set(o.seq, [o, mine]); this.drain(false); }
    drain(force) { clearTimeout(this.gap); while (this.held.size) { let x = this.seq + 1; if (!this.held.has(x)) { if (!force) break; x = Math.min(...this.held.keys()); this.gaps += x - this.seq - 1; } force = false; const [o, mine] = this.held.get(x); this.held.delete(x); this.seq = x; this.carry(o, mine); } if (this.held.size) this.gap = setTimeout(() => this.drain(true), 1500); }
    carry(o, mine) { const l = this.lists.get(o.id)?.cells; if (!l) { const v = this.vars.get(o.id); if (v && o.type === 'set') v.value = o.value; } else { const at = l.findIndex((c) => c.key === o.key); if (o.type === 'append') l.push({ key: o.key, data: o.data }); else if (o.type === 'insert') l.splice(Number(o.index) || 0, 0, { key: o.key, data: o.data }); else if (o.type === 'delete' && at >= 0) l.splice(at, 1); else if (o.type === 'replace' && at >= 0) l[at] = { key: o.newKey ?? o.key, data: o.data }; } this.onop?.(o, mine); }
    act(o) { return new Promise((ok) => { if (this.ws.readyState !== 1) { ok(false); return; } const id = this.n++, k = setTimeout(() => { this.acks.delete(id); ok(false); }, 10000); this.acks.set(id, (r) => { clearTimeout(k); if (r[0]) this.op(r[1], true); ok(Boolean(r[0])); }); this.ws.send('42' + id + JSON.stringify(['action', o])); }); }
}
onmessage = async (e) => {
    const { url, ids, port } = e.data, name = Object.fromEntries(Object.entries(ids).map(([n, i]) => [i, n])), c = new Line(url), news = new Map(), fresh = new Set(), came = new Map(), gaps = [], acks = []; let bad = 0, got = 0, sent = 0, stop = false, busy = new Map();
    if (!(await c.open())) { postMessage({ error: 'no line', notes: c.notes }); return; } onmessage = () => { stop = true; };
    for (const [id, v] of c.vars) if (name[id]) news.set(name[id], v.value); for (const id of c.lists.keys()) if (name[id]) fresh.add(id);
    c.onop = (o, mine) => { const n = name[o.id]; if (!n) return; if (c.lists.has(o.id)) fresh.add(o.id); else if (!mine) { got++; const t = now(); if (came.has(n)) gaps.push(t - came.get(n)); came.set(n, t); news.set(n, o.value); } };
    // (a variable has one write on its way at a time, as the game itself does it)
    const put = (n, v) => { const b = busy.get(n); if (b) { b.next = v; return; } const me = { next: undefined }; busy.set(n, me); const t = now(); sent++; c.act({ _id: c.vars.get(ids[n])?._id, id: ids[n], variableType: 'variable', type: 'set', value: v }).then((ok) => { if (ok) acks.push(now() - t); else bad++; busy.delete(n); if (me.next !== undefined) put(n, me.next); }); };
    const t0 = now(); let told = 0;
    while (!stop && c.ws.readyState === 1) {
        const body = JSON.stringify({ in: [...news], lists: Object.fromEntries([...fresh].map((id) => [name[id], c.lists.get(id).cells.map((x) => x.data)])) }); news.clear(); fresh.clear();
        const r = await (await fetch(`http://127.0.0.1:${port}/swap`, { method: 'POST', body })).json(); for (const [n, v] of r.out) put(n, v); for (const [l, v] of r.add) c.act({ _id: c.lists.get(ids[l])?._id, id: ids[l], variableType: 'list', type: 'append', data: v }).then((ok) => { if (!ok) bad++; });
        if (now() - told > 1000) { told = now(); postMessage({ secs: +((told - t0) / 1000).toFixed(0), got, sent, bad, missing: c.gaps, ack: { mid: q(acks, 0.5), p95: q(acks, 0.95), p99: q(acks, 0.99), max: q(acks, 1) }, between: { mid: q(gaps, 0.5), p95: q(gaps, 0.95), p99: q(gaps, 0.99), max: q(gaps, 1) }, notes: c.notes.slice(0, 5) }); } await wait(12);
    }
    postMessage({ end: true, notes: c.notes }); c.ws.close();
};
