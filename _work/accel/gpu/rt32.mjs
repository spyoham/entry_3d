// Ray tracer v2.0: the resting picture of every place, no random rays, written to a file: ACCEL=... node rt32.mjs out.bin
import fs from 'node:fs';
import url from 'node:url';
const RT2 = decodeURIComponent(new URL('../../../엔트리 레이트레이서 v2.0.ent', import.meta.url).pathname).replace(/^\/(?=\w:)/, '');
const { start } = await import('../../rt2/test/lib.mjs');
const w = await start(RT2);
const parts = [];
for (const view of [1, 3, 5, 7]) for (const tod of [0, 2]) { w.still({ view, tod, res: 1, samples: 0 }); const s = w.screen(); parts.push(s.rgb); if (parts.length === 1) console.log(`${s.w}x${s.h}`); }
fs.writeFileSync(process.argv[2], Buffer.concat(parts));
process.exit(0);
