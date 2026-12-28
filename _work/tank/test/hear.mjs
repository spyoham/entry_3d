// What is heard: put into the page before it starts, it writes down everything that goes to the loudspeakers, in the thread of the sound itself (nothing is lost when the page is busy). test/play.mjs with HEAR=file.wav
import fs from 'node:fs';
export function tap() {
    const connect = AudioNode.prototype.connect, code = 'registerProcessor("tap", class extends AudioWorkletProcessor { constructor() { super(); this.b = new Float32Array(9600); this.n = 0; } process(i) { const l = i[0][0], r = i[0][1] ?? l, k = l ? l.length : 128; for (let j = 0; j < k; j++) { this.b[this.n++] = l ? l[j] : 0; this.b[this.n++] = r ? r[j] : 0; if (this.n === this.b.length) { this.port.postMessage(this.b); this.b = new Float32Array(9600); this.n = 0; } } return true; } });';
    window.heard = { rate: 0, parts: [], time: () => window.heard.parts.length * 4800 / (window.heard.rate || 48000) };
    AudioNode.prototype.connect = function (to, ...a) {
        const r = connect.call(this, to, ...a), c = this.context;
        if (to === c.destination && !c.tapped) { c.tapped = true; window.heard.rate = c.sampleRate; window.heard.ctx = c; const from = this; c.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))).then(() => { const n = new AudioWorkletNode(c, 'tap', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 2, channelCountMode: 'explicit' }), o = c.createGain(); o.gain.value = 0; n.port.onmessage = (e) => window.heard.parts.push(e.data); connect.call(from, n); connect.call(n, o); connect.call(o, c.destination); }, (e) => console.warn('tap', e.message)); }
        return r;
    };
}
export async function save(page, file) {
    const d = await page.evaluate(() => { const n = window.heard.parts.length, a = new Int16Array(n * 9600); let p = 0, over = 0; for (const b of window.heard.parts) for (const v of b) { if (Math.abs(v) > 1) over++; a[p++] = Math.max(-1, Math.min(1, v)) * 32767; } const u = new Uint8Array(a.buffer); let t = ''; for (let i = 0; i < u.length; i += 30000) t += String.fromCharCode(...u.subarray(i, i + 30000)); return { rate: window.heard.rate, over, t: btoa(t) }; });
    const x = Buffer.from(d.t, 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + x.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(d.rate, 24); h.writeUInt32LE(d.rate * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(x.length, 40);
    fs.writeFileSync(file, Buffer.concat([h, x])); console.log(`heard ${(x.length / 4 / d.rate).toFixed(1)} s, ${d.over} samples too loud`, file);
}
