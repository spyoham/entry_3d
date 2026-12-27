// Reference photos of Wikimedia Commons, only to look at (nothing of them goes into the work):
//   node commons.mjs search "words" ["more words" …] | node commons.mjs get dir width "File name" ["File name" …]
import fs from 'node:fs';
const [, , what, ...rest] = process.argv;
const headers = { 'User-Agent': 'Mozilla/5.0 (reference lookup)' };
const api = async (o) => {
    const u = new URL('https://commons.wikimedia.org/w/api.php');
    for (const [k, v] of Object.entries({ format: 'json', action: 'query', ...o })) u.searchParams.set(k, v);
    for (let i = 0; i < 6; i++) {
        const j = await fetch(u, { headers, signal: AbortSignal.timeout(8000) }).then((r) => r.json()).catch(() => null);
        if (j && !j.error && j.query) return j;
        await new Promise((f) => setTimeout(f, 1200 + 900 * i));
    }
    return {};
};
if (what === 'search') for (const q of rest) {
    const j = await api({ generator: 'search', gsrnamespace: 6, gsrlimit: 24, gsrsearch: q, prop: 'imageinfo', iiprop: 'size|extmetadata', iiextmetadatafilter: 'LicenseShortName' });
    console.log(`== ${q}`);
    for (const p of Object.values(j.query?.pages ?? {})) { const i = p.imageinfo?.[0]; if (/\.(jpe?g|png)$/i.test(p.title)) console.log(`${i?.width}x${i?.height} ${i?.extmetadata?.LicenseShortName?.value} | ${p.title.slice(5)}`); }
} else {
    const [dir, width, ...names] = rest;
    const j = await api({ titles: names.map((n) => 'File:' + n).join('|'), prop: 'imageinfo', iiprop: 'url', iiurlwidth: width });
    await Promise.all(Object.values(j.query?.pages ?? {}).map(async (p, k) => {
        const i = p.imageinfo?.[0];
        if (!i) return console.log('none:', p.title);
        const r = await fetch(i.thumburl ?? i.url, { headers, signal: AbortSignal.timeout(40000) });
        const to = `${dir}/${p.title.slice(5).replace(/[^\w.-]+/g, '_').slice(-60)}`;
        fs.writeFileSync(to, Buffer.from(await r.arrayBuffer()));
        console.log(r.status, to);
    }));
}
