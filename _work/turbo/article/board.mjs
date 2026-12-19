// The write-up prepared for the Entry board (playentry.org, 노하우&팁).
// What the board's write box (SmartEditor ONE 2.20.0, started by the site with its own settings) allows, read from the
// site's scripts and tried in a local copy of the box (.tmp/board, 2026-12-19):
//   - pasted text and markup are turned into paragraphs by the editor's service; a picture inside pasted markup
//     (data: address) is thrown away with a warning, so text and pictures cannot go in with one paste;
//   - a picture alone on the clipboard is uploaded and placed after the caret (one per paste, PNG or JPG, 1 MB at most;
//     the picture button takes two files at a time);
//   - no bullet lists; attachments: ent, eo, hwp, ppt(x), doc(x), png, jpg, pdf up to 10 MB;
//   - the server refuses a post with a forbidden word or a forbidden character (µ × ÷ → · … — “ ” ① ■ and so on),
//     and tells which one; the same check answers without login (boardcheck.mjs).
// So this module cuts the write-up at its pictures and writes a helper page that puts the pieces on the clipboard
// one after another, text and picture in turn.
// A post may have variants (say, with one address or another): a part with `only: [names]` belongs to those
// variants alone, and a token such as {STORE} in the text stands for what the poster types into the helper page
// (writeHelper's `choice`).
import fs from 'node:fs';
import path from 'node:path';
import { esc } from './charts.mjs';

// characters the board refuses, written another way
export const boardSafe = (s) => s.replace(/µ/g, 'u').replace(/−/g, '-').replace(/\s*→\s*/g, ' -> ').replace(/\s*×\s*/g, ' 곱하기 ').replace(/\s*÷\s*/g, ' 나누기 ');
// A link keeps only its words in the sentence; its address follows on a line of its own (the address alone when the
// sentence has one link, "words: address" when it has several).
// The write box makes a link of an address in pasted plain text together with everything after it on that line
// (tried in the local copy of the box), so an address must be the last thing on its line.
const LINK = /\[([^\]]+)\]\((https?:[^)]+)\)/g;
const linksOf = (s) => [...s.matchAll(LINK)].map(m => ({ words: m[1], url: m[2] }));
export const plain = (s) => boardSafe(s.replace(/\*\*(.+?)\*\*/g, '$1').replace(/`(.+?)`/g, '$1').replace(LINK, '$1'));
const rich = (s) => esc(boardSafe(s)).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '$1').replace(LINK, '$1');
// only letters the board is known to take: ASCII, Hangul syllables and single Hangul letters
export function assertBoardChars(text, what) {
    const odd = [...new Set([...text].filter(ch => { const c = ch.codePointAt(0); return !(c === 10 || (c >= 0x20 && c <= 0x7e) || (c >= 0xac00 && c <= 0xd7a3) || (c >= 0x3131 && c <= 0x318e)); }))];
    if (odd.length) throw new Error(`${what}: characters the Entry board may refuse: ${odd.join(' ')}`);
}

