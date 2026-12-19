// Writes src/expdata.js: the tables Entry's expansion blocks look their dropdown values up in (the
// area codes of the weather and festival blocks, the names of the months), read from the engine
// the site serves. Run again when Entry adds an area:   node tools/expdata.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { openRealEntry } from '../test/real/entry.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const real = await openRealEntry();
const page = await real.context.newPage();
await page.goto(pathToFileURL(path.join(here, '../../entperf/entperf.html')).href);
await page.waitForFunction(() => window.entperf && window.entperf.ready, null, { timeout: 240000 });
const frame = page.frames().find((f) => f !== page.mainFrame());
const data = await frame.evaluate(() => {
    const X = window.Entry.EXPANSION_BLOCK;
    const L = window.Lang.Blocks;
    return {
        weather: { areas: X.weather.locationMap, byDay: X.weather.propertyMap, byHour: X.weather.propertyHourMap, none: X.weather.defaultData },
        festival: { areas: X.festival.locationMap, months: X.festival.monthMap, fields: X.festival.infoTypeMap },
        conduct: { disaster: X.behaviorConductDisaster.apiType, lifeSafety: X.behaviorConductLifeSafety.apiType },
        // undefined in the engine's own language table when it has no such entry: the block then gives undefined too
        words: { noData: L.no_data, deprecated: L.deprecated, alertInfo: L.disasterAlertTypeInfo, alertExigency: L.disasterAlertTypeExigency, alertUrgency: L.disasterAlertTypeUrgency },
    };
});
await real.close();
const text = `// Made by tools/expdata.mjs from the engine playentry.org serves (entryjs, Apache License 2.0): the
// tables Entry's expansion blocks look their dropdown values up in. Not written by hand.
export const EXP = ${JSON.stringify(data, null, 1).replace(/\n\s+/g, ' ')};
`;
fs.writeFileSync(path.join(here, '../src/expdata.js'), text);
console.log(`src/expdata.js: ${text.length} bytes, ${Object.keys(data.weather.areas).length} weather areas, ${Object.keys(data.festival.areas).length} festival areas, words ${JSON.stringify(data.words)}`);
