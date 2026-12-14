// The relay for the JPEG loader's live pictures: a WebSocket server that hands every message of
// one connection to all the others of the same room (the room is the address's path). It keeps
// the newest message of text and the newest of bytes of a room for those who come later.
// Nothing else: no accounts, no storage. Node alone, no packages.
//   node relay.mjs [--port 8787] [--host 127.0.0.1]
// --host 0.0.0.0 lets other computers in. A page served over https only connects to ws:// on this
// computer (localhost); for others it needs wss://, that is this behind something that does TLS.
import http from 'node:http';
import crypto from 'node:crypto';
import path from 'node:path';
import url from 'node:url';

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
/** The longest message taken, and how much may wait for a slow connection before pictures are left out for it. */
const MESSAGE_MAX = 32 * 1024 * 1024;
const WAITING_MAX = 8 * 1024 * 1024;

function frame(opcode, payload) {
    const n = payload.length;
    let head;
    if (n < 126) head = Buffer.from([0x80 | opcode, n]);
    else if (n < 65536) { head = Buffer.alloc(4); head[0] = 0x80 | opcode; head[1] = 126; head.writeUInt16BE(n, 2); }
    else { head = Buffer.alloc(10); head[0] = 0x80 | opcode; head[1] = 127; head.writeBigUInt64BE(BigInt(n), 2); }
    return [head, payload];
}

/** Starts the relay; -> { port, close(), rooms }. */
export function startRelay({ port = 8787, host = '127.0.0.1', log = () => {} } = {}) {
    const rooms = new Map(); // name -> { clients: Set, text: Buffer | null, bytes: Buffer | null }
    const server = http.createServer((req, res) => {
        res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
        res.end('JPEG 로더 중계 서버입니다. WebSocket으로 연결하세요.\n');
    });
    server.on('upgrade', (req, socket, head) => {
        const key = req.headers['sec-websocket-key'];
        if (!key || String(req.headers.upgrade).toLowerCase() !== 'websocket') { socket.destroy(); return; }
        const accept = crypto.createHash('sha1').update(key + GUID).digest('base64');
        socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
        socket.setNoDelay(true);
        let name = '/';
        try { name = new URL(req.url, 'http://x').pathname; } catch { /* an address that is none: the room '/' */ }
        if (!rooms.has(name)) rooms.set(name, { clients: new Set(), text: null, bytes: null });
        const room = rooms.get(name);
        const client = { socket, open: true };
        const send = (to, opcode, payload) => {
            if (!to.open) return;
            // (pictures are left out for a connection that does not keep up; text never is)
            if (opcode === 2 && to.socket.writableLength > WAITING_MAX) return;
            for (const part of frame(opcode, payload)) to.socket.write(part);
        };
        const leave = () => {
            if (!client.open) return;
            client.open = false;
            room.clients.delete(client);
            if (room.clients.size === 0) rooms.delete(name);
            socket.destroy();
            log(`- ${name} (${room.clients.size})`);
        };
        room.clients.add(client);
        log(`+ ${name} (${room.clients.size})`);
        if (room.text) send(client, 1, room.text);
        if (room.bytes) send(client, 2, room.bytes);

        let buffered = Buffer.alloc(0);
        let parts = [];     // a message that comes in several frames
        let partsOp = 0, partsSize = 0;
        const message = (opcode, payload) => {
            if (opcode === 1) room.text = payload; else room.bytes = payload;
            for (const other of room.clients) if (other !== client) send(other, opcode, payload);
        };
        socket.on('data', (chunk) => {
            buffered = buffered.length ? Buffer.concat([buffered, chunk]) : chunk;
            for (;;) {
                if (buffered.length < 2) return;
                const fin = (buffered[0] & 0x80) !== 0, opcode = buffered[0] & 15, masked = (buffered[1] & 0x80) !== 0;
                let n = buffered[1] & 127, at = 2;
                if (n === 126) { if (buffered.length < 4) return; n = buffered.readUInt16BE(2); at = 4; }
                else if (n === 127) { if (buffered.length < 10) return; const big = buffered.readBigUInt64BE(2); if (big > BigInt(MESSAGE_MAX)) { leave(); return; } n = Number(big); at = 10; }
                if (!masked || n > MESSAGE_MAX) { leave(); return; }  // a client always masks
                if (buffered.length < at + 4 + n) return;
                const mask = buffered.subarray(at, at + 4);
                const payload = Buffer.allocUnsafe(n);
                const from = at + 4;
                for (let i = 0; i < n; i++) payload[i] = buffered[from + i] ^ mask[i & 3];
                buffered = buffered.subarray(from + n);
                if (opcode === 8) { send(client, 8, Buffer.alloc(0)); leave(); return; }
                if (opcode === 9) { send(client, 10, payload); continue; }
                if (opcode === 10) continue;
                if (opcode === 1 || opcode === 2) { parts = [payload]; partsOp = opcode; partsSize = n; }
                else if (opcode === 0 && partsOp) { parts.push(payload); partsSize += n; if (partsSize > MESSAGE_MAX) { leave(); return; } }
                else { leave(); return; }
                if (fin) {
                    message(partsOp, parts.length === 1 ? parts[0] : Buffer.concat(parts));
                    parts = [];
                    partsOp = 0;
                }
            }
        });
        socket.on('close', leave);
        socket.on('error', leave);
        if (head && head.length) socket.emit('data', head); // (what came in the same packet as the request)
    });
    return new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, host, () => resolve({
            port: server.address().port, rooms,
            close: () => { for (const room of rooms.values()) for (const c of room.clients) c.socket.destroy(); server.close(); },
        }));
    });
}

if (process.argv[1] && import.meta.url === url.pathToFileURL(path.resolve(process.argv[1])).href) {
    const args = process.argv.slice(2);
    const opt = (name, def) => { const i = args.indexOf('--' + name); return i < 0 ? def : args[i + 1]; };
    const host = opt('host', '127.0.0.1');
    const relay = await startRelay({ port: Number(opt('port', 8787)), host, log: (line) => console.log(new Date().toISOString().slice(11, 19), line) });
    console.log(`JPEG 로더 중계 서버: ws://${host === '0.0.0.0' ? '(이 컴퓨터의 주소)' : host}:${relay.port}/jpeg   (끝내려면 Ctrl+C)`);
}