// the write-up as board pieces: { kind: 'text', lines } and { kind: 'pic', no, name, file }
// variant: leaves out the parts whose `only` does not name it
export function boardPieces(doc, variant = null) {
    const pieces = [];
    let cur = [];
    const blank = () => { if (cur.length && cur[cur.length - 1].k !== 'blank') cur.push({ k: 'blank' }); };
    const flush = () => {
        while (cur.length && cur[cur.length - 1].k === 'blank') cur.pop();
        if (cur.length) pieces.push({ kind: 'text', lines: cur });
        cur = [];
    };
    const para = (src) => { cur.push({ k: 'p', src }); const ls = linksOf(src); for (const l of ls) cur.push({ k: 'link', words: ls.length > 1 ? l.words : '', url: l.url }); };
    para(doc.sub); blank();
    for (const p of doc.parts) {
        if (p.only && variant !== null && !p.only.includes(variant)) continue;
        if (p.t === 'h2') { blank(); cur.push({ k: 'h2', src: p.text }); blank(); }
        else if (p.t === 'h3') { blank(); cur.push({ k: 'h3', src: p.text }); blank(); }
        else if (p.t === 'p') { para(p.text); blank(); }
        else if (p.t === 'addr') { cur.push({ k: 'link', words: '', url: p.url }); blank(); }      // an address on a line of its own (it may be a token)
        else if (p.t === 'steps') { p.items.forEach((i, n) => para(`${n + 1}. ${i}`)); blank(); }
        else if (p.t === 'ul') { for (const i of p.items) para('- ' + i); blank(); }
        else if (p.t === 'tiles') { for (const i of p.items) cur.push({ k: 'p', src: `- ${i.label}: ${i.value} (${i.sub})` }); blank(); }
        else if (p.t === 'fig') {
            flush();
            pieces.push({ kind: 'pic', no: p.no, name: p.name, file: `사진${p.no} ${p.name}.png` });
            if (p.note) { para(p.note); blank(); }
        }
    }
    flush();
    for (const pc of pieces) {
        if (pc.kind !== 'text') continue;
        pc.text = pc.lines.map(l => (l.k === 'blank' ? '' : l.k === 'link' ? (l.words ? `${plain(l.words)}: ` : '') + l.url : plain(l.src))).join('\n');
        pc.html = pc.lines.map(l => (l.k === 'blank' ? '<p><br></p>'
            : l.k === 'link' ? `<p>${l.words ? rich(l.words) + ': ' : ''}<a href="${esc(l.url)}">${esc(l.url)}</a></p>`
            : l.k === 'h2' ? `<p><span style="font-size:24px"><b>${rich(l.src)}</b></span></p>`
            : l.k === 'h3' ? `<p><span style="font-size:19px"><b>${rich(l.src)}</b></span></p>`
            : `<p>${rich(l.src)}</p>`)).join('');
        const head = pc.lines.find(l => l.k === 'h2' || l.k === 'h3');
        const first = plain(pc.lines.find(l => l.k === 'p' || l.k === 'h2' || l.k === 'h3').src);
        pc.label = head ? plain(head.src) : first.slice(0, 34) + (first.length > 34 ? ' ...' : '');
        pc.chars = pc.text.length;
    }
    return pieces;
}

// the whole post as one text: the pieces with a line "사진 N" where each picture goes
export const boardWhole = (doc, pieces = boardPieces(doc)) => [plain(doc.title), '', ...pieces.flatMap(pc => (pc.kind === 'pic' ? [`사진 ${pc.no}`, ''] : [pc.text, '']))].join('\n').replace(/\n+$/, '') + '\n';

