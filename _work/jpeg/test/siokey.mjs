// The socket.io server's key (ROOM_KEY): a connection without it, or without a room, is turned away.
//   node test/siokey.mjs
import { startServer } from '../server/server.mjs';

const relay = await startServer({ port: 0, host: '127.0.0.1', key: 'secret' });
function attempt(auth) {
    return new Promise((resolve) => {
        const ws = new WebSocket(`ws://127.0.0.1:${relay.port}/socket.io/?EIO=4&transport=websocket`);
        const done = (what) => { try { ws.close(); } catch { /* gone */ } resolve(what); };
        ws.onmessage = (event) => {
            const text = String(event.data);
            if (text[0] === '0') ws.send('40' + JSON.stringify(auth));
            else if (text.startsWith('40')) done('in');
            else if (text.startsWith('44')) done('refused');
        };
        ws.onerror = () => done('error');
        setTimeout(() => done('nothing'), 5000);
    });
}
let bad = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) bad++; };
check(await attempt({ room: 'a' }) === 'refused', 'no key: turned away');
check(await attempt({ room: 'a', key: 'wrong' }) === 'refused', 'a wrong key: turned away');
check(await attempt({ key: 'secret' }) === 'refused', 'no room: turned away');
check(await attempt({ room: 'a', key: 'secret' }) === 'in', 'the key and a room: let in');
relay.close();
process.exitCode = bad ? 1 : 0;
