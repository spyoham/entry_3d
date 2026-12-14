// The JPEG loader's relay for the internet: a socket.io server. Everything a connection sends
// goes to all the others of its room; the room's newest text and newest picture are kept for
// those who come later. Nothing else: no accounts, nothing stored.
//
//   npm install
//   npm start                    (PORT=8787 unless the host sets PORT)
//
// It runs on any host that runs Node and lets WebSockets through (see ../README.md). In the work,
// C and the server's address: https://<the host>/<a room's name>.
//
// The connection names its room in the handshake ({ auth: { room } }), sends 'say' (a text) and
// 'pic' (bytes), and gets the same two events from the others.
//
// ROOM_KEY (optional, an environment variable): when set, only connections that give it
// ({ auth: { key } }; in the work the address is https://host/room?key=...) are let in.
import http from 'node:http';
import path from 'node:path';
import url from 'node:url';
import { Server } from 'socket.io';

/** The largest message, and how many connections one room takes. */
const MESSAGE_MAX = 8 * 1024 * 1024;
const ROOM_MAX = 200;

export function startServer({ port = Number(process.env.PORT) || 8787, host = '0.0.0.0', key = process.env.ROOM_KEY || '', log = () => {} } = {}) {
    const rooms = new Map(); // name -> { text, bytes, count }
    const server = http.createServer((req, res) => {
        res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
        res.end(`JPEG 로더 중계 서버입니다 (socket.io). 방 ${rooms.size}개.\n`);
    });
    const io = new Server(server, {
        maxHttpBufferSize: MESSAGE_MAX,
        // the work's page is on another site (Entry's): any page may connect, the room's name is what keeps strangers out
        cors: { origin: true },
        perMessageDeflate: false,   // the pictures are JPEG already
    });
    io.use((socket, next) => {
        const auth = socket.handshake.auth ?? {};
        if (key && auth.key !== key) { next(new Error('key')); return; }
        const name = String(auth.room ?? '').slice(0, 100);
        if (!name) { next(new Error('room')); return; }
        if ((rooms.get(name)?.count ?? 0) >= ROOM_MAX) { next(new Error('full')); return; }
        socket.data.room = name;
        next();
    });
    io.on('connection', (socket) => {
        const name = socket.data.room;
        if (!rooms.has(name)) rooms.set(name, { text: null, bytes: null, count: 0 });
        const room = rooms.get(name);
        room.count++;
        socket.join(name);
        log(`+ ${name} (${room.count})`);
        if (room.text !== null) socket.emit('say', room.text);
        if (room.bytes !== null) socket.emit('pic', room.bytes);
        socket.on('say', (text) => {
            if (typeof text !== 'string' || text.length > 10000) return;
            room.text = text;
            socket.to(name).emit('say', text);
        });
        socket.on('pic', (bytes) => {
            if (!Buffer.isBuffer(bytes)) return;
            room.bytes = bytes;
            // (volatile: a connection that does not keep up gets the next picture, not all of them late)
            socket.to(name).volatile.emit('pic', bytes);
        });
        socket.on('disconnect', () => {
            room.count--;
            if (room.count <= 0) rooms.delete(name);
            log(`- ${name} (${room.count})`);
        });
    });
    return new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, host, () => resolve({ port: server.address().port, rooms, io, close: () => { io.close(); server.close(); } }));
    });
}

if (process.argv[1] && import.meta.url === url.pathToFileURL(path.resolve(process.argv[1])).href) {
    const relay = await startServer({ log: (line) => console.log(new Date().toISOString().slice(11, 19), line) });
    console.log(`JPEG 로더 중계 서버 (socket.io): 포트 ${relay.port}${process.env.ROOM_KEY ? ', 열쇠 있음' : ''}`);
}
