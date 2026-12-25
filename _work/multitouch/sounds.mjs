// The sounds, worked out here (nothing recorded) and written as mp3 into snd/ (the Entry site plays mp3 only).
//   node sounds.mjs
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import cp from 'node:child_process';
const HERE = path.dirname(url.fileURLToPath(import.meta.url));
const DIR = path.join(HERE, 'snd');
fs.mkdirSync(DIR, { recursive: true });
const FFMPEG = fs.existsSync('E:/ffmpeg-7.0.1-full_build/bin/ffmpeg.exe') ? 'E:/ffmpeg-7.0.1-full_build/bin/ffmpeg.exe' : 'ffmpeg';
const SR = 44100;

function write(name, sec, f) {
    const n = Math.round(sec * SR), b = Buffer.alloc(44 + n * 2);
    b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
    b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
    let top = 0;
    for (let i = 0; i < n; i++) {
        const t = i / SR, v = f(t) * Math.min(1, t / 0.003) * Math.min(1, (sec - t) / 0.06);
        top = Math.max(top, Math.abs(v));
        b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32700), 44 + i * 2);
    }
    cp.execFileSync(FFMPEG, ['-v', 'error', '-y', '-f', 'wav', '-i', 'pipe:0', '-ac', '1', '-b:a', '96k', path.join(DIR, name + '.mp3')], { input: b });
    return top;
}
const S = (f, t) => Math.sin(2 * Math.PI * f * t);
// an electric piano: a few partials, the high ones gone sooner. Quiet enough that several at once do not clip
const HZ = [261.63, 293.66, 329.63, 349.23, 392.0, 440.0, 493.88, 523.25];
const tops = HZ.map((f, k) => write(`note${k + 1}`, 1.8, (t) => 0.27 * (Math.exp(-2.6 * t) * S(f, t) + 0.42 * Math.exp(-3.6 * t) * S(2 * f, t) + 0.2 * Math.exp(-5 * t) * S(3 * f, t) + 0.12 * Math.exp(-8 * t) * S(4 * f, t) + 0.1 * Math.exp(-22 * t) * S(9.2 * f, t))));
write('hit', 0.12, (t) => 0.5 * Math.exp(-38 * t) * (S(520, t) + 0.4 * S(1040, t)));
write('wall', 0.1, (t) => 0.35 * Math.exp(-45 * t) * S(330, t));
write('point', 0.5, (t) => 0.4 * Math.exp(-6 * t) * (t < 0.12 ? S(440, t) : S(294, t)));
write('win', 1.1, (t) => { const k = Math.min(3, Math.floor(t / 0.13)); return 0.35 * Math.exp(-5 * (t - k * 0.13)) * (S([523.25, 659.25, 783.99, 1046.5][k], t) + 0.3 * S(2 * [523.25, 659.25, 783.99, 1046.5][k], t)); });
console.log('loudest point of a note', Math.max(...tops).toFixed(2), '-', fs.readdirSync(DIR).length, 'sounds');
