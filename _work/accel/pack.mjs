// Packs the extension for the Chrome Web Store: a zip with manifest.json at its top (the store
// does not take a zip whose files sit in a folder), names with forward slashes, in UTF-8.
//   node _work/accel/pack.mjs [--out <file.zip>]
// Run build.mjs first. What goes in: everything in 엔트리 가속기/ but the README. The zip is
// written to the top of the repository as "엔트리 가속기 v<version> 웹스토어.zip".
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '../../엔트리 가속기');
const args = process.argv.slice(2);
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
const out = args.includes('--out') ? path.resolve(args[args.indexOf('--out') + 1]) : path.join(here, '../..', `엔트리 가속기 v${manifest.version} 웹스토어.zip`);
const LEFT_OUT = new Set(['README.md']);

/** Every file under dir as a path with forward slashes, sorted (manifest.json first). */
function filesOf(dir, prefix = '') {
    const list = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        // (_metadata/ is written there by Chrome when it loads the folder with its rules; the store takes no such name)
        if (/^[._]/.test(entry.name)) continue;
        const name = prefix + entry.name;
        if (entry.isDirectory()) list.push(...filesOf(path.join(dir, entry.name), name + '/'));
        else if (!LEFT_OUT.has(name)) list.push(name);
    }
    return list;
}
const names = filesOf(root).sort((a, b) => (a === 'manifest.json' ? -1 : b === 'manifest.json' ? 1 : a < b ? -1 : a > b ? 1 : 0));

// what the manifest names must be there
const named = [manifest.action?.default_popup, ...Object.values(manifest.icons ?? {}), ...Object.values(manifest.action?.default_icon ?? {}),
    ...(manifest.content_scripts ?? []).flatMap((c) => c.js ?? []), ...(manifest.sandbox?.pages ?? []), manifest.background?.service_worker,
    ...(manifest.declarative_net_request?.rule_resources ?? []).map((r) => r.path)].filter(Boolean);
for (const file of named) if (!names.includes(file)) throw new Error(`the manifest names ${file}, which is not in the folder`);
if (!manifest.icons?.['128']) throw new Error('the store asks for a 128 pixel icon');
// the copy of src/ must be the one of _work/accel/src (build.mjs)
for (const f of fs.readdirSync(path.join(here, 'src')).filter((x) => x.endsWith('.js'))) {
    const a = fs.readFileSync(path.join(here, 'src', f));
    const b = fs.existsSync(path.join(root, 'src', f)) ? fs.readFileSync(path.join(root, 'src', f)) : null;
    if (!b || !a.equals(b)) throw new Error(`엔트리 가속기/src/${f} is not the one of _work/accel/src: run build.mjs first`);
}

/* a zip, written by hand: local headers, the files deflated, the central directory */
const now = new Date();
const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
const parts = [];
const central = [];
let offset = 0;
let plain = 0;
for (const name of names) {
    const data = fs.readFileSync(path.join(root, name));
    const packed = zlib.deflateRawSync(data, { level: 9 });
    const stored = packed.length >= data.length; // a picture does not get smaller
    const body = stored ? data : packed;
    const nameBytes = Buffer.from(name, 'utf8');
    const crc = zlib.crc32(data);
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0);
    head.writeUInt16LE(20, 4);              // version needed
    head.writeUInt16LE(0x0800, 6);          // names are UTF-8
    head.writeUInt16LE(stored ? 0 : 8, 8);  // method
    head.writeUInt16LE(dosTime, 10);
    head.writeUInt16LE(dosDate, 12);
    head.writeUInt32LE(crc, 14);
    head.writeUInt32LE(body.length, 18);
    head.writeUInt32LE(data.length, 22);
    head.writeUInt16LE(nameBytes.length, 26);
    head.writeUInt16LE(0, 28);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(20, 4);             // made by
    entry.writeUInt16LE(20, 6);             // version needed
    entry.writeUInt16LE(0x0800, 8);
    entry.writeUInt16LE(stored ? 0 : 8, 10);
    entry.writeUInt16LE(dosTime, 12);
    entry.writeUInt16LE(dosDate, 14);
    entry.writeUInt32LE(crc, 16);
    entry.writeUInt32LE(body.length, 20);
    entry.writeUInt32LE(data.length, 24);
    entry.writeUInt16LE(nameBytes.length, 28);
    entry.writeUInt32LE(offset, 42);
    parts.push(head, nameBytes, body);
    central.push(entry, nameBytes);
    offset += head.length + nameBytes.length + body.length;
    plain += data.length;
}
const dir = Buffer.concat(central);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(names.length, 8);
end.writeUInt16LE(names.length, 10);
end.writeUInt32LE(dir.length, 12);
end.writeUInt32LE(offset, 16);
fs.writeFileSync(out, Buffer.concat([...parts, dir, end]));
console.log(`${manifest.name} ${manifest.version}: ${names.length} files, ${(plain / 1024).toFixed(0)} KB -> ${(fs.statSync(out).size / 1024).toFixed(0)} KB\n${out}`);
