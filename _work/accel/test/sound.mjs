// Sound in the player page: a work with one generated sound (a 0.5 s tone); the output of the
// player's audio is watched with an analyser.
//   node test/sound.mjs [--mode js]
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serveSources } from './real/mine.mjs';
import { Project, B, n, setv, onStart, waitSec } from './real/build.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(here, '../../../entry-vibe-coding/package.json'));
const { chromium } = require('playwright');
const args = process.argv.slice(2);
const mode = args.includes('--mode') ? args[args.indexOf('--mode') + 1] : 'entry';

const p = new Project('sound');
const v = {};
for (const name of ['dur', 'step', 'vol']) v[name] = p.variable(name, 0);
const snd = () => B('get_sounds', ['snd1', null]);
p.object('o', [onStart(
    setv(v.dur, B('get_sound_duration', [null, 'snd1', null])),
    B('sound_something_with_block', [snd(), null]),
    setv(v.step, 1),
    waitSec(1),
    setv(v.step, 2),
    B('sound_something_wait_with_block', [snd(), null]),
    setv(v.step, 3),
    B('sound_volume_change', [n(-50), null]),
    setv(v.vol, B('get_sound_volume', [null, null])),
    waitSec(0.2),
    B('sound_something_with_block', [snd(), null]),
    setv(v.step, 4),
    waitSec(0.3),
    B('sound_silent_all', ['all', null]),
    setv(v.step, 5),
)]);
const project = p.json();
project.objects[0].sprite.sounds.push({ id: 'snd1', name: 'tone', duration: 0.5, ext: '.wav', filename: 'tone0000', fileurl: 'tone.wav' });

let failed = 0;
const ok = (cond, name, extra) => { if (!cond) failed++; console.log(cond ? '  ok  ' : '  FAIL', name, cond || extra === undefined ? '' : JSON.stringify(extra).slice(0, 400)); };
const served = await serveSources();
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
try {
    const page = await browser.newPage({ viewport: { width: 1000, height: 720 } });
    const problems = [];
    page.on('pageerror', (e) => problems.push(e.message));
    await page.goto(`${served.base}/player.html?mode=${mode}`);
    await page.waitForFunction(() => window.openProject);
    await page.evaluate(async (project) => {
        const tone = () => { // 0.5 s of 440 Hz, 16-bit mono
            const rate = 22050; const count = rate / 2;
            const bytes = new DataView(new ArrayBuffer(44 + count * 2));
            const put = (at, text) => { for (let i = 0; i < text.length; i++) bytes.setUint8(at + i, text.charCodeAt(i)); };
            put(0, 'RIFF'); bytes.setUint32(4, 36 + count * 2, true); put(8, 'WAVEfmt '); bytes.setUint32(16, 16, true);
            bytes.setUint16(20, 1, true); bytes.setUint16(22, 1, true); bytes.setUint32(24, rate, true); bytes.setUint32(28, rate * 2, true);
            bytes.setUint16(32, 2, true); bytes.setUint16(34, 16, true); put(36, 'data'); bytes.setUint32(40, count * 2, true);
            for (let i = 0; i < count; i++) bytes.setInt16(44 + i * 2, Math.round(Math.sin((i / rate) * 440 * 2 * Math.PI) * 20000), true);
            return new Blob([bytes.buffer], { type: 'audio/wav' });
        };
        await window.openProject(project, (asset, kind) => (kind === 'sound' ? tone() : null));
    }, project);
    await page.waitForFunction(() => !document.querySelector('.ea-cover button').hidden);
    await page.click('.ea-cover button');
    // the loudest sample the player puts out, read every 30 ms
    await page.evaluate(() => {
        const audio = window.player.audio;
        const tap = audio.ctx.createAnalyser();
        tap.fftSize = 2048;
        audio.gain.connect(tap);
        const data = new Float32Array(tap.fftSize);
        window.heard = [];
        setInterval(() => {
            tap.getFloatTimeDomainData(data);
            let peak = 0;
            for (const x of data) peak = Math.max(peak, Math.abs(x));
            const vars = Object.fromEntries(window.tessvm.vm.variables.map((x) => [x.name, x.value]));
            window.heard.push({ step: vars.step, peak, voices: audio.playing.size, gain: audio.gain.gain.value });
        }, 30);
    });
    await page.waitForFunction(() => window.heard.some((h) => h.step === 5), null, { timeout: 15000 });
    await page.waitForTimeout(300);
    const r = await page.evaluate(() => ({ heard: window.heard, state: window.player.audio.ctx.state,
        vars: Object.fromEntries(window.tessvm.vm.variables.map((x) => [x.name, x.value])), errors: window.tessvm.vm.errors.map((e) => e.message) }));
    const during = (step) => r.heard.filter((h) => h.step === step);
    const loud = (list) => Math.max(0, ...list.map((h) => h.peak));
    ok(r.state === 'running', 'the audio is running', r.state);
    ok(Math.abs(r.vars.dur - 0.5) < 0.02, 'the length of the sound is read', r.vars.dur);
    ok(loud(during(1)) > 0.3, 'a sound is heard after "play"', loud(during(1)));
    const s1 = during(1);
    ok(s1.length > 25 && s1.slice(-8).every((h) => h.peak < 0.01 && h.voices === 0), 'it ends by itself after its 0.5 s', s1.slice(-8));
    ok(loud(during(2)) > 0.3, 'a sound is heard during "play and wait"', loud(during(2)));
    ok(r.vars.vol === 50, 'the volume changes', r.vars.vol);
    const half = loud(during(4).slice(3));
    ok(half > 0.2 && half < 0.4, 'at half volume it is half as loud', during(4));
    const waited = during(2).length * 30;
    ok(waited > 400 && waited < 750, '"play and wait" waits for the end of the sound (0.5 s)', waited);
    const s5 = during(5).slice(3);
    ok(s5.length > 3 && s5.every((h) => h.peak < 0.01 && h.voices === 0), '"stop all sounds" stops it', s5.slice(0, 5));
    ok(r.errors.length === 0 && problems.length === 0, 'no errors', [...r.errors, ...problems]);
} finally {
    await browser.close();
    await served.close();
}
console.log(failed ? `${failed} failed` : 'all ok');
process.exit(failed ? 1 : 0);
