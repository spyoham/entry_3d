// 엔트리 변수·리스트 정렬 확장 시험: 실제 만들기 화면(playentry.org/ws/new, 로그인 없이)에
// varsort.js를 확장과 같은 때(문서 시작, 페이지 세계)에 넣고 돌려 본다. 아무것도 저장하지 않는다.
//   node test.mjs            전부
//   node test.mjs --ext      확장 폴더를 크롬에 실제로 올려서 켜지는지만
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import os from 'node:os';
const require = createRequire('E:/entry_3d/entry-vibe-coding/package.json');
const { chromium } = require('@playwright/test');
const HERE = path.dirname(url.fileURLToPath(import.meta.url));
const EXT = path.resolve(HERE, '../../엔트리 변수 리스트 정렬');
const SRC = path.join(EXT, 'varsort.js');
const SHOTS = path.join(HERE, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });

let failed = 0, passed = 0;
function ok(cond, name, extra) {
  if (cond) { passed++; console.log('  ok  ', name); }
  else { failed++; console.log('  FAIL', name, extra !== undefined ? JSON.stringify(extra) : ''); }
}
const eq = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, { got: a, want: b });

async function openWs(page) {
  await page.goto('https://playentry.org/ws/new', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof Entry !== 'undefined' && Entry.variableContainer && Entry.playground && Entry.playground.object && Entry.isLoadProject === true, null, { timeout: 90000 });
  await page.waitForTimeout(2500);
  // the first-visit guide covers the left half: close it
  await page.evaluate(() => {
    for (const e of document.querySelectorAll('div')) {
      if (e.children.length === 0 && /^\d\/\d$/.test(e.textContent.trim())) {
        let p = e; for (let i = 0; i < 4 && p.parentElement; i++) p = p.parentElement;
        const x = p.querySelector('button, a, [role=button]');
        if (x) x.click();
      }
    }
  });
  await page.mouse.click(410, 651);
  await page.waitForTimeout(400);
}

// In the page: a work with variables and lists used a known number of times, loaded as the site does.
// uses: { name: [inObjectCode, inFunction] }
function buildAndLoad({ vars, lists, extraObjectLocal }) {
  const mkId = (() => { let n = 0; return (p) => p + (n++).toString(36).padStart(3, '0'); })();
  const project = Entry.exportProject();
  const obj = project.objects[0];
  project.objects = [obj];
  const variables = [], ids = {};
  for (const [name] of vars) { const id = ids[name] = mkId('v'); variables.push({ name, id, variableType: 'variable', value: 0, visible: false, x: 0, y: 0 }); }
  for (const [name] of lists) { const id = ids[name] = mkId('l'); variables.push({ name, id, variableType: 'list', array: [], visible: false, x: 0, y: 0, width: 100, height: 120 }); }
  if (extraObjectLocal) for (const name of extraObjectLocal) { const id = ids[name] = mkId('v'); variables.push({ name, id, variableType: 'variable', value: 0, visible: false, object: obj.id, x: 0, y: 0 }); }
  // a block of the given type naming the id in its 변수/리스트 dropdown, other slots filled with numbers
  const use = (type, id) => ({ type, params: Entry.block[type].params.map((p) => (p.menuName === 'variables' || p.menuName === 'lists' ? id : p.type === 'Block' ? { type: 'number', params: ['1'] } : null)) });
  const vTypes = ['set_variable', 'change_variable', 'show_variable', 'hide_variable'];
  const lTypes = ['add_value_to_list', 'remove_value_from_list', 'show_list', 'hide_list'];
  const thread = [{ type: 'when_run_button_click' }], fthread = [];
  let k = 0;
  const put = (isList, id, n, into) => {
    for (let i = 0; i < n; i++) {
      const types = isList ? lTypes : vTypes;
      let b = use(types[k++ % types.length], id);
      if (k % 3 === 0) b = { type: 'repeat_basic', params: [{ type: 'number', params: ['2'] }], statements: [[b]] }; // inside a C block
      if (!isList && k % 4 === 0) b = { type: 'set_variable', params: [ids.__sink, { type: 'calc_basic', params: [{ type: 'get_variable', params: [id] }, 'PLUS', { type: 'number', params: ['1'] }] }] }; // as a value, nested
      into.push(b);
    }
  };
  // a variable that only receives nested values (its own count is known: the number of nested uses)
  ids.__sink = mkId('v'); variables.push({ name: '받는곳', id: ids.__sink, variableType: 'variable', value: 0, visible: false, x: 0, y: 0 });
  for (const [name, a, f] of vars) { put(false, ids[name], a, thread); put(false, ids[name], f || 0, fthread); }
  for (const [name, a, f] of lists) { put(true, ids[name], a, thread); put(true, ids[name], f || 0, fthread); }
  if (extraObjectLocal) extraObjectLocal.forEach((name, i) => put(false, ids[name], i + 1, thread));
  // a text that happens to spell a variable's id: not a use
  thread.push({ type: 'set_variable', params: [ids.__sink, { type: 'text', params: [ids[vars[0][0]]] }] });
  obj.script = JSON.stringify([thread]);
  const fid = 'fn01';
  project.functions = [{ id: fid, type: 'normal', localVariables: [], useLocalVariables: false,
    content: JSON.stringify([[{ type: 'function_create', params: [{ type: 'function_field_label', params: ['함수', null] }, null], statements: [fthread] }]]) }];
  project.variables = variables.concat(project.variables.filter((v) => v.variableType === 'timer' || v.variableType === 'answer'));
  Entry.clearProject();
  Entry.loadProject(project);
  return ids;
}
const names = (page, kind) => page.evaluate((k) => Entry.variableContainer[k === 'list' ? 'lists_' : 'variables_'].map((v) => v.name_), kind);
const state = (page) => page.evaluate(() => window.__entryVarSort.state());

