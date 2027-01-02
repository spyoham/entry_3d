// 엔트리 AI 키트(만든이: spyoham)의 tools/build.mjs 에서 옮긴 것: 소리의 길이
export function mp3Duration(buf) {
    const RATES = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };         // (3: MPEG 1, 2: MPEG 2, 0: MPEG 2.5)
    const ONE = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], TWO = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
    let at = buf.toString('latin1', 0, 3) === 'ID3' ? 10 + ((buf[6] & 127) << 21) + ((buf[7] & 127) << 14) + ((buf[8] & 127) << 7) + (buf[9] & 127) : 0, seconds = 0, lost = 0;
    while (at + 4 <= buf.length && lost < 4096) {
        const version = (buf[at + 1] >> 3) & 3, layer = (buf[at + 1] >> 1) & 3, kbps = (version === 3 ? ONE : TWO)[buf[at + 2] >> 4], rate = RATES[version]?.[(buf[at + 2] >> 2) & 3];
        if (buf[at] !== 255 || (buf[at + 1] & 224) !== 224 || layer !== 1 || !kbps || !rate) { at++; lost++; continue; }
        const samples = version === 3 ? 1152 : 576, long = Math.floor((samples / 8) * kbps * 1000 / rate) + ((buf[at + 2] >> 1) & 1);
        // (the first frame may only tell about the others)
        if (!(seconds === 0 && /Xing|Info/.test(buf.toString('latin1', at, at + 60)))) seconds += samples / rate;
        at += long;
        lost = 0;
    }
    return Math.round(seconds * 100) / 100;
}
export function wavDuration(buf) {
    if (buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF') return 0;
    const byteRate = buf.readUInt32LE(28);
    let at = 12;
    while (at + 8 <= buf.length) {
        const id = buf.toString('ascii', at, at + 4), size = buf.readUInt32LE(at + 4);
        if (id === 'data') return byteRate ? Math.round((Math.min(size, buf.length - at - 8) / byteRate) * 100) / 100 : 0;
        at += 8 + size + (size & 1);
    }
    return 0;
}
