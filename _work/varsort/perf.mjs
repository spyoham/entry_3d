// how long a big work takes to open with and without the extension (real page, nothing saved)
import { createRequire } from 'node:module';
const require = createRequire('E:/entry_3d/entry-vibe-coding/package.json');
const { chromium } = require('@playwright/test');
const SRC = 'E:/entry_3d/엔트리 변수 리스트 정렬/varsort.js';
const THREADS = +process.argv[2] || 300, PER = +process.argv[3] || 200, N = +process.argv[4] || 1500;
for (const withExt of [false, true]) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  if (withExt) await ctx.addInitScript({ path: SRC });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.goto('https://playentry.org/ws/new', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof Entry !== 'undefined' && Entry.variableContainer && Entry.playground && Entry.playground.object && Entry.isLoadProject === true, null, { timeout: 90000 });
  await page.waitForTimeout(2000);
  const r = await page.evaluate(([THREADS, PER, N]) => {
    const project = Entry.exportProject();
    const variables = [], threads = [];
    for (let i = 0; i < N; i++) variables.push({ name: 'n' + i, id: 'b' + i.toString(36).padStart(3, '0'), variableType: i % 3 ? 'variable' : 'list', value: 0, array: [], visible: false, x: 0, y: 0 });
    let i = 0;
    for (let t = 0; t < THREADS; t++) {
      const th = [{ type: 'when_run_button_click', x: 50 + (t % 20) * 300, y: 50 + Math.floor(t / 20) * 400 }];
      for (let j = 0; j < PER; j++, i++) {
        const v = variables[(i * 7919) % N];
        th.push(v.variableType === 'list' ? { type: 'show_list', params: [v.id] } : { type: 'set_variable', params: [v.id, { type: 'calc_basic', params: [{ type: 'get_variable', params: [variables[1].id] }, 'PLUS', { type: 'number', params: ['1'] }] }] });
      }
      threads.push(th);
    }
    const o2 = JSON.parse(JSON.stringify(project.objects[0]));
    o2.id = 'big2'; o2.name = '큰 것'; o2.script = JSON.stringify(threads);
    project.objects[0].script = '[]';
    project.objects.push(o2);
    project.functions = [];
    project.variables = variables;
    const t0 = performance.now();
    Entry.clearProject(); Entry.loadProject(project);
    const tLoad = performance.now() - t0;
    let blocks = 0; for (const o of Entry.container.getAllObjects()) blocks += o.script.getBlockList().length;
    let tCount = null;
    if (window.__entryVarSort) { const t1 = performance.now(); window.__entryVarSort.counts(); tCount = Math.round(performance.now() - t1); }
    return { tLoad: Math.round(tLoad), blocks, tCount, first: Entry.variableContainer.variables_[0].name_, selected: Entry.playground.object && Entry.playground.object.name };
  }, [THREADS, PER, N]);
  console.log(withExt ? 'with   ' : 'without', JSON.stringify(r));
  if (withExt) {
    const t = await page.evaluate(() => { Entry.playground.changeViewMode('variable'); Entry.variableContainer.selectFilter('variable'); const t0 = performance.now(); Entry.variableContainer.updateList(); return Math.round(performance.now() - t0); });
    await page.waitForTimeout(500);
    console.log('        redraw of the 변수 tab', t, 'ms, handles', await page.evaluate(() => document.querySelectorAll('.evs-handle').length));
  }
  await browser.close();
}
