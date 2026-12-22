// The page for .ent files: player.html in a frame that fills it, and what that one cannot do itself.
//
// player.html runs translated code, so it is a sandboxed page: it may not read anything from
// playentry.org, and it has no storage. This page around it, which is not sandboxed,
//   - fetches Entry's own default pictures and sound (the Entry-bot of a new work and its bark),
//     which a work file made by the offline Entry names without carrying them, and hands them over in
//     the frame's name (ea-own=name:type:base64;…). Nothing else is fetched, and nothing is sent.
//     Without the network (or without the site's permission) it goes on without them;
//   - keeps what the works save (src/save.js) in the extension's database;
//   - passes on that it may share memory with other threads (src/threads.js), which the manifest's two
//     cross_origin_… lines give the extension's own pages.
import { saveKeeper } from './src/savelink.js';

const BASE = 'https://playentry.org/lib/entry-js/images/media/';
const OWN = ['entrybot1.svg', 'entrybot2.svg', 'bark.mp3'];
const LIMIT = 300 * 1024; // each is 14 to 40 KB; anything much larger is not one of them
const WAIT = 4000;

async function get(name) {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), WAIT);
    try {
        const response = await fetch(BASE + name, { credentials: 'omit', signal: stop.signal });
        if (!response.ok) return '';
        const type = (response.headers.get('content-type') ?? '').split(';')[0].trim();
        if (!/^(image|audio)\/[\w.+-]+$/.test(type)) return '';
        const bytes = new Uint8Array(await response.arrayBuffer());
        if (!bytes.length || bytes.length > LIMIT) return '';
        let binary = '';
        for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
        return `${name}:${type}:${btoa(binary)}`;
    } catch {
        return '';
    } finally {
        clearTimeout(timer);
    }
}

const frame = document.createElement('iframe');
// (a sandboxed page belongs to no origin, so each of these has to be allowed to all: *)
frame.allow = ['fullscreen', 'autoplay', 'clipboard-read', 'clipboard-write', 'display-capture', 'gamepad', 'cross-origin-isolated'].map((what) => what + ' *').join('; ');
window.addEventListener('message', ({ source, data, ports }) => {
    if (source !== frame.contentWindow || !data) return;
    if (data.entryAccel === 'title') document.title = String(data.text);
    if (data.entryAccel === 'saves' && ports[0]) {
        const [port] = ports;
        const keep = saveKeeper((message) => port.postMessage(message));
        port.onmessage = (event) => keep(event.data);
        port.postMessage({ hello: true });
    }
});
const parts = (await Promise.all(OWN.map(get))).filter(Boolean);
frame.name = 'ea-own=' + parts.join(';');
frame.src = 'player.html' + location.search;
frame.addEventListener('load', () => frame.focus());
document.body.replaceChildren(frame);