const CSS = `
:root{--bg:#ffffff;--panel:#f4f5f7;--ink:#191919;--ink2:#666;--rule:#e4e4e4;--accent:#1a5fb4;--on:#ffffff;--done:#0b7a3e;--now:#fff6d6;--nowrule:#e0b100;color-scheme:light}
@media (max-width:560px){main{padding:20px 14px 100px} ul.items li{grid-template-columns:30px 40px minmax(0,1fr);} ul.items li button.one{grid-column:3;justify-self:start}}
@media (prefers-color-scheme:dark){:root{--bg:#17181b;--panel:#202226;--ink:#efefef;--ink2:#9c9c9c;--rule:#303338;--accent:#7db4f5;--on:#10131a;--done:#4cc38a;--now:#33290a;--nowrule:#c79a00;color-scheme:dark}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font-family:"Malgun Gothic","Apple SD Gothic Neo",sans-serif;font-size:16px;line-height:1.65;word-break:keep-all;overflow-wrap:anywhere}
main{max-width:860px;margin:0 auto;padding:32px 20px 120px}
h1{font-size:28px;line-height:1.3;margin:0 0 6px}
.lead{color:var(--ink2);margin:0 0 20px}
h2{font-size:19px;margin:30px 0 10px}
ol.how{margin:0;padding-left:1.4em;display:flex;flex-direction:column;gap:6px}
kbd{font-family:Consolas,monospace;font-size:.88em;border:1px solid var(--rule);border-bottom-width:2px;border-radius:5px;padding:1px 6px;background:var(--panel);white-space:nowrap}
.why{margin:14px 0 0;padding:12px 14px;background:var(--panel);border-radius:8px;font-size:14.5px;color:var(--ink2)}
.titlebox{display:flex;gap:12px;align-items:center;padding:12px 14px;border:1px solid var(--rule);border-radius:8px}
.titlebox b{flex:1;font-size:17px}
button{font:inherit;cursor:pointer;border-radius:8px;border:1px solid var(--rule);background:var(--bg);color:var(--ink);padding:7px 14px}
button:hover{border-color:var(--accent)}
button:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
button.main{background:var(--accent);border-color:var(--accent);color:var(--on);font-weight:700;font-size:18px;padding:13px 22px;flex:1 1 300px;text-align:left}
.bar{position:sticky;top:0;z-index:5;background:var(--bg);border-bottom:2px solid var(--ink);padding:12px 0 10px;margin-top:8px}
.barrow{display:flex;flex-wrap:wrap;gap:10px;align-items:stretch}
.barrow button{white-space:nowrap} .barrow button.main{white-space:normal}
.count{font-family:Consolas,monospace;font-size:15px;color:var(--ink2);min-width:74px;min-height:44px;white-space:nowrap;display:flex;align-items:center;justify-content:center;border:1px solid var(--rule);border-radius:8px}
.status{min-height:26px;margin-top:8px;font-size:15px;color:var(--ink2)}
.status.ok{color:var(--done);font-weight:700}
.status.err{color:#c0392b;font-weight:700}
.opts{display:flex;flex-wrap:wrap;gap:4px 18px;margin-top:6px;font-size:14.5px;color:var(--ink2)}
.opts label{display:inline-flex;gap:6px;align-items:center;cursor:pointer}
ul.items{list-style:none;margin:14px 0 0;padding:0;display:flex;flex-direction:column;gap:8px}
ul.items li{display:grid;grid-template-columns:40px 46px minmax(0,1fr) auto;gap:10px;align-items:center;padding:10px 12px;border:1px solid var(--rule);border-radius:8px;scroll-margin-top:190px}
ul.items li.now{background:var(--now);border-color:var(--nowrule)}
ul.items li.done{color:var(--ink2)}
.choice{display:flex;flex-direction:column;gap:10px;padding:14px;border:2px solid var(--accent);border-radius:8px}
.choice label.f{display:flex;flex-direction:column;gap:4px;font-weight:600}
.choice input[type=text]{font:inherit;font-weight:400;padding:8px 10px;border:1px solid var(--rule);border-radius:6px;background:var(--bg);color:var(--ink);width:100%}
.choice input[type=text]:focus-visible{outline:3px solid var(--accent);outline-offset:1px}
.choice label.s{display:inline-flex;gap:8px;align-items:center;cursor:pointer}
.choice .help{font-size:14px;color:var(--ink2);font-weight:400}
.choice .now{font-size:14.5px;padding:8px 10px;background:var(--panel);border-radius:6px}
.choice .now.warn{color:#c0392b;font-weight:700}
.n{font-family:Consolas,monospace;font-size:14px;color:var(--ink2);text-align:right}
.kind{font-size:13px;font-weight:700;text-align:center;border-radius:6px;padding:2px 0;background:var(--panel)}
li.done .n::before{content:"✓ ";color:var(--done);font-weight:700}
.what{min-width:0}
.what .t{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.what .s{font-size:13.5px;color:var(--ink2)}
.what img{display:block;max-width:min(100%,360px);height:auto;margin-top:6px;border:1px solid var(--rule);border-radius:4px;background:#fff}
.end{margin-top:26px;padding:16px 18px;border:2px solid var(--ink);border-radius:8px}
.end h2{margin-top:0}
footer{margin-top:28px;font-size:13.5px;color:var(--ink2)}
textarea.hid{position:fixed;left:-9999px;top:0;opacity:0}
`;

