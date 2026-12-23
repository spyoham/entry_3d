// Runs works in the player page with a real graphics card and says what became of their $GPU functions.
//   node gpu/run.mjs [--seconds 8] [--shot out.png] [--off] [--software] [--threads 0] [--every 1000] work.ent ...
import path from 'node:path';
import { createRequire } from 'node:module';
import { serveSources } from '../test/real/mine.mjs';
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const files = args.filter((a, i) => /\.(ent|json)$/.test(a) && args[i - 1] !== '--shot');
const { chromium } = createRequire(new URL('../../../entry-vibe-coding/package.json', import.meta.url))('playwright');
const served = await serveSources();
const browser = await chromium.launch(args.includes('--software') ? { headless: true, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] }
    : { headless: true, channel: 'chromium', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--disable-gpu-shader-disk-cache'] });
const page = await browser.newPage({ viewport: { width: 1000, height: 720 } });
page.on('console', (m) => { if (['warning', 'error'].includes(m.type())) console.log('  ', m.text().slice(0, 600)); });
page.on('pageerror', (e) => console.log('   error', e.message));
for (const file of files) {
    console.log(path.basename(file));
    await page.goto(`${served.base}/player.html?mode=js&threads=${opt('threads', '1')}${args.includes('--off') ? '&webgl=0' : ''}`);
    await page.setInputFiles('#file', file);
    await page.waitForFunction(() => window.player?.vm && !document.querySelector('.ea-cover button').hidden, null, { timeout: 60000 });
    await page.click('.ea-cover button');
    const every = Number(opt('every', 1000));
    for (let t = 0; t < Number(opt('seconds', 8)) * 1000; t += every) {
        await page.waitForTimeout(every);
        console.log(`   ${((t + every) / 1000).toFixed(1)} s  ${await page.evaluate(() => `${player.info.textContent}   ${(player.vm.gpu?.loops ?? []).map((s) => `${s.state} runs ${s.runs} rate ${s.rate.toFixed(3)} compile ${s.program?.took?.toFixed(0)}`)}`)}`);
    }
    console.log('   ' + (await page.evaluate(() => `${player.info.title}\n${player.vm.errors.map((e) => e.message)}`)).replaceAll('\n', '\n   '));
    if (opt('shot')) await page.locator('.ea-player').screenshot({ path: opt('shot') });
}
await browser.close();
served.close?.();
process.exit(0);