async function showTab(page, tab) {
  await page.evaluate((t) => { Entry.playground.changeViewMode('variable'); Entry.variableContainer.selectFilter(t); Entry.variableContainer.select(null); }, tab);
  await page.waitForTimeout(150);
}
async function handleBox(page, kind, name) {
  return page.evaluate(([k, n]) => {
    const v = Entry.variableContainer[k === 'list' ? 'lists_' : 'variables_'].find((x) => x.name_ === n);
    const h = v.listElement.querySelector('.evs-handle');
    h.scrollIntoView({ block: 'center' });
    const r = h.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, h: r.height, text: h.textContent };
  }, [kind, name]);
}
// drags name to just above (or below) the row of target
async function dragRow(page, kind, name, target, below) {
  const a = await handleBox(page, kind, name);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(a.x + 3, a.y + 8, { steps: 2 });
  const b = await page.evaluate(([k, n]) => {
    const v = Entry.variableContainer[k === 'list' ? 'lists_' : 'variables_'].find((x) => x.name_ === n);
    const r = v.listElement.firstElementChild.getBoundingClientRect();
    return { x: r.x + 18, top: r.top, bottom: r.bottom };
  }, [kind, target]);
  const y = below ? b.bottom - 6 : b.top + 6;
  await page.mouse.move(b.x, y, { steps: 8 });
  await page.waitForTimeout(80);
  const mid = await page.evaluate(() => ({ line: !!document.querySelector('.evs-line'), ghost: (document.querySelector('.evs-ghost') || {}).textContent, lineShown: document.querySelector('.evs-line') ? getComputedStyle(document.querySelector('.evs-line')).display : null }));
  await page.mouse.up();
  await page.waitForTimeout(250);
  return mid;
}

