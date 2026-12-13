// 엔트리 변수·리스트 정렬 — runs in the page of playentry.org (the MAIN world, from document_start).
//
// The editor keeps its variables and lists in two arrays, Entry.variableContainer.variables_ and
// .lists_. Their order is the order of the rows in the 속성 tab, of the choices in a block's
// dropdown, and of the saved work (exportProject writes the arrays as they stand, loadProject
// fills them in the order it reads). So this only ever reorders those two arrays, in place, and
// the order is saved with the work like any other change.
//
// Each of the two has a mode, kept per work in localStorage:
//   usage  (많이 쓴 순)   - most used first, counted as the blocks that name it in every object's
//                          code and every function. Put in order when the work is opened and when
//                          the button is pressed, never while blocks are being edited (a variable
//                          just made stays on top, where Entry puts it, until then).
//   manual (직접 정한 순) - the order is left alone; rows are dragged by their handle.
// Dragging a row in usage mode turns it to manual. The manual order is remembered while usage
// mode is on, so switching back restores it.
// A change the user makes goes on Entry's undo stack (Ctrl+Z); the sort at opening does not, so
// a work that is only opened does not count as changed.
(() => {
  if (window.__entryVarSort) return;
  const TAG = '[엔트리 변수·리스트 정렬]';
  const KINDS = {
    variable: { arr: 'variables_', menu: 'variables', label: '변수' },
    list: { arr: 'lists_', menu: 'lists', label: '리스트' },
  };
  const NAMES = Object.keys(KINDS);
  const LS_KEY = 'entryVarSort.v1';
  const LS_BUDGET = 300000; // letters; the site's own data shares the 5 MB
  const LS_PROJECTS = 200;
  const CMD = 'entryVarSortReorder';

  const vcOf = () => { const E = window.Entry; return (E && E.variableContainer) || null; };
  // the 만들기 screen only (not a lesson or a viewer, which load works too)
  const active = () => {
    const E = window.Entry;
    return !!(E && E.type === 'workspace' && E.variableContainer && /^\/ws(\/|$)/.test(location.pathname));
  };
  const items = (kind) => { const vc = vcOf(); return (vc && vc[KINDS[kind].arr]) || []; };
  const idsOf = (kind) => items(kind).map((v) => v.id_);

  // ---------- how many blocks use each one ----------
  let counts = { variable: new Map(), list: new Map() };
  let countMs = 0, countAt = 0, dirty = true;
  // block type -> [param index, kind, ...] for its 변수/리스트 dropdowns, from the block's schema
  const slotCache = new Map();
  function slotsOf(type) {
    let s = slotCache.get(type);
    if (s !== undefined) return s;
    const schema = window.Entry.block && window.Entry.block[type];
    if (!schema) return null; // not there yet (a block loaded later): ask again next time
    s = null;
    const params = schema.params;
    if (Array.isArray(params)) {
      for (let i = 0; i < params.length; i++) {
        const m = params[i] && params[i].menuName;
        const kind = m === 'variables' ? 'variable' : m === 'lists' ? 'list' : null;
        if (kind) (s || (s = [])).push(i, kind);
      }
    }
    slotCache.set(type, s);
    return s;
  }
  // false when it could not be counted (then nothing is sorted by it)
  function recount() {
    const E = window.Entry, vc = vcOf();
    if (!E || !vc) return false;
    const t0 = performance.now();
    const res = { variable: new Map(), list: new Map() };
    const stack = [];
    const addCode = (code) => {
      if (!code || typeof code.getThreads !== 'function') return;
      const ths = code.getThreads();
      for (let i = 0; i < ths.length; i++) stack.push(ths[i]);
    };
    try {
      const objs = (E.container && (E.container.getAllObjects ? E.container.getAllObjects() : E.container.objects_)) || [];
      for (const o of objs) addCode(o && o.script);
      const fns = vc.functions_ || {};
      for (const k in fns) addCode(fns[k] && fns[k].content);
      while (stack.length) {
        const b = stack.pop();
        if (!b || typeof b !== 'object') continue;
        if (typeof b.type !== 'string') { // a thread (the blocks under a hat, or inside a C block)
          if (typeof b.getBlocks === 'function') { const bs = b.getBlocks(); for (let i = 0; i < bs.length; i++) stack.push(bs[i]); }
          continue;
        }
        const params = b.params;
        if (Array.isArray(params)) {
          const slots = slotsOf(b.type);
          if (slots) {
            for (let i = 0; i < slots.length; i += 2) {
              const id = params[slots[i]];
              if (typeof id === 'string') { const m = res[slots[i + 1]]; m.set(id, (m.get(id) || 0) + 1); }
            }
          }
          for (let i = 0; i < params.length; i++) { const p = params[i]; if (p && typeof p === 'object') stack.push(p); }
        }
        const sts = b.statements;
        if (Array.isArray(sts)) for (let i = 0; i < sts.length; i++) stack.push(sts[i]);
      }
    } catch (e) {
      console.warn(TAG, '쓰인 횟수를 세지 못했습니다', e);
      return false;
    }
    counts = res; countAt = performance.now(); countMs = countAt - t0; dirty = false;
    return true;
  }
  const countOf = (kind, v) => counts[kind].get(v.id_) || 0;
  // most used first; the ones used equally keep the order they had
  function usageOrder(kind) {
    return items(kind)
      .map((v, i) => ({ id: v.id_, c: countOf(kind, v), i }))
      .sort((a, b) => b.c - a.c || a.i - b.i)
      .map((x) => x.id);
  }
  function sortedByUsage(kind) {
    let prev = Infinity;
    for (const v of items(kind)) { const c = countOf(kind, v); if (c > prev) return false; prev = c; }
    return true;
  }

  // ---------- the order ----------
  // Puts the array in the order of ids, in place. One the ids do not name stays in front, in the
  // order it had (where Entry puts a new one). True when anything moved.
  function applyOrder(kind, ids) {
    const arr = items(kind);
    const byId = new Map();
    for (const v of arr) if (!byId.has(v.id_)) byId.set(v.id_, v);
    const placed = new Set(), next = [];
    for (const id of ids) { const v = byId.get(id); if (v && !placed.has(v)) { placed.add(v); next.push(v); } }
    const out = arr.filter((v) => !placed.has(v)).concat(next);
    let changed = false;
    for (let i = 0; i < out.length; i++) if (arr[i] !== out[i]) { arr[i] = out[i]; changed = true; }
    return changed;
  }
  // a remembered order brought up to date: the ones it does not know in front, the ones gone left out
  function mergeOrder(remembered, cur) {
    if (!Array.isArray(remembered)) return cur.slice();
    const have = new Set(cur), known = new Set(remembered);
    return cur.filter((id) => !known.has(id)).concat(remembered.filter((id) => have.has(id)));
  }
  const sameIds = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

  // ---------- the mode of this work ----------
  const fresh = () => ({ variable: { mode: 'usage', manual: null }, list: { mode: 'usage', manual: null } });
  let st = fresh();
  let pid = null, pidSince = 0, opened = false;
  let seenVars = null, seenLists = null; // the arrays of the work last looked at (a new work has new arrays)

  function currentPid() {
    const m = /^\/ws\/([^/?#]+)/.exec(location.pathname);
    return m && m[1] !== 'new' ? m[1] : null;
  }
  function readStore() {
    try {
      const o = JSON.parse(localStorage.getItem(LS_KEY) || 'null');
      if (o && typeof o === 'object' && o.projects && typeof o.projects === 'object') return o;
    } catch (e) { /* unreadable: start again */ }
    return { projects: {} };
  }
  function persist() {
    const id = currentPid();
    if (!id) return; // a work not saved yet has no name to keep it under
    try {
      const store = readStore();
      store.projects[id] = { t: Date.now() };
      for (const k of NAMES) store.projects[id][k] = { mode: st[k].mode, manual: st[k].mode === 'usage' ? st[k].manual : null };
      let text = JSON.stringify(store);
      const keys = Object.keys(store.projects).sort((a, b) => (store.projects[a].t || 0) - (store.projects[b].t || 0));
      while (keys.length > 1 && (text.length > LS_BUDGET || keys.length > LS_PROJECTS)) {
        delete store.projects[keys.shift()]; // the work opened longest ago
        text = JSON.stringify(store);
      }
      localStorage.setItem(LS_KEY, text);
    } catch (e) { console.warn(TAG, '순서 설정을 적어 두지 못했습니다', e); }
  }

  function canEdit() {
    const E = window.Entry, vc = vcOf();
    try {
      if (E.engine && E.engine.isState && !E.engine.isState('stop')) return false; // running
      if (vc._isPythonMode && vc._isPythonMode()) return false; // 엔트리파이선
    } catch (e) { /* as if editable */ }
    return true;
  }
  function toast(kind, msg) {
    try { window.Entry.toast.success(KINDS[kind].label + ' 순서', msg); } catch (e) { /* no toast */ }
  }

  function refreshViews() {
    const E = window.Entry, vc = vcOf();
    try {
      const lv = vc.listView_, sc = lv && lv.parentElement, top = sc ? sc.scrollTop : 0;
      vc.updateList(); // the rows are put back in the arrays' order
      if (sc) sc.scrollTop = top;
    } catch (e) { console.warn(TAG, e); }
    try { // the blocks in the 자료 drawer show the first variable: draw them again
      const pg = E.playground, bm = pg && pg.blockMenu;
      if (bm && bm.deleteRendered) bm.deleteRendered('variable');
      if (pg && pg.reloadPlayground) pg.reloadPlayground();
    } catch (e) { console.warn(TAG, e); }
    decorate();
  }

  // The one way an order or a mode is changed by the user. It is also what undo and redo call
  // (viaStack), so it always leaves the opposite change on Entry's stack.
  function run(kind, next, viaStack) {
    const prev = { ids: idsOf(kind), mode: st[kind].mode, manual: st[kind].manual };
    const moved = applyOrder(kind, next.ids);
    st[kind] = { mode: next.mode, manual: next.manual || null };
    persist();
    if (moved) refreshViews(); else decorate();
    let state = null;
    if (moved || viaStack) {
      try {
        const sm = window.Entry.stateManager;
        if (sm && typeof sm.addCommand === 'function') state = sm.addCommand(CMD, null, run, kind, prev, true);
      } catch (e) { console.warn(TAG, e); }
    }
    return { value: undefined, isPass(v) { if (state) state.isPass = v; } };
  }

  function setMode(kind, mode) {
    if (!active()) return;
    if (!canEdit()) return;
    const cur = st[kind];
    if (mode === 'usage') {
      if (!recount()) return;
      const manual = cur.mode === 'manual' ? idsOf(kind) : mergeOrder(cur.manual, idsOf(kind));
      run(kind, { ids: usageOrder(kind), mode: 'usage', manual });
    } else if (cur.mode !== 'manual') {
      run(kind, { ids: mergeOrder(cur.manual, idsOf(kind)), mode: 'manual', manual: null });
    }
  }
  // id goes just before beforeId, or (beforeId null) just after afterId
  function moveItem(kind, id, beforeId, afterId) {
    if (!active() || !canEdit()) return;
    const ids = idsOf(kind).filter((x) => x !== id);
    const to = beforeId != null ? ids.indexOf(beforeId) : ids.indexOf(afterId) + 1;
    if (to < 0) return;
    ids.splice(to, 0, id);
    if (sameIds(ids, idsOf(kind))) return;
    const wasUsage = st[kind].mode === 'usage';
    run(kind, { ids, mode: 'manual', manual: null });
    if (wasUsage) toast(kind, "직접 옮겨서 '직접 정한 순'으로 바꿨습니다.");
  }

  // a work was opened
  function onLoaded() {
    const vc = vcOf();
    if (!vc) return;
    seenVars = vc.variables_; seenLists = vc.lists_;
    if (!active()) return;
    pid = currentPid(); pidSince = 0; opened = true;
    st = fresh();
    const saved = pid && readStore().projects[pid];
    for (const k of NAMES) {
      const s = saved && saved[k];
      if (s && (s.mode === 'usage' || s.mode === 'manual')) {
        st[k].mode = s.mode;
        st[k].manual = Array.isArray(s.manual) ? s.manual.filter((x) => typeof x === 'string') : null;
      }
    }
    let moved = false;
    if (recount()) {
      for (const k of NAMES) {
        if (st[k].mode !== 'usage') { st[k].manual = null; continue; }
        st[k].manual = mergeOrder(st[k].manual, idsOf(k)); // the order it had, to go back to
        if (applyOrder(k, usageOrder(k))) moved = true;
      }
    }
    if (moved) { persist(); refreshViews(); } else decorate();
  }

  // ---------- the 속성 tab ----------
  const CSS = `
.evs-bar{display:flex;align-items:center;gap:6px;height:38px;padding:0 10px 0 12px;box-sizing:border-box;background:#fff;border-top:1px solid #d6e9f4;font:600 10px/1 NanumGothic,HelveticaNeue,AppleSDGothicNeo-Regular,sans-serif;color:#2c313d;letter-spacing:-.2px}
.evs-bar+.entryVariableSplitterWorkspace.all{border-top:1px solid #d6e9f4}
.evs-bar .evs-label{flex:1 1 auto;white-space:nowrap}
.evs-bar button{box-sizing:border-box;height:24px;margin:0;padding:0 8px;border:1px solid #aac5d5;background:#fff;color:#728997;font:inherit;cursor:pointer;outline:0;white-space:nowrap}
.evs-bar button:focus-visible{box-shadow:0 0 0 2px rgba(79,128,255,.35);position:relative;z-index:1}
.evs-seg{display:flex;flex:0 0 auto}
.evs-seg button+button{margin-left:-1px}
.evs-seg button:first-child{border-radius:4px 0 0 4px}
.evs-seg button:last-child{border-radius:0 4px 4px 0}
.evs-seg button.on{background:#4f80ff;border-color:#4f80ff;color:#fff;position:relative}
.evs-bar .evs-again{flex:0 0 auto;width:24px;padding:0;border-radius:4px;border-color:#4f80ff;color:#4f80ff;font-size:14px;line-height:20px}
.evs-bar .evs-again[hidden]{display:none}
.evs-handle{position:absolute;left:0;top:0;bottom:0;width:36px;z-index:2;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none;border-radius:4px}
.evs-handle:hover{background:rgba(79,128,255,.1)}
.evs-grip{position:absolute;left:1px;top:50%;width:6px;height:14px;margin-top:-7px;opacity:.45;background-image:radial-gradient(circle,#728997 1px,transparent 1.3px);background-size:3px 5px;background-position:0 0}
.evs-handle:hover .evs-grip{opacity:1}
.evs-count{position:absolute;left:4px;width:32px;bottom:4px;text-align:center;font:600 9px/10px NanumGothic,HelveticaNeue,AppleSDGothicNeo-Regular,sans-serif;color:#4f80ff;letter-spacing:-.2px;white-space:nowrap}
.evs-count.zero{color:#a9b9c4}
.inpt_box.evs-on::before{transform:translateY(-5px)}
.list.evs-moving>.inpt_box{opacity:.35}
.entryVariableContainerTextMode .evs-bar,.entryVariableContainerTextMode .evs-handle{display:none}
.entryVariableContainerTextMode .inpt_box.evs-on::before{transform:none}
.evs-line{position:fixed;z-index:2147483646;height:0;border-top:2px solid #4f80ff;box-shadow:0 0 0 1px rgba(255,255,255,.7);pointer-events:none}
.evs-ghost{position:fixed;z-index:2147483647;left:0;top:0;max-width:200px;padding:5px 10px;box-sizing:border-box;border:1px solid #4f80ff;border-radius:4px;background:#fff;box-shadow:0 4px 12px rgba(44,49,61,.25);font:600 12px/16px NanumGothic,HelveticaNeue,AppleSDGothicNeo-Regular,sans-serif;color:#2c313d;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none}
html.evs-dragging,html.evs-dragging *{cursor:grabbing !important;user-select:none !important;-webkit-user-select:none !important}
`;
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function ensureStyle() {
    if (document.getElementById('evs-style')) return;
    const s = el('style'); s.id = 'evs-style'; s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }
  const short = (n) => (n < 1000 ? String(n) : n < 10000 ? (Math.floor(n / 100) / 10) + 'k' : Math.floor(n / 1000) + 'k');

  const bars = {};
  function makeBar(kind) {
    const bar = el('div', 'evs-bar');
    const again = el('button', 'evs-again', '↻');
    again.title = '지금 쓰인 횟수대로 다시 놓기';
    const seg = el('div', 'evs-seg');
    const bu = el('button', '', '많이 쓴 순');
    bu.dataset.mode = 'usage';
    bu.title = '블록에서 많이 쓴 것부터 놓습니다. 작품을 열 때마다, 그리고 이 단추를 누를 때 다시 맞춥니다.';
    const bm = el('button', '', '직접 정한 순');
    bm.dataset.mode = 'manual';
    bm.title = '내가 정한 순서를 그대로 둡니다. 줄 왼쪽을 잡고 끌어서 옮깁니다.';
    for (const b of [again, bu, bm]) b.type = 'button';
    seg.append(bu, bm);
    bar.append(el('span', 'evs-label', KINDS[kind].label + ' 순서'), again, seg);
    bar.addEventListener('click', (ev) => {
      const b = ev.target.closest('button');
      if (!b) return;
      ev.preventDefault(); ev.stopPropagation();
      setMode(kind, b.dataset.mode === 'manual' ? 'manual' : 'usage');
    });
    bar.__evs = { again, bu, bm };
    return bar;
  }
  function updateBar(kind) {
    const bar = bars[kind];
    if (!bar) return;
    const { again, bu, bm } = bar.__evs, usage = st[kind].mode === 'usage';
    bu.classList.toggle('on', usage); bm.classList.toggle('on', !usage);
    bu.setAttribute('aria-pressed', String(usage)); bm.setAttribute('aria-pressed', String(!usage));
    again.hidden = !(usage && !sortedByUsage(kind)); // shown when the order is no longer the usage order
  }

  function makeHandle() {
    const h = el('div', 'evs-handle');
    h.append(el('i', 'evs-grip'), el('b', 'evs-count'));
    // the row behind it folds and unfolds on a click: that does not reach it
    h.addEventListener('click', (ev) => { ev.stopPropagation(); ev.preventDefault(); });
    h.addEventListener('pointerdown', onDown);
    h.addEventListener('dblclick', onDouble);
    return h;
  }
  function decorateRow(kind, v) {
    const row = v.listElement;
    if (!row) return;
    const box = row.firstElementChild;
    if (!box || !box.classList.contains('inpt_box')) return;
    let h = row.__evsHandle;
    if (!h || h.parentNode !== box) {
      h = row.__evsHandle = makeHandle();
      box.appendChild(h);
      box.classList.add('evs-on');
    }
    h.__evs = row.__evs = { kind, v };
    const n = countOf(kind, v);
    if (h.__n !== n) {
      h.__n = n;
      const c = h.lastChild;
      c.textContent = short(n);
      c.classList.toggle('zero', n === 0);
      h.title = `블록 ${n.toLocaleString('ko-KR')}개에서 씀 · 끌어서 순서 바꾸기 (두 번 누르면 맨 위로)`;
    }
  }

  let observed = null, observer = null;
  function decorate() {
    const vc = vcOf(), lv = vc && vc.listView_;
    if (!lv || !active()) return;
    ensureStyle();
    const view = vc.viewMode_;
    const shown = view === 'all' ? NAMES : NAMES.includes(view) ? [view] : [];
    const anchor = lv.querySelector(':scope > .entryVariableSplitterWorkspace');
    const want = anchor ? shown.filter((k) => items(k).length >= 2) : [];
    const have = NAMES.filter((k) => bars[k] && bars[k].parentNode === lv);
    if (!sameIds(want, have)) {
      for (const k of NAMES) if (bars[k] && bars[k].parentNode) bars[k].remove();
      for (const k of want) lv.insertBefore(bars[k] || (bars[k] = makeBar(k)), anchor);
    }
    for (const k of shown) {
      updateBar(k);
      for (const v of items(k)) decorateRow(k, v);
    }
    if (dirty) scheduleRecount();
  }
  function watch() {
    const vc = vcOf(), lv = vc && vc.listView_;
    if (!lv || lv === observed) return;
    if (observer) observer.disconnect();
    observed = lv;
    // Entry empties this box and fills it again whenever the list changes
    observer = new MutationObserver(() => { dirty = true; try { decorate(); } catch (e) { console.warn(TAG, e); } });
    observer.observe(lv, { childList: true });
    decorate();
  }

  // the numbers on the rows follow the blocks, a moment after they change, while the tab is open
  let recountTimer = 0;
  const panelOpen = () => { const vc = vcOf(), lv = vc && vc.listView_; return !!(lv && lv.offsetParent); };
  function scheduleRecount() {
    if (recountTimer) return;
    // a big work takes a while to count: at most a twentieth of the time goes to it
    const wait = Math.max(300, Math.min(15000, countMs * 20) - (performance.now() - countAt));
    recountTimer = setTimeout(() => {
      recountTimer = 0;
      if (!active() || !panelOpen() || drag || !dirty) return;
      if (recount()) decorate();
    }, wait);
  }

  // ---------- dragging a row ----------
  let drag = null;
  function onDown(ev) {
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    const info = ev.currentTarget.__evs;
    if (drag || !info || !canEdit()) return;
    drag = { kind: info.kind, v: info.v, row: info.v.listElement, id: ev.pointerId, x0: ev.clientX, y0: ev.clientY, x: ev.clientX, y: ev.clientY, on: false, ins: null };
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('pointercancel', endDrag, true);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('blur', endDrag);
  }
  function startDrag() {
    const d = drag, row = d.row, parent = row.parentElement;
    // it can go among the rows of its own kind in its own box (모든 오브젝트 / 특정 오브젝트)
    d.cands = parent ? Array.from(parent.children).filter((c) => c.__evs && c.__evs.kind === d.kind && c.__evs.v.listElement === c) : [];
    d.at = d.cands.indexOf(row);
    if (d.at < 0 || d.cands.length < 2) return false;
    d.scroller = row.closest('.entryVariableListWorkspace') || parent;
    d.line = el('div', 'evs-line');
    d.ghost = el('div', 'evs-ghost', d.v.name_ != null ? String(d.v.name_) : '');
    document.body.append(d.line, d.ghost);
    row.classList.add('evs-moving');
    document.documentElement.classList.add('evs-dragging');
    d.on = true;
    d.raf = requestAnimationFrame(autoScroll);
    return true;
  }
  // where it would go: before cands[ins], or after the last one (ins = cands.length)
  function locate() {
    const d = drag, c = d.cands, n = c.length;
    let lo = 0, hi = n; // the first row whose bottom is below the pointer
    while (lo < hi) { const mid = (lo + hi) >> 1; if (c[mid].getBoundingClientRect().bottom > d.y) hi = mid; else lo = mid + 1; }
    let ins = lo;
    if (lo < n) { const r = c[lo].getBoundingClientRect(); if (d.y > (r.top + r.bottom) / 2) ins = lo + 1; }
    d.ins = ins;
    const stay = ins === d.at || ins === d.at + 1;
    const r = ins < n ? c[ins].getBoundingClientRect() : c[n - 1].getBoundingClientRect();
    const y = ins < n ? r.top : r.bottom;
    const sr = d.scroller.getBoundingClientRect();
    const hide = stay || y < sr.top - 1 || y > sr.bottom + 1;
    d.line.style.display = hide ? 'none' : 'block';
    if (!hide) { d.line.style.left = r.left + 'px'; d.line.style.width = r.width + 'px'; d.line.style.top = (y - 1) + 'px'; }
    d.ghost.style.transform = `translate(${Math.round(d.x + 14)}px,${Math.round(d.y + 10)}px)`;
  }
  function autoScroll() {
    const d = drag;
    if (!d || !d.on) return;
    const sr = d.scroller.getBoundingClientRect(), edge = 44;
    let dy = 0;
    if (d.y < sr.top + edge) dy = -Math.min(36, 3 + (sr.top + edge - d.y) * 0.4);
    else if (d.y > sr.bottom - edge) dy = Math.min(36, 3 + (d.y - (sr.bottom - edge)) * 0.4);
    if (dy) {
      const before = d.scroller.scrollTop;
      d.scroller.scrollTop = before + dy;
      if (d.scroller.scrollTop !== before) locate();
    }
    d.raf = requestAnimationFrame(autoScroll);
  }
  function onMove(ev) {
    const d = drag;
    if (!d || ev.pointerId !== d.id) return;
    d.x = ev.clientX; d.y = ev.clientY;
    if (!d.on) {
      if (Math.abs(d.x - d.x0) + Math.abs(d.y - d.y0) < 5) return;
      if (!startDrag()) { endDrag(); return; }
    }
    ev.preventDefault();
    locate();
  }
  function onUp(ev) {
    const d = drag;
    if (!d || ev.pointerId !== d.id) return;
    const go = d.on && d.ins != null && d.ins !== d.at && d.ins !== d.at + 1;
    const c = d.cands, ins = d.ins;
    endDrag();
    if (!go) return;
    const before = ins < c.length ? c[ins].__evs.v.id_ : null;
    try { moveItem(d.kind, d.v.id_, before, c[c.length - 1].__evs.v.id_); } catch (e) { console.warn(TAG, e); }
  }
  function onKey(ev) { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); endDrag(); } }
  function endDrag() {
    const d = drag;
    if (!d) return;
    drag = null;
    window.removeEventListener('pointermove', onMove, true);
    window.removeEventListener('pointerup', onUp, true);
    window.removeEventListener('pointercancel', endDrag, true);
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('blur', endDrag);
    if (d.raf) cancelAnimationFrame(d.raf);
    if (d.line) d.line.remove();
    if (d.ghost) d.ghost.remove();
    if (d.row) d.row.classList.remove('evs-moving');
    document.documentElement.classList.remove('evs-dragging');
  }
  // two clicks on the handle: to the top of its box
  function onDouble(ev) {
    ev.stopPropagation(); ev.preventDefault();
    const info = ev.currentTarget.__evs;
    if (!info || !canEdit()) return;
    const row = info.v.listElement, parent = row && row.parentElement;
    if (!parent) return;
    const first = Array.from(parent.children).find((c) => c.__evs && c.__evs.kind === info.kind && c.__evs.v.listElement === c);
    if (!first || first === row) return;
    try { moveItem(info.kind, info.v.id_, first.__evs.v.id_, null); } catch (e) { console.warn(TAG, e); }
  }

  // ---------- hooking in ----------
  function hook() {
    const E = window.Entry;
    if (!E || typeof E.loadProject !== 'function') return;
    if (!E.loadProject.__evs) {
      const orig = E.loadProject;
      const wrapped = function (...args) {
        const r = orig.apply(this, args);
        try { onLoaded(); } catch (e) { console.warn(TAG, '많이 쓴 순으로 놓지 못했습니다', e); }
        return r;
      };
      wrapped.__evs = true;
      E.loadProject = wrapped;
      console.info(TAG, '켜짐: 속성 탭에서 변수와 리스트의 순서를 정합니다.');
    }
    const ev = E.creationChangedEvent; // told of every change that can be undone
    if (ev && typeof ev.attach === 'function' && !ev.__evs) {
      ev.__evs = true;
      ev.attach(window, () => { dirty = true; if (panelOpen()) scheduleRecount(); });
    }
  }
  function tick() {
    try {
      hook();
      const E = window.Entry, vc = vcOf();
      if (!E || !vc) return;
      // a work opened before the hook was in (or past it): its arrays are not the ones seen
      if (E.isLoadProject === true && (vc.variables_ !== seenVars || vc.lists_ !== seenLists)) onLoaded();
      if (!active()) return;
      watch();
      // A work saved for the first time, or saved as a copy, gets a new address without being
      // opened again: once the address has stood a while with the same work under it, the mode is
      // kept under it too (unless that address already has one of its own).
      const id = currentPid();
      if (id !== pid && opened) {
        if (++pidSince >= 10) {
          pid = id; pidSince = 0;
          if (id && !readStore().projects[id]) persist();
        }
      } else pidSince = 0;
      if (dirty && panelOpen()) scheduleRecount();
    } catch (e) { console.warn(TAG, e); }
  }
  tick();
  setInterval(tick, 1000);
  // until Entry is there, look often (for a minute): the site opens the work soon after
  let looks = 0;
  const early = setInterval(() => {
    try { hook(); } catch (e) { /* the tick will say */ }
    if (++looks > 2000 || (window.Entry && window.Entry.loadProject && window.Entry.loadProject.__evs)) clearInterval(early);
  }, 30);

  // for a look from the console
  window.__entryVarSort = {
    state: () => JSON.parse(JSON.stringify(st)),
    counts: () => { recount(); const o = {}; for (const k of NAMES) o[k] = items(k).map((v) => [v.name_, countOf(k, v)]); return o; },
    setMode, moveItem,
  };
})();
