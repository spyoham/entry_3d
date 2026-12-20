// The loading of a work's pictures and sounds (src/assets.js, src/site.js), in headless Chromium.
// The site hands out a PNG for a picture the work calls a vector one (imageType svg): the bytes
// decide how a picture is read, not what the work says of it.
//   node test/assets.mjs
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { assetUrls } from '../src/site.js';
import { serveSources } from './real/mine.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(here, '../../../entry-vibe-coding/package.json'));
const { chromium } = require('playwright');
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name} ${ok ? '' : JSON.stringify(detail)}`); };

/* ------------------------------------------------- the addresses --- */
const SITE = 'https://playentry.org';
const vec = assetUrls({ filename: '268b6b49mvw3usit002j865fabf3a1qv', imageType: 'svg' }, 'image', SITE);
check('a vector picture is asked for as PNG first, as Entry asks, then as SVG',
    vec.length === 2 && vec[0].endsWith('/uploads/26/8b/image/268b6b49mvw3usit002j865fabf3a1qv.png') && vec[1].endsWith('.svg'), vec);
const bark = assetUrls({ fileurl: './bower_components/entry-js/images/media/bark.mp3' }, 'sound', SITE);
check("Entry's own sound named by the offline Entry's folder is also looked for where the site keeps it",
    bark.includes(SITE + '/lib/entry-js/images/media/bark.mp3'), bark);
const up = assetUrls({ fileurl: './bower_components/entry-js/images/../../secret.png' }, 'image', SITE);
check('an address that climbs out of that folder is not rewritten', !up.some((u) => u.includes('/lib/')), up);
const snd = assetUrls({ filename: 'abcd1234', ext: '.wav' }, 'sound', SITE);
check('a sound by its file name: the address Entry asks for, then the sound folder',
    snd.length === 2 && snd[0] === SITE + '/uploads/ab/cd/abcd1234.wav' && snd[1] === SITE + '/uploads/ab/cd/sound/abcd1234.wav', snd);

/* ------------------------------------------------- the decoding --- */
const served = await serveSources();
const browser = await chromium.launch({ channel: 'chromium', headless: true });
const page = await browser.newPage();
const problems = [];
page.on('pageerror', (e) => problems.push(e.message));
await page.goto(served.base + '/test/real/mine.html');
const got = await page.evaluate(async () => {
    const { loadAssets } = await import('/src/assets.js');
    // a 6x4 red PNG, made here
    const canvas = document.createElement('canvas');
    canvas.width = 6; canvas.height = 4;
    const c = canvas.getContext('2d');
    c.fillStyle = '#f00'; c.fillRect(0, 0, 6, 4);
    const png = await new Promise((r) => canvas.toBlob(r, 'image/png'));
    const pngBytes = new Uint8Array(await png.arrayBuffer());
    const svgText = '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="10"><rect width="20" height="10" fill="#00f"/></svg>';
    const cases = {
        'PNG bytes of a picture the work calls svg': [{ imageType: 'svg', width: 30, height: 20 }, new Blob([pngBytes], { type: 'image/png' })],
        'the same without a type on the bytes': [{ imageType: 'svg', width: 30, height: 20 }, new Blob([pngBytes])],
        'SVG bytes typed as SVG': [{ imageType: 'svg', width: 20, height: 10 }, new Blob([svgText], { type: 'image/svg+xml' })],
        'SVG bytes without a type': [{ imageType: 'svg', width: 20, height: 10 }, new Blob([svgText])],
        'SVG bytes after an XML line, of a picture the work calls png': [{ imageType: 'png', width: 20, height: 10 }, new Blob(['<?xml version="1.0"?>\n' + svgText], { type: 'application/octet-stream' })],
        'SVG bytes after a comment': [{ imageType: 'svg', width: 20, height: 10 }, new Blob(['<!-- made by a drawing tool -->\n' + svgText])],
        'PNG bytes of a picture without a size': [{ imageType: 'png', width: 0, height: 0 }, new Blob([pngBytes], { type: 'image/png' })],
        'bytes that are no picture': [{ imageType: 'svg', width: 5, height: 5 }, new Blob(['not a picture at all'])],
        'no bytes': [{ imageType: 'png', width: 5, height: 5 }, null],
    };
    const pictures = Object.entries(cases).map(([name, [p]], i) => ({ id: 'p' + i, name, fileurl: null, filename: 'f' + i, scale: 100, ...p }));
    const sounds = [{ id: 's0', name: 'a sound without bytes', fileurl: null, filename: 'snd0', ext: '.mp3', duration: 1 }];
    const model = { targets: [{ pictures, sounds }] };
    const { missing } = await loadAssets(model, async (asset, kind) => (kind === 'image' ? cases[asset.name][1] : null), {});
    const pixel = (p) => {
        if (!p.source) return null;
        const k = document.createElement('canvas');
        k.width = 1; k.height = 1;
        const x = k.getContext('2d');
        x.drawImage(p.source, 0, 0, p.source.width, p.source.height, 0, 0, 1, 1);
        return [...x.getImageData(0, 0, 1, 1).data];
    };
    // the site's answers, stood in for: a page saying 404 under status 200 and the type of a sound,
    // the sound itself in the sound folder; a picture that is not there at all
    const { siteResolver } = await import('/src/site.js');
    const realFetch = window.fetch;
    const calls = [];
    window.fetch = async (url) => {
        const u = String(url);
        calls.push(new URL(u).pathname);
        if (u.endsWith('/uploads/fd/12/fd12aaaa.mp3')) return new Response('<html>\r\n<head><title>404 Not Found</title></head></html>', { status: 200, headers: { 'content-type': 'audio/mpeg' } });
        if (u.endsWith('/uploads/fd/12/sound/fd12aaaa.mp3')) return new Response(new Uint8Array([0xff, 0xfb, 0x90, 0x00, 1, 2, 3, 4]), { status: 200, headers: { 'content-type': 'audio/mpeg' } });
        if (u.endsWith('/uploads/ab/cd/image/abcdpng.png')) return new Response(pngBytes, { status: 200, headers: { 'content-type': 'image/png' } });
        return new Response('{"message":"not found"}', { status: 404, headers: { 'content-type': 'application/json' } });
    };
    const resolver = siteResolver(location.origin);
    const sound = await resolver({ filename: 'fd12aaaa', ext: '.mp3' }, 'sound');
    const picture = await resolver({ filename: 'abcdpng', imageType: 'svg' }, 'image');
    const none = await resolver({ filename: 'zzzz0000', imageType: 'png' }, 'image');
    window.fetch = realFetch;
    const site = { sound: sound ? sound.size : null, picture: picture ? picture.type : null, none, calls };
    return { missing, site, pictures: pictures.map((p) => ({ name: p.name, has: !!p.source, w: p.width, h: p.height, sw: p.source?.width ?? 0, pixel: pixel(p) })) };
});
await browser.close();
served.close();

const pic = (name) => got.pictures.find((p) => p.name === name);
const red = (p) => p.pixel && p.pixel[0] > 200 && p.pixel[2] < 50 && p.pixel[3] === 255;
const blue = (p) => p.pixel && p.pixel[2] > 200 && p.pixel[0] < 50 && p.pixel[3] === 255;
for (const name of ['PNG bytes of a picture the work calls svg', 'the same without a type on the bytes']) {
    const p = pic(name);
    check(name + ': read, with the size the work gives', p.has && red(p) && p.w === 30 && p.h === 20 && p.sw === 6, p);
}
for (const name of ['SVG bytes typed as SVG', 'SVG bytes without a type', 'SVG bytes after an XML line, of a picture the work calls png', 'SVG bytes after a comment']) {
    const p = pic(name);
    check(name + ': read, and drawn finer than its size', p.has && blue(p) && p.w === 20 && p.h === 10 && p.sw > 20, p);
}
const bare = pic('PNG bytes of a picture without a size');
check('a picture without a size takes the size of its bytes', bare.has && bare.w === 6 && bare.h === 4, bare);
check('bytes that are no picture: not read', !pic('bytes that are no picture').has);
const names = got.missing.map((m) => `${m.kind}:${m.name}:${m.why ? 'why' : ''}`).sort();
check('what could not be loaded is told by kind, name and reason',
    JSON.stringify(names) === JSON.stringify(['image:bytes that are no picture:why', 'image:no bytes:', 'sound:a sound without bytes:']), got.missing);
check('a page that says 404 under status 200 is passed over, and the sound is taken from the sound folder',
    got.site.sound === 8 && got.site.calls.includes('/uploads/fd/12/sound/fd12aaaa.mp3'), got.site);
check('the PNG of a vector picture is taken without asking for the SVG',
    got.site.picture === 'image/png' && !got.site.calls.includes('/uploads/ab/cd/image/abcdpng.svg'), got.site);
check('a file the site does not have gives nothing', got.site.none === null, got.site);
check('no error on the page', problems.length === 0, problems);
console.log(failed ? `${failed} FAILED` : 'all ok');
process.exit(failed ? 1 : 0);
