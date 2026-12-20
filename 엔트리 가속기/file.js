// The way into the page for .ent files (player.html).
//
// player.html runs translated code, so it is a sandboxed page, and a sandboxed page may not read
// anything from playentry.org. A work file made by the offline Entry names Entry's own default
// pictures and sound (the Entry-bot of a new work and its bark) without carrying them. This page,
// which is not sandboxed, fetches those three files from the site and goes on to player.html with
// them in the window's name (ea-own=name:type:base64;…), which the next page of the tab can read and
// which outlives a reload. Not in the address: player.html could not tidy it away, because Chrome
// refuses to load a sandboxed extension page again once that page has changed its own address.
// Nothing else is fetched, and nothing is sent.
// Without the network (or without the site's permission) it goes on without them, as before.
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

const parts = (await Promise.all(OWN.map(get))).filter(Boolean);
window.name = 'ea-own=' + parts.join(';');
location.replace('player.html' + location.search);