const JS = `
const ITEMS = JSON.parse(document.getElementById('items').textContent);
const $ = (id) => document.getElementById(id);
const CHOICE = JSON.parse(document.getElementById('choice').textContent);
const KEY = 'entry-board-helper:' + ITEMS.length + ':' + (ITEMS[0].chars || document.title.length);
// what the poster typed and ticked; the variant it means; a text with its tokens filled in
const fieldsNow = () => Object.fromEntries((CHOICE ? CHOICE.fields : []).map(f => [f.id, $('f-' + f.id).value.trim()]));
const switchesNow = () => Object.fromEntries((CHOICE ? CHOICE.switches : []).map(w => [w.id, $('s-' + w.id).checked]));
const variantNow = () => (CHOICE ? PICK(fieldsNow(), switchesNow()) : null);
const escHtml = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fill = (t, html) => { if (!CHOICE) return t; const v = fieldsNow(); for (const f of CHOICE.fields) t = t.split(f.token).join(html ? escHtml(v[f.id]) : v[f.id]); return t; };
const cur = (it) => (it.v ? it.v[variantNow()] : it);
let step = Math.min(Number(localStorage.getItem(KEY) || 0), ITEMS.length);
const say = (text, cls) => { const s = $('status'); s.textContent = text; s.className = 'status ' + (cls || ''); };
const plainOnly = () => document.querySelector('input[name=fmt]:checked').value === 'plain';
const pngBlob = (i) => { const src = document.querySelector('#item' + i + ' img').src; const bin = atob(src.slice(src.indexOf(',') + 1)); const u8 = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) u8[k] = bin.charCodeAt(k); return new Blob([u8], { type: 'image/png' }); };
function oldCopy(text) { const t = $('hid'); t.value = text; t.select(); const ok = document.execCommand('copy'); t.blur(); return ok; }
async function copyText(text, html) {
    try {
        if (html && !plainOnly()) await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([text], { type: 'text/plain' }) })]);
        else await navigator.clipboard.writeText(text);
        return true;
    } catch (e) { return oldCopy(text); }
}
async function copyItem(i) {
    const it = ITEMS[i];
    if (it.kind === 'pic') {
        try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob(i) })]); }
        catch (e) { say('복사하지 못했습니다: 사진 ' + it.no + '. 아래 목록의 그림을 마우스 오른쪽 단추로 눌러 "이미지 복사"를 고르세요.', 'err'); return false; }
        say('복사했습니다: 사진 ' + it.no + ' (' + it.name + '). 글쓰기 창에서 Ctrl+V. 사진이 보인 뒤에 다음으로 넘어가세요.', 'ok');
    } else {
        const c = cur(it);
        if (!(await copyText(fill(c.text), fill(c.html, true)))) { say('복사하지 못했습니다. 브라우저가 클립보드 쓰기를 막았습니다.', 'err'); return false; }
        say('복사했습니다: 글 ' + it.tn + ' (' + it.label + '). 글쓰기 창에서 Ctrl+V.', 'ok');
    }
    return true;
}
function paint() {
    ITEMS.forEach((it, i) => { const li = $('item' + i); li.classList.toggle('done', i < step); li.classList.toggle('now', i === step); });
    $('count').textContent = Math.min(step + 1, ITEMS.length) + ' / ' + ITEMS.length;
    const b = $('next');
    if (step >= ITEMS.length) { b.textContent = '모두 복사했습니다'; b.disabled = true; $('end').scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    else { const it = ITEMS[step]; b.disabled = false; b.textContent = '다음 것 복사: ' + (it.kind === 'pic' ? '사진 ' + it.no + ' (' + it.name + ')' : '글 ' + it.tn + ' (' + it.label + ')'); }
    localStorage.setItem(KEY, String(step));
}
$('next').addEventListener('click', async () => {
    if (step >= ITEMS.length) return;
    if (await copyItem(step)) { step++; paint(); const li = $('item' + Math.min(step, ITEMS.length - 1)); li.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    $('next').focus();
});
$('back').addEventListener('click', () => { if (step > 0) { step--; paint(); say('한 칸 뒤로 갔습니다.'); } });
$('reset').addEventListener('click', () => { step = 0; paint(); say('처음으로 돌아갔습니다.'); window.scrollTo({ top: 0 }); });
$('copytitle').addEventListener('click', async () => { say((await copyText($('title').textContent)) ? '제목을 복사했습니다. 글쓰기 창의 제목 칸에서 Ctrl+V.' : '복사하지 못했습니다.', 'ok'); });
$('copyall').addEventListener('click', async () => { say((await copyText(CHOICE ? fill(JSON.parse($('alltexts').textContent)[variantNow()]) : $('alltext').textContent)) ? '글 전체를 글자만 복사했습니다. 사진 자리는 "사진 N"으로 적혀 있습니다.' : '복사하지 못했습니다.', 'ok'); });
document.querySelectorAll('button.one').forEach(b => b.addEventListener('click', async () => { const i = Number(b.dataset.i); if (await copyItem(i)) { step = i + 1; paint(); } }));
paint();
if (CHOICE) {
    // the choice is kept between visits; the list shows what the pieces hold now
    const CK = KEY + ':choice';
    let saved = {}; try { saved = JSON.parse(localStorage.getItem(CK) || '{}'); } catch (e) { saved = {}; }
    for (const f of CHOICE.fields) if (typeof saved['f-' + f.id] === 'string') $('f-' + f.id).value = saved['f-' + f.id];
    for (const w of CHOICE.switches) if (typeof saved['s-' + w.id] === 'boolean') $('s-' + w.id).checked = saved['s-' + w.id];
    const show = () => {
        const f = fieldsNow(), v = variantNow();
        const odd = Object.values(f).join('').replace(/[\x21-\x7e]/g, '');
        const bad = CHOICE.fields.filter(x => f[x.id] && !new RegExp(x.pattern).test(f[x.id]));
        const n = $('choice-now');
        n.className = 'now' + (odd || bad.length ? ' warn' : '');
        n.textContent = odd ? '주소에 영문, 숫자, 기호가 아닌 글자가 있습니다: ' + [...new Set(odd)].join(' ') + ' (엔트리 게시판이 거부할 수 있습니다)'
            : bad.length ? bad[0].label + '의 모양이 다릅니다. ' + bad[0].hint + ' 그대로 두면 적힌 대로 들어갑니다.'
            : CHOICE.says[v];
        ITEMS.forEach((it, i) => { if (it.v) document.querySelector('#item' + i + ' .s').textContent = '글 ' + it.tn + ', ' + fill(it.v[v].text).length.toLocaleString('en-US') + '자 (위에서 고른 것에 따라 바뀌는 조각)'; });
        const keep = {};
        for (const x of CHOICE.fields) keep['f-' + x.id] = $('f-' + x.id).value;
        for (const w of CHOICE.switches) keep['s-' + w.id] = $('s-' + w.id).checked;
        localStorage.setItem(CK, JSON.stringify(keep));
    };
    for (const f of CHOICE.fields) $('f-' + f.id).addEventListener('input', show);
    for (const w of CHOICE.switches) $('s-' + w.id).addEventListener('change', show);
    show();
}
$('next').focus();
`;

