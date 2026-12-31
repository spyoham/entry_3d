// 엔트리 이야기 정확한 시각
// 사이트는 글마다 서버가 적은 등록 시각(created, 1000분의 1초까지)을 받아 놓고 분까지만 보여 준다.
// 화면의 시각을 그린 React 컴포넌트에서 그 값을 읽어 뒤에 초를 붙인다. 서버에 따로 묻지 않는다.
(() => {
  const MARK = 'data-exact-time';
  const two = (n, w = 2) => String(n).padStart(w, '0');

  // 이 글자를 그린 컴포넌트에서 가장 가까운 created. 엔트리 이야기의 글이나 댓글이 아니면 null.
  function createdOf(el) {
    const name = Object.keys(el).find((k) => k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$'));
    let created = null;
    for (let f = name && el[name]; f; f = f.return) {
      const p = f.memoizedProps;
      if (!created && p && typeof p.created === 'string') created = p.created;
      if (String(f.key).startsWith('entrystory_item_')) return created;
    }
    return null;
  }

  function mark(em) {
    const shown = em.textContent.match(/\d{1,2}:(\d\d)$/);
    if (!shown) return;
    const d = new Date(createdOf(em) || NaN);
    if (isNaN(d)) return;
    const k = new Date(d.getTime() + 9 * 3600e3); // 한국 시간
    const full = `${k.getUTCFullYear()}-${two(k.getUTCMonth() + 1)}-${two(k.getUTCDate())} ${two(k.getUTCHours())}:${two(k.getUTCMinutes())}`;
    const sec = `:${two(d.getUTCSeconds())}.${two(d.getUTCMilliseconds(), 3)}`;
    const s = document.createElement('span');
    s.setAttribute(MARK, d.toISOString());
    s.title = `서버에 등록된 시각: ${full}${sec} (한국 시간)`;
    // 화면의 분과 맞으면 이어 붙이고, 다르면 온전한 시각을 따로 적는다.
    s.textContent = +shown[1] === d.getUTCMinutes() ? sec : ` (${full}${sec})`;
    em.append(s);
  }

  const scan = () => {
    if (!location.pathname.includes('/entrystory')) return; // 새로 고침 없이 옮겨 다니므로 그때그때 본다
    for (const em of document.querySelectorAll('em')) if (!em.childElementCount) mark(em);
  };
  // 더 불러온 글, 새 글, 펼친 댓글, 화면 이동은 모두 여기로 온다.
  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  scan();
})();