async function main() {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 2 });
  await ctx.addInitScript({ path: SRC });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'warning' && m.text().includes('엔트리 변수')) errors.push('warn: ' + m.text()); });
  await openWs(page);
  ok(await page.evaluate(() => !!window.__entryVarSort && Entry.loadProject.__evs === true), 'the script is in and loadProject is wrapped');

  console.log('\n[1] a work is opened: most used first');
  const VARS = [['가', 3, 0], ['나', 0, 0], ['다', 1, 1], ['라', 7, 2], ['마', 3, 0], ['바', 0, 0]];
  const LISTS = [['ㄱ', 1, 0], ['ㄴ', 5, 1], ['ㄷ', 0, 0], ['ㄹ', 2, 0]];
  await page.evaluate(buildAndLoad, { vars: VARS, lists: LISTS });
  const cnt = await page.evaluate(() => window.__entryVarSort.counts());
  const cv = Object.fromEntries(cnt.variable), cl = Object.fromEntries(cnt.list);
  eq([cv['가'], cv['나'], cv['다'], cv['라'], cv['마'], cv['바']], [3, 0, 2, 9, 3, 0], 'variable counts (object code + function, nested, in C blocks; a text spelling an id is not a use)');
  eq([cl['ㄱ'], cl['ㄴ'], cl['ㄷ'], cl['ㄹ']], [1, 6, 0, 2], 'list counts');
  const sink = cv['받는곳'];
  const vOrder = await names(page, 'variable');
  const want = [['가', 3], ['나', 0], ['다', 2], ['라', 9], ['마', 3], ['바', 0], ['받는곳', sink]].map(([n, c], i) => ({ n, c, i })).sort((a, b) => b.c - a.c || a.i - b.i).map((x) => x.n);
  eq(vOrder, want, 'variables in usage order, ties in the order they had');
  eq(await names(page, 'list'), ['ㄴ', 'ㄹ', 'ㄱ', 'ㄷ'], 'lists in usage order');
  eq(await page.evaluate(() => Entry.stateManager.isSaved()), true, 'opening does not count as a change');
  const st1 = await state(page);
  eq([st1.variable.mode, st1.list.mode], ['usage', 'usage'], 'both in usage mode');
  eq(st1.list.manual && st1.list.manual.length, 4, 'the order it had is remembered');
  eq(await page.evaluate(async () => (await Entry.container.getDropdownList('variables')).map((x) => x[0])), want, "a block's dropdown follows");
  eq(await page.evaluate(() => { const p = Entry.exportProject(); return p.variables.filter((v) => v.variableType === 'list').map((v) => v.name); }), ['ㄴ', 'ㄹ', 'ㄱ', 'ㄷ'], 'the saved work has the order');

  console.log('\n[2] the 속성 tab');
  await showTab(page, 'all');
  eq(await page.evaluate(() => [...document.querySelectorAll('.entryVariableAdd_box > .evs-bar .evs-label')].map((e) => e.textContent)), ['변수 순서', '리스트 순서'], '전체: both bars');
  await page.screenshot({ path: path.join(SHOTS, 'all.png'), clip: { x: 480, y: 122, width: 256, height: 700 } });
  await showTab(page, 'variable');
  eq(await page.evaluate(() => [...document.querySelectorAll('.entryVariableAdd_box > .evs-bar .evs-label')].map((e) => e.textContent)), ['변수 순서'], '변수: one bar');
  eq(await page.evaluate(() => [...document.querySelectorAll('.entryVariableAdd_box .attr_box > .list .evs-count')].map((e) => e.textContent)), want.map((n) => String(n === '받는곳' ? sink : cv[n])), 'each row shows its count');
  await page.screenshot({ path: path.join(SHOTS, 'variable.png'), clip: { x: 480, y: 122, width: 256, height: 700 } });
  await showTab(page, 'message');
  eq(await page.evaluate(() => document.querySelectorAll('.evs-bar').length), 0, '신호: none');
  await showTab(page, 'func');
  eq(await page.evaluate(() => document.querySelectorAll('.evs-bar').length), 0, '함수: none');
  await showTab(page, 'list');
  eq(await page.evaluate(() => [...document.querySelectorAll('.entryVariableAdd_box > .evs-bar .evs-label')].map((e) => e.textContent)), ['리스트 순서'], '리스트: one bar');
  eq(await page.evaluate(() => [...document.querySelectorAll('.evs-bar button.on')].map((e) => e.textContent)), ['많이 쓴 순'], 'the mode is marked');
  eq(await page.evaluate(() => document.querySelector('.evs-again').hidden), true, 'no ↻ while it is in order');

  console.log('\n[3] dragging');
  const mid = await dragRow(page, 'list', 'ㄷ', 'ㄴ', false);
  eq([mid.line, mid.ghost, mid.lineShown], [true, 'ㄷ', 'block'], 'a line and a label while dragging');
  eq(await names(page, 'list'), ['ㄷ', 'ㄴ', 'ㄹ', 'ㄱ'], 'dropped above the first row');
  eq((await state(page)).list, { mode: 'manual', manual: null }, 'dragging turns it to manual');
  eq(await page.evaluate(() => [...document.querySelectorAll('.evs-bar button.on')].map((e) => e.textContent)), ['직접 정한 순'], 'the bar shows it');
  eq(await page.evaluate(() => Entry.stateManager.isSaved()), false, 'now the work counts as changed');
  eq(await page.evaluate(() => document.querySelectorAll('.evs-line, .evs-ghost').length + (document.documentElement.classList.contains('evs-dragging') ? 1 : 0)), 0, 'nothing of the drag is left');
  await dragRow(page, 'list', 'ㄴ', 'ㄱ', true);
  eq(await names(page, 'list'), ['ㄷ', 'ㄹ', 'ㄱ', 'ㄴ'], 'dropped below the last row');
  await dragRow(page, 'list', 'ㄱ', 'ㄹ', false);
  eq(await names(page, 'list'), ['ㄷ', 'ㄱ', 'ㄹ', 'ㄴ'], 'dropped in the middle');
  await dragRow(page, 'list', 'ㄱ', 'ㄱ', true);
  eq(await names(page, 'list'), ['ㄷ', 'ㄱ', 'ㄹ', 'ㄴ'], 'dropped on itself: nothing');
  // a click on the handle is not a drag and does not unfold the row
  { const a = await handleBox(page, 'list', 'ㄹ'); await page.mouse.click(a.x, a.y); await page.waitForTimeout(150); }
  eq(await page.evaluate(() => [Entry.variableContainer.selected === null || Entry.variableContainer.selected === undefined, document.querySelectorAll('.entryVariableAdd_box .attr_box > .list.unfold').length]), [true, 0], 'a click on the handle does nothing');
  { const a = await handleBox(page, 'list', 'ㄴ'); await page.mouse.dblclick(a.x, a.y); await page.waitForTimeout(250); }
  eq(await names(page, 'list'), ['ㄴ', 'ㄷ', 'ㄱ', 'ㄹ'], 'two clicks: to the top');
  await page.screenshot({ path: path.join(SHOTS, 'list_manual.png'), clip: { x: 480, y: 122, width: 256, height: 520 } });

  console.log('\n[4] undo and redo');
  await page.evaluate(() => Entry.dispatchEvent('undo')); await page.waitForTimeout(250);
  eq(await names(page, 'list'), ['ㄷ', 'ㄱ', 'ㄹ', 'ㄴ'], 'undo takes the last move back');
  await page.evaluate(() => { Entry.dispatchEvent('undo'); Entry.dispatchEvent('undo'); Entry.dispatchEvent('undo'); }); await page.waitForTimeout(250);
  eq(await names(page, 'list'), ['ㄴ', 'ㄹ', 'ㄱ', 'ㄷ'], 'undo to the start');
  eq((await state(page)).list.mode, 'usage', 'and the mode with it');
  eq(await page.evaluate(() => [...document.querySelectorAll('.evs-bar button.on')].map((e) => e.textContent)), ['많이 쓴 순'], 'the bar too');
  await page.evaluate(() => Entry.dispatchEvent('redo')); await page.waitForTimeout(250);
  eq(await names(page, 'list'), ['ㄷ', 'ㄴ', 'ㄹ', 'ㄱ'], 'redo');
  eq((await state(page)).list.mode, 'manual', 'redo: manual again');
  await page.evaluate(() => { Entry.dispatchEvent('redo'); Entry.dispatchEvent('redo'); Entry.dispatchEvent('redo'); }); await page.waitForTimeout(250);
  eq(await names(page, 'list'), ['ㄴ', 'ㄷ', 'ㄱ', 'ㄹ'], 'redo to the end');

  console.log('\n[5] switching');
  await page.click('.evs-bar button[data-mode=usage]'); await page.waitForTimeout(250);
  eq(await names(page, 'list'), ['ㄴ', 'ㄹ', 'ㄱ', 'ㄷ'], '많이 쓴 순: sorted');
  eq((await state(page)).list.mode, 'usage', 'usage mode');
  eq((await state(page)).list.manual.length, 4, 'the manual order is kept aside');
  await page.click('.evs-bar button[data-mode=manual]'); await page.waitForTimeout(250);
  eq(await names(page, 'list'), ['ㄴ', 'ㄷ', 'ㄱ', 'ㄹ'], '직접 정한 순: my order is back');
  await page.evaluate(() => Entry.dispatchEvent('undo')); await page.waitForTimeout(250);
  eq([await names(page, 'list'), (await state(page)).list.mode], [['ㄴ', 'ㄹ', 'ㄱ', 'ㄷ'], 'usage'], 'undo of a switch');
  await page.evaluate(() => Entry.dispatchEvent('redo')); await page.waitForTimeout(250);

  console.log('\n[6] variables: blocks change, the numbers follow, ↻');
  await showTab(page, 'variable');
  eq(await names(page, 'variable'), want, 'variables untouched by all that');
  // 12 more blocks with 바 (was 0), as a user would drop them on the board
  await page.evaluate(() => {
    const v = Entry.variableContainer.variables_.find((x) => x.name_ === '바');
    for (let i = 0; i < 12; i++) Entry.do('addThread', [{ type: 'show_variable', params: [v.id_] }]);
  });
  await page.waitForTimeout(1200);
  eq((await handleBox(page, 'variable', '바')).text, '12', 'the count on the row follows the blocks');
  eq(await names(page, 'variable'), want, 'the order waits');
  eq(await page.evaluate(() => document.querySelector('.evs-again').hidden), false, '↻ is offered');
  await page.screenshot({ path: path.join(SHOTS, 'variable_stale.png'), clip: { x: 480, y: 122, width: 256, height: 520 } });
  await page.click('.evs-again'); await page.waitForTimeout(250);
  eq((await names(page, 'variable'))[0], '바', '↻ puts it in order');
  eq(await page.evaluate(() => document.querySelector('.evs-again').hidden), true, '↻ gone');
  // a new variable goes on top, as Entry puts it, and stays there
  await page.evaluate(() => Entry.variableContainer.addVariable(Entry.Variable.create({ name: '새것', variableType: 'variable', value: 0 })));
  await page.waitForTimeout(700);
  eq((await names(page, 'variable'))[0], '새것', 'a new variable stays on top');
  eq((await handleBox(page, 'variable', '새것')).text, '0', 'and shows 0');
  // the drawer's blocks name the first variable
  await page.evaluate(() => { Entry.playground.changeViewMode('code'); Entry.playground.blockMenu.selectMenu('variable'); });
  await page.waitForTimeout(600);
  const menuText = () => page.evaluate(() => { const bm = Entry.playground.blockMenu; const b = bm.code.getThreads().map((t) => t.getFirstBlock()).find((x) => x && x.type === 'get_variable'); return b && b.view ? b.view.svgGroup.textContent.trim() : null; });
  ok((await menuText() || '').includes('새것'), "the drawer's block shows the first variable", await menuText());
  await showTab(page, 'variable');
  await dragRow(page, 'variable', '라', '새것', false);
  await page.evaluate(() => { Entry.playground.changeViewMode('code'); Entry.playground.blockMenu.selectMenu('variable'); });
  await page.waitForTimeout(600);
  ok((await menuText() || '').includes('라'), 'and follows a move', await menuText());

  console.log('\n[7] the two boxes of the 변수 tab; a long list keeps its place');
  const many = []; for (let i = 0; i < 60; i++) many.push(['v' + String(i).padStart(2, '0'), i % 7, 0]);
  await page.evaluate(buildAndLoad, { vars: many, lists: [['하나', 1, 0], ['둘', 2, 0]], extraObjectLocal: ['이것만1', '이것만2', '이것만3'] });
  await showTab(page, 'variable');
  const split = await page.evaluate(() => [...document.querySelectorAll('.entryVariableAdd_box > .entryVariableSplitterWorkspace')].map((s) => [...s.querySelectorAll('.attr_box > .list')].map((r) => r.querySelector('input').value)));
  eq(split[1], ['이것만3', '이것만2', '이것만1'], 'the object-only box is in usage order too');
  await dragRow(page, 'variable', '이것만1', '이것만3', false);
  const all2 = await names(page, 'variable');
  eq(all2.filter((n) => n.startsWith('이것만')), ['이것만1', '이것만3', '이것만2'], 'moved inside its own box');
  eq(all2.filter((n) => !n.startsWith('이것만')).length, 61, 'the others are all still there');
  // dragging out of its box: it lands at the nearest end of its own box, never in the other
  {
    const a = await handleBox(page, 'variable', '이것만2');
    const top = await page.evaluate(() => { const r = document.querySelector('.entryVariableListWorkspace').getBoundingClientRect(); return r.top + 60; });
    await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(a.x, a.y - 10, { steps: 2 }); await page.mouse.move(a.x, top, { steps: 6 }); await page.waitForTimeout(60); await page.mouse.up(); await page.waitForTimeout(250);
  }
  const all3 = await names(page, 'variable');
  eq(all3.filter((n) => n.startsWith('이것만')), ['이것만2', '이것만1', '이것만3'], 'dragged past its box: to the top of its own box');
  eq(all3.filter((n) => !n.startsWith('이것만')), all2.filter((n) => !n.startsWith('이것만')), 'the other box is as it was');
  // scroll down, move a row a little: the list does not jump to the top
  await page.evaluate(() => { document.querySelector('.entryVariableListWorkspace').scrollTop = 1500; });
  const sc0 = await page.evaluate(() => document.querySelector('.entryVariableListWorkspace').scrollTop);
  const vis = await page.evaluate(() => { const sr = document.querySelector('.entryVariableListWorkspace').getBoundingClientRect(); return [...document.querySelectorAll('.entryVariableSplitterWorkspace.global .attr_box > .list')].filter((r) => { const b = r.getBoundingClientRect(); return b.top > sr.top + 80 && b.bottom < sr.bottom - 80; }).map((r) => r.querySelector('input').value); });
  {
    const pos = async (n) => page.evaluate((nm) => { const v = Entry.variableContainer.variables_.find((x) => x.name_ === nm); const r = v.listElement.querySelector('.evs-handle').getBoundingClientRect(); return { x: r.x + 18, y: r.y + 25, top: r.top }; }, n);
    const a = await pos(vis[3]), b = await pos(vis[1]);
    await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(a.x, a.y - 8, { steps: 2 }); await page.mouse.move(b.x, b.top + 5, { steps: 6 }); await page.waitForTimeout(60); await page.mouse.up(); await page.waitForTimeout(250);
  }
  const sc1 = await page.evaluate(() => document.querySelector('.entryVariableListWorkspace').scrollTop);
  ok(Math.abs(sc1 - sc0) < 2, 'the scroll position is kept', { sc0, sc1 });
  const g = (await names(page, 'variable')).filter((n) => !n.startsWith('이것만'));
  ok(g.indexOf(vis[3]) === g.indexOf(vis[1]) - 1, 'and the row moved', { a: vis[3], b: vis[1] });
  // dragging to the edge scrolls the list
  {
    const first = g[0];
    await page.evaluate(() => { document.querySelector('.entryVariableListWorkspace').scrollTop = 2500; });
    const lastVis = await page.evaluate(() => { const sr = document.querySelector('.entryVariableListWorkspace').getBoundingClientRect(); const rows = [...document.querySelectorAll('.entryVariableSplitterWorkspace.global .attr_box > .list')].filter((r) => { const b = r.getBoundingClientRect(); return b.top > sr.top + 100 && b.bottom < sr.bottom - 100; }); const r = rows[0]; const b = r.querySelector('.evs-handle').getBoundingClientRect(); return { name: r.querySelector('input').value, x: b.x + 18, y: b.y + 25, top: sr.top }; });
    await page.mouse.move(lastVis.x, lastVis.y); await page.mouse.down(); await page.mouse.move(lastVis.x, lastVis.y - 10, { steps: 2 }); await page.mouse.move(lastVis.x, lastVis.top + 4, { steps: 5 });
    await page.waitForFunction(() => document.querySelector('.entryVariableListWorkspace').scrollTop === 0, null, { timeout: 15000 });
    // the first row's top is now in view: drop above it
    const ft = await page.evaluate((nm) => { const v = Entry.variableContainer.variables_.find((x) => x.name_ === nm); const r = v.listElement.getBoundingClientRect(); return r.top; }, first);
    await page.mouse.move(lastVis.x, ft + 4, { steps: 3 }); await page.waitForTimeout(80);
    await page.screenshot({ path: path.join(SHOTS, 'dragging.png'), clip: { x: 480, y: 122, width: 256, height: 520 } });
    await page.mouse.up(); await page.waitForTimeout(250);
    eq((await names(page, 'variable')).filter((n) => !n.startsWith('이것만'))[0], lastVis.name, 'dragged to the edge: the list scrolled and it went to the very top');
  }
  // Escape gives the drag up
  {
    const before = await names(page, 'variable');
    const a = await handleBox(page, 'variable', before.filter((n) => !n.startsWith('이것만'))[2]);
    await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(a.x, a.y + 120, { steps: 4 }); await page.keyboard.press('Escape'); await page.mouse.up(); await page.waitForTimeout(200);
    eq(await names(page, 'variable'), before, 'Escape gives the drag up');
  }

  console.log('\n[8] the mode is kept with the work');
  await page.evaluate(() => { localStorage.removeItem('entryVarSort.v1'); history.replaceState(history.state, '', '/ws/varsorttest0000000000aa'); });
  const P = { vars: [['a', 1, 0], ['b', 3, 0], ['c', 2, 0]], lists: [['x', 0, 0], ['y', 4, 0], ['z', 1, 0]] };
  await page.evaluate(buildAndLoad, P);
  eq(await names(page, 'list'), ['y', 'z', 'x'], 'a work never seen: usage order');
  const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('entryVarSort.v1') || '{}').projects || {});
  let s8 = (await stored())['varsorttest0000000000aa'];
  eq(s8 && [s8.list.mode, s8.list.manual.length, s8.variable.mode], ['usage', 3, 'usage'], 'written down with the order it had');
  await showTab(page, 'list');
  await dragRow(page, 'list', 'x', 'y', false);
  s8 = (await stored())['varsorttest0000000000aa'];
  eq(s8 && [s8.list.mode, s8.list.manual, s8.variable.mode], ['manual', null, 'usage'], 'the drag is written down');
  // the work as it would be saved now, opened again
  const reopen = () => page.evaluate(() => { const p = Entry.exportProject(); Entry.clearProject(); Entry.loadProject(p); });
  await reopen();
  eq([await names(page, 'list'), (await state(page)).list.mode], [['x', 'y', 'z'], 'manual'], 'opened again: my order, not sorted');
  { const c = (await page.evaluate(() => window.__entryVarSort.counts())).variable.map((x) => x[1]); ok(c.every((x, i) => i === 0 || c[i - 1] >= x) && (await state(page)).variable.mode === 'usage', 'variables still by usage', c); }
  await showTab(page, 'list');
  await page.click('.evs-bar button[data-mode=usage]'); await page.waitForTimeout(200);
  await reopen();
  eq([await names(page, 'list'), (await state(page)).list.mode], [['y', 'z', 'x'], 'usage'], 'switched to usage, opened again: by usage');
  await showTab(page, 'list');
  await page.click('.evs-bar button[data-mode=manual]'); await page.waitForTimeout(200);
  eq(await names(page, 'list'), ['x', 'y', 'z'], 'and my order is still there to go back to');
  // another address: its own mode
  await page.evaluate(() => history.replaceState(history.state, '', '/ws/varsorttest0000000000bb'));
  await page.evaluate(buildAndLoad, P);
  eq([await names(page, 'list'), (await state(page)).list.mode], [['y', 'z', 'x'], 'usage'], 'another work has its own mode');
  await page.evaluate(() => { localStorage.removeItem('entryVarSort.v1'); history.replaceState(history.state, '', '/ws/new'); });

  console.log('\n[9] a bigger work (Entry itself takes about 10 s to open it)');
  const big = await page.evaluate(() => {
    const project = Entry.exportProject();
    const N = 300, variables = [], threads = [];
    for (let i = 0; i < N; i++) variables.push({ name: 'n' + i, id: 'b' + i.toString(36).padStart(3, '0'), variableType: i % 3 ? 'variable' : 'list', value: 0, array: [], visible: false, x: 0, y: 0 });
    let i = 0;
    for (let t = 0; t < 60; t++) {
      const th = [{ type: 'when_run_button_click', x: 50 + (t % 20) * 300, y: 50 + Math.floor(t / 20) * 400 }];
      for (let j = 0; j < 100; j++, i++) {
        const v = variables[(i * 7919) % N];
        th.push(v.variableType === 'list' ? { type: 'show_list', params: [v.id] } : { type: 'set_variable', params: [v.id, { type: 'calc_basic', params: [{ type: 'get_variable', params: [variables[1].id] }, 'PLUS', { type: 'number', params: ['1'] }] }] });
      }
      threads.push(th);
    }
    // on a second object, so the board does not have to draw them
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
    const t1 = performance.now();
    const c = window.__entryVarSort.counts();
    const tCount = performance.now() - t1;
    const vs = Entry.variableContainer.variables_;
    const sorted = (a) => a.every((x, k) => k === 0 || a[k - 1][1] >= x[1]);
    return { tLoad: Math.round(tLoad), tCount: Math.round(tCount), blocks, first: vs[0].name_, n: vs.length + Entry.variableContainer.lists_.length, sorted: sorted(c.variable) && sorted(c.list), top: c.variable[0][1] };
  });
  console.log('     opening', big.tLoad, 'ms; one count of', big.blocks, 'blocks', big.tCount, 'ms');
  eq([big.first, big.n, big.sorted, big.top], ['n1', 300, true, 4020], '300 variables and lists, 18,000 blocks: in usage order at opening');
  ok(big.tCount < 100, 'counting is quick', big.tCount);
  await showTab(page, 'variable');
  await page.waitForTimeout(300);
  eq(await page.evaluate(() => document.querySelectorAll('.entryVariableAdd_box .evs-handle').length), 200, 'every row has its handle');
  await page.screenshot({ path: path.join(SHOTS, 'big.png'), clip: { x: 480, y: 122, width: 256, height: 700 } });

  console.log('\n[10] 전체 tab; running; 엔트리파이선');
  await page.evaluate(buildAndLoad, { vars: [['가', 3, 0], ['나', 0, 0], ['다', 1, 0]], lists: [['ㄱ', 1, 0], ['ㄴ', 5, 0], ['ㄷ', 0, 0]] });
  await showTab(page, 'all');
  await dragRow(page, 'list', 'ㄷ', 'ㄴ', false);
  eq(await names(page, 'list'), ['ㄷ', 'ㄴ', 'ㄱ'], '전체: a list row moves among the lists');
  {
    // a list row dropped up among the variables: it stays with the lists (their top)
    const before = await names(page, 'variable');
    const a = await handleBox(page, 'list', 'ㄱ');
    const t = await page.evaluate(() => Entry.variableContainer.variables_[0].listElement.getBoundingClientRect().top + 5);
    await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(a.x, a.y - 10, { steps: 2 }); await page.mouse.move(a.x, t, { steps: 6 }); await page.waitForTimeout(60); await page.mouse.up(); await page.waitForTimeout(250);
    eq([await names(page, 'list'), await names(page, 'variable')], [['ㄱ', 'ㄷ', 'ㄴ'], before], '전체: dropped among the variables it goes to the top of the lists');
  }
  eq(await state(page), { variable: { mode: 'usage', manual: (await state(page)).variable.manual }, list: { mode: 'manual', manual: null } }, 'the two modes are apart');
  // a work that runs: the values go to the right ones after the order is changed, and nothing moves while it runs
  await page.evaluate(() => {
    const project = Entry.exportProject();
    const obj = project.objects[0];
    project.objects = [obj];
    const num = (n) => ({ type: 'number', params: [String(n)] });
    const V = ['a', 'b', 'c', 'd'].map((name, i) => ({ name, id: 'rv0' + i, variableType: 'variable', value: 0, visible: false, x: 0, y: 0 }));
    const L = ['p', 'q', 'r'].map((name, i) => ({ name, id: 'rl0' + i, variableType: 'list', array: [], visible: false, x: 0, y: 0, width: 100, height: 120 }));
    const set = (id, n) => ({ type: 'set_variable', params: [id, num(n)] });
    const add = (id, n) => ({ type: 'add_value_to_list', params: Entry.block.add_value_to_list.params.map((p) => (p.menuName === 'lists' ? id : p.type === 'Block' ? num(n) : null)) });
    // d is named most, then c, b, a; r most among the lists
    const th = [{ type: 'when_run_button_click' }, set('rv00', 1), set('rv01', 2), set('rv01', 2), set('rv02', 3), set('rv02', 3), set('rv02', 3), set('rv03', 4), set('rv03', 4), set('rv03', 4), set('rv03', 4),
      add('rl00', 10), add('rl01', 20), add('rl01', 21), add('rl02', 30), add('rl02', 31), add('rl02', 32),
      { type: 'repeat_inf', statements: [[{ type: 'wait_second', params: [num(1)] }]] }];
    obj.script = JSON.stringify([th]);
    project.functions = [];
    project.variables = V.concat(L);
    Entry.clearProject(); Entry.loadProject(project);
  });
  eq([await names(page, 'variable'), await names(page, 'list')], [['d', 'c', 'b', 'a'], ['r', 'q', 'p']], 'a work that runs: in usage order');
  await showTab(page, 'variable');
  await dragRow(page, 'variable', 'a', 'd', false);
  await showTab(page, 'list');
  await dragRow(page, 'list', 'r', 'p', true);
  eq([await names(page, 'variable'), await names(page, 'list')], [['a', 'd', 'c', 'b'], ['q', 'p', 'r']], 'and rearranged by hand');
  const running = await page.evaluate(async () => {
    const vc = Entry.variableContainer, order = () => vc.variables_.map((v) => v.name_).join() + '/' + vc.lists_.map((v) => v.name_).join();
    const before = order();
    Entry.engine.toggleRun(); await new Promise((r) => setTimeout(r, 900));
    const on = Entry.engine.isState('run');
    const values = Object.fromEntries(vc.variables_.map((v) => [v.name_, Number(v.getValue())]));
    const arrays = Object.fromEntries(vc.lists_.map((v) => [v.name_, v.getArray().map((x) => Number(x.data))]));
    window.__entryVarSort.setMode('list', 'usage');
    window.__entryVarSort.setMode('variable', 'usage');
    window.__entryVarSort.moveItem('list', vc.lists_[2].id_, vc.lists_[0].id_, null);
    const same = order() === before && window.__entryVarSort.state().list.mode === 'manual';
    Entry.engine.toggleStop(); await new Promise((r) => setTimeout(r, 600));
    return { on, values, arrays, same };
  });
  eq(running, { on: true, values: { a: 1, d: 4, c: 3, b: 2 }, arrays: { q: [20, 21], p: [10], r: [30, 31, 32] }, same: true }, 'run after rearranging: every value in its own variable and list; while it runs nothing is moved');
  const py = await page.evaluate(async () => {
    const vc = Entry.variableContainer;
    // a work with no blocks and names the text mode accepts
    {
      const project = Entry.exportProject();
      project.objects = [project.objects[0]]; project.objects[0].script = '[]'; project.functions = [];
      project.variables = ['aa', 'bb', 'cc'].map((name, i) => ({ name, id: 'py0' + i, variableType: 'variable', value: 0, visible: false, x: 0, y: 0 }));
      Entry.clearProject(); Entry.loadProject(project);
    }
    Entry.playground.changeViewMode('variable'); Entry.variableContainer.selectFilter('variable'); Entry.variableContainer.select(null);
    await new Promise((r) => setTimeout(r, 300));
    const vis = () => { const b = document.querySelector('.evs-bar'), h = document.querySelector('.evs-handle'); return [b ? getComputedStyle(b).display : null, h ? getComputedStyle(h).display : null]; };
    const block = vis();
    Entry.getMainWS().setMode({ boardType: Entry.Workspace.MODE_VIMBOARD, textType: Entry.Vim.TEXT_TYPE_PY, runType: Entry.Vim.WORKSPACE_MODE });
    await new Promise((r) => setTimeout(r, 1000));
    const isPy = !!vc._isPythonMode(), hidden = vis();
    const before = vc.variables_.map((v) => v.name_).join(), mode = window.__entryVarSort.state().variable.mode;
    window.__entryVarSort.moveItem('variable', vc.variables_[2].id_, vc.variables_[0].id_, null);
    window.__entryVarSort.setMode('variable', mode === 'usage' ? 'manual' : 'usage');
    const same = vc.variables_.map((v) => v.name_).join() === before && window.__entryVarSort.state().variable.mode === mode;
    Entry.getMainWS().setMode({ boardType: Entry.Workspace.MODE_BOARD, textType: -1 });
    await new Promise((r) => setTimeout(r, 1000));
    return { block, isPy, hidden, same, back: vis() };
  });
  eq(py, { block: ['flex', 'block'], isPy: true, hidden: ['none', 'none'], same: true, back: ['flex', 'block'] }, '엔트리파이선: the bar and handles are away and nothing is moved; back in blocks they return');

  console.log('\n[11] a new work saved for the first time gets its address later (takes 25 s)');
  await page.evaluate(() => { localStorage.removeItem('entryVarSort.v1'); history.replaceState(history.state, '', '/ws/new'); });
  await page.evaluate(buildAndLoad, { vars: [['a', 1, 0], ['b', 3, 0]], lists: [['x', 0, 0], ['y', 4, 0], ['z', 1, 0]] });
  await showTab(page, 'list');
  await dragRow(page, 'list', 'x', 'y', false);
  eq([await names(page, 'list'), Object.keys(await stored())], [['x', 'y', 'z'], []], 'not saved yet: nothing is written down');
  // the site gives the work its address when it is saved, without opening it again
  await page.evaluate(() => history.replaceState(history.state, '', '/ws/varsorttest0000000000cc'));
  await page.waitForTimeout(12500);
  let s11 = (await stored())['varsorttest0000000000cc'];
  eq(s11 && [s11.list.mode, s11.variable.mode], ['manual', 'usage'], 'a while after it has an address, the mode is kept under it');
  // saved as a copy to an address that already has a mode of its own: that one stays
  await page.evaluate(() => { const o = JSON.parse(localStorage.getItem('entryVarSort.v1')); o.projects['varsorttest0000000000dd'] = { t: 1, variable: { mode: 'manual', manual: null }, list: { mode: 'usage', manual: ['q'] } }; localStorage.setItem('entryVarSort.v1', JSON.stringify(o)); history.replaceState(history.state, '', '/ws/varsorttest0000000000dd'); });
  await page.waitForTimeout(12500);
  s11 = (await stored())['varsorttest0000000000dd'];
  eq(s11 && [s11.list.mode, s11.variable.mode, s11.t], ['usage', 'manual', 1], 'an address that has its own is left alone');
  await page.evaluate(() => { localStorage.removeItem('entryVarSort.v1'); history.replaceState(history.state, '', '/ws/new'); });

  await page.waitForTimeout(500);
  eq(errors, [], 'no errors on the page');
  await browser.close();
}

// the folder as Chrome loads it
async function extSmoke() {
  console.log('\n[ext] the folder loaded as an extension');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'evs-'));
  const ctx = await chromium.launchPersistentContext(dir, { channel: 'chromium', headless: true, viewport: { width: 1400, height: 900 }, args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await openWs(page);
  ok(await page.evaluate(() => !!window.__entryVarSort && Entry.loadProject.__evs === true), 'the extension runs in the page');
  await page.evaluate(() => { const vc = Entry.variableContainer; for (const n of ['하나', '둘', '셋']) vc.addVariable(Entry.Variable.create({ name: n, variableType: 'variable', value: 0 })); Entry.playground.changeViewMode('variable'); vc.selectFilter('variable'); vc.select(null); });
  await page.waitForTimeout(500);
  eq(await page.evaluate(() => [document.querySelectorAll('.evs-bar').length, document.querySelectorAll('.evs-handle').length]), [1, 3], 'the bar and the handles are there');
  eq(errors, [], 'no errors on the page');
  await ctx.close();
  fs.rmSync(dir, { recursive: true, force: true });
}

if (!process.argv.includes('--ext')) await main();
await extSmoke();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
