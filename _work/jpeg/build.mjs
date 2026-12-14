// Builds the JPEG loader: the decoder, the screen around it and the sample film -> .ent
//   node sample.mjs                         (once: draws the sample film, data/sample.mjpeg)
//   node build.mjs [out.ent] [--no-sample]
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { pack, sprite, textBox, NAME, VERSION } from './lib.mjs';

const HERE = path.dirname(url.fileURLToPath(import.meta.url));
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const ITEM = 6000;          // characters an item of the sample (a multiple of four)
export const SAMPLE = path.join(HERE, 'data', 'sample.mjpeg');
// which of the work's speeds (CAPS in main.js) the sample is made for: 10 pictures a second
const SAMPLE_CAP = 3;
// sending through the real-time list: characters a piece (a multiple of four), pieces on their way
// at a time, and the longest file
const CHUNK = 8000, WINDOW = 24, SEND_MAX = 8 * 1048576;
// A script gets one item a frame into a real-time list (the block gives the frame away), so the
// pieces are sent by this many scripts, each taking the next piece that nobody has taken.
const WORKERS = 4;
// the brush's screen, for runners without a screen of pixels: squares across and down
const PEN_W = 160, PEN_H = 90;
const worker = `
on('start', 'net', function () {
    let k = 0;
    for (;;) {
        k = 0;
        while (k < nK && nTx == 3 && nTxSent < nTxChunks && nTxSent - nTxAck < NWIN) {
            k++;
            nTxSent++;
            NET.push(str('J', nTxId, 10000 + nTxSent, txChunk(nTxSent)));
        }
    }
});
`;

/** Bytes as the work's text items: three bytes are four characters. */
export function toItems(bytes) {
    const padded = Buffer.concat([bytes, Buffer.alloc((3 - (bytes.length % 3)) % 3)]);
    const text = padded.toString('base64');
    const items = [];
    for (let i = 0; i < text.length; i += ITEM) items.push(text.slice(i, i + ITEM));
    return items;
}

export function buildWork(out, { sample = true, name } = {}) {
    const items = sample ? toItems(fs.readFileSync(SAMPLE)) : [];
    // front to back
    const objects = [
        textBox('tip', 0, 0, 440, 40, 13, { visible: false, bgColor: '#141a26', textAlign: 1 }),
        textBox('info', 0, -109, 480, 52, 8, { visible: false, bgColor: '#000000', colour: '#ffffff' }),
        sprite('main'),
        sprite('net'),
        sprite('pen'),
    ];
    return pack(out, { files: ['net.js', 'stream.js', 'pen.js', 'main.js'], objects, name: name ?? `${NAME} v${VERSION}`, lists: { SMP: items }, realTime: ['NET'], extra: worker.repeat(WORKERS),
        more: { B64, SMPCAP: SAMPLE_CAP, NCH: CHUNK, NWIN: WINDOW, NTXMAX: SEND_MAX, PGW: PEN_W, PGH: PEN_H } });
}

if (process.argv[1] && import.meta.url === url.pathToFileURL(path.resolve(process.argv[1])).href) {
    const out = process.argv.find((a, i) => i >= 2 && !a.startsWith('--')) || path.join(HERE, 'jpeg.ent');
    console.log('wrote', out, JSON.stringify(buildWork(out, { sample: !process.argv.includes('--no-sample') }).stats));
}