// the helper page: every piece with a copy button, the pictures inside the page itself
// choice (for a post with variants): { variants: [names, the first is the one shown before anything is chosen],
//   fields: [{ id, token, label, placeholder, help, pattern, hint }], switches: [{ id, label, on }],
//   pick: source of a function (fields, switches) => variant name, says: { name: one line on what the post will hold },
//   intro: a sentence above the fields }; allText is then { name: text }
// pdf: false for a post that has no PDF beside it (the page then says nothing about attaching one)
export function writeHelper(doc, dest, { allText, checked, choice = null, pdf = true }) {
    const names = choice ? choice.variants : [null];
    const sets = names.map(n => boardPieces(doc, n));
    const pieces = sets[0];
    const title = plain(doc.title);
    assertBoardChars(title, 'title');
    // the variants must be the same pieces in the same order: only the words of a text piece may differ
    for (const set of sets) if (set.length !== pieces.length || set.some((pc, i) => pc.kind !== pieces[i].kind || pc.no !== pieces[i].no)) throw new Error('the variants of the post do not cut into the same pieces');
    let tn = 0;
    pieces.forEach((pc, i) => { if (pc.kind === 'text') { pc.tn = ++tn; sets.forEach((set, k) => assertBoardChars(set[i].text, 'text piece ' + tn + (names[k] ? ' (' + names[k] + ')' : ''))); } });
    const items = pieces.map((pc, i) => {
        if (pc.kind === 'pic') return { kind: 'pic', no: pc.no, name: pc.name };
        const differs = sets.some(set => set[i].text !== pc.text);
        if (!differs) return { kind: 'text', tn: pc.tn, label: pc.label, chars: pc.chars, text: pc.text, html: pc.html };
        return { kind: 'text', tn: pc.tn, label: pc.label, v: Object.fromEntries(sets.map((set, k) => [names[k], { text: set[i].text, html: set[i].html }])) };
    });
    const choiceBox = !choice ? '' : `
<h2>${esc(choice.heading)}</h2>
<div class="choice">
<div class="help">${choice.intro}</div>
${choice.fields.map(f => `<label class="f">${esc(f.label)}<input type="text" id="f-${f.id}" placeholder="${esc(f.placeholder)}" autocomplete="off" spellcheck="false"><span class="help">${f.help}</span></label>`).join('\n')}
${choice.switches.map(w => `<label class="s"><input type="checkbox" id="s-${w.id}"${w.on ? ' checked' : ''}> ${esc(w.label)}</label>`).join('\n')}
<div class="now" id="choice-now" role="status"></div>
</div>
`;
    const row = (pc, i) => (pc.kind === 'pic'
        ? `<li id="item${i}"><span class="n">${i + 1}</span><span class="kind">사진</span><div class="what"><div class="t">사진 ${pc.no}. ${esc(pc.name)}</div><img alt="사진 ${pc.no} ${esc(pc.name)}" src="data:image/png;base64,${fs.readFileSync(path.join(dest, pc.file)).toString('base64')}"></div><button class="one" data-i="${i}">복사</button></li>`
        : `<li id="item${i}"><span class="n">${i + 1}</span><span class="kind">글</span><div class="what"><div class="t">${esc(pc.label)}</div><div class="s">글 ${pc.tn}, ${pc.chars.toLocaleString('en-US')}자</div></div><button class="one" data-i="${i}">복사</button></li>`);
    const nPic = pieces.filter(p => p.kind === 'pic').length;
    const html = `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<title>노하우&amp;팁에 올리기: ${esc(title)}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>${CSS}</style>
</head>
<body>
<main>
<h1>엔트리 노하우&amp;팁에 올리기</h1>
<p class="lead">글 ${tn}조각과 사진 ${nPic}장을 차례대로 복사해서 글쓰기 칸에 붙여넣는 페이지입니다. 단추 하나만 되풀이해서 누르면 됩니다.</p>

<h2>올리는 순서</h2>
<ol class="how">
${choice ? `<li>먼저 아래의 <b>${esc(choice.heading)}</b> 칸을 채웁니다. 글에 들어갈 내용이 거기서 정해집니다.</li>` : ''}<li>엔트리에서 커뮤니티, 노하우&amp;팁, 글쓰기를 엽니다. 이 페이지와 나란히 두면 편합니다.</li>
<li>아래의 <b>제목 복사</b>를 누르고 글쓰기 창의 제목 칸에 붙여넣습니다(<kbd>Ctrl+V</kbd>).</li>
<li>글쓰기 창의 본문 칸을 한 번 누릅니다.</li>
<li>이 페이지에서 <b>다음 것 복사</b>를 누르고(<kbd>Space</kbd>도 됩니다), 글쓰기 창으로 가서 <kbd>Ctrl+V</kbd>. 이것을 ${items.length}번 되풀이합니다. 창은 <kbd>Alt+Tab</kbd>으로 오가면 본문의 커서가 제자리에 남습니다.</li>
<li>사진은 올라가는 데 1~2초가 걸립니다. 사진이 보인 뒤에 다음 것을 붙여넣습니다.</li>
<li>끝나면 말머리를 고르고 등록합니다.${pdf ? ' PDF를 함께 올리려면 글쓰기 칸 위의 파일 단추로 첨부합니다.' : ''}</li>
</ol>
<p class="why">한 번에 다 붙여넣을 수 없는 까닭: 엔트리의 글쓰기 칸은 글에 섞여 들어온 그림을 버리고, 그림은 한 장씩 따로 붙여넣은 것만 받습니다. 그래서 글과 사진을 번갈아 붙입니다. 순서는 이 페이지가 기억합니다.</p>

${choiceBox}
<h2>제목</h2>
<div class="titlebox"><b id="title">${esc(title)}</b><button id="copytitle">제목 복사</button></div>

<h2>본문</h2>
<div class="bar">
<div class="barrow"><span class="count" id="count"></span><button class="main" id="next"></button><button id="back">한 칸 뒤로</button><button id="reset">처음부터</button></div>
<div class="status" id="status" role="status">단추를 누르면 클립보드에 복사됩니다.</div>
<div class="opts"><span>글의 서식:</span><label><input type="radio" name="fmt" value="rich" checked> 굵은 제목 포함</label><label><input type="radio" name="fmt" value="plain"> 글자만</label></div>
</div>
<ul class="items">
${pieces.map(row).join('\n')}
</ul>

<div class="end" id="end">
<h2>다 붙여넣은 뒤</h2>
<ol class="how">
<li>사진 ${nPic}장이 글 사이에 차례대로 들어갔는지 훑어봅니다.</li>
${pdf ? '<li>함께 올릴 파일이 있으면 파일 단추로 첨부합니다. 같은 폴더의 PDF는 올릴 수 있는 형식이고 크기 제한(10 MB)보다 작습니다.</li>' : ''}
<li>말머리를 고르고 등록을 누릅니다.</li>
</ol>
<p class="why">사진 순서가 어긋났으면 <b>한 칸 뒤로</b>나 목록의 <b>복사</b> 단추로 그 조각만 다시 복사할 수 있습니다. 다른 방법으로, <button id="copyall">글 전체를 한 번에 복사</button>한 뒤 "사진 N"이라고 적힌 줄마다 목록의 사진을 복사해 붙여도 됩니다.</p>
</div>

<footer>${esc(checked)}</footer>
</main>
<textarea class="hid" id="hid" aria-hidden="true" tabindex="-1"></textarea>
${choice ? `<script type="application/json" id="alltexts">${JSON.stringify(allText).replace(/</g, '\\u003c')}</script>` : `<pre id="alltext" hidden>${esc(allText)}</pre>`}
<script type="application/json" id="items">${JSON.stringify(items).replace(/</g, '\\u003c')}</script>
<script type="application/json" id="choice">${JSON.stringify(choice ? { fields: choice.fields.map(f => ({ id: f.id, token: f.token, label: f.label, pattern: f.pattern, hint: f.hint })), switches: choice.switches.map(w => ({ id: w.id })), says: choice.says } : null).replace(/</g, '\\u003c')}</script>
<script>${choice ? 'const PICK = ' + choice.pick + ';' : ''}${JS}</script>
</body>
</html>
`;
    fs.writeFileSync(path.join(dest, '올리기 도우미.html'), html);
    return { pieces, title, bytes: html.length };
}
