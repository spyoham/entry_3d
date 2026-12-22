// The popup's list of what works have saved (src/save.js): delete it, write it to a file, read it back.
import { clearSaves, exportSaves, importSaves, listSaves, removeSaves } from './src/savedb.js';

const $ = (id) => document.getElementById(id);
const say = (text, bad = false) => { $('saves-note').textContent = text; $('saves-note').classList.toggle('bad', bad); };
const size = (n) => (n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);
const date = (t) => {
    const d = new Date(t);
    const old = d.getFullYear() !== new Date().getFullYear();
    return d.toLocaleString('ko-KR', { ...(old ? { year: 'numeric' } : {}), month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
};

/** Runs what a button is for, and says what went wrong if something did. */
async function run(job) {
    try { await job(); } catch (err) { say(err?.message ?? String(err), true); }
}
/** What cannot be taken back asks for a second press. */
function twice(button, job) {
    const text = button.textContent;
    let timer = 0;
    button.addEventListener('click', () => {
        if (!timer) {
            button.textContent = '정말 삭제';
            button.classList.add('bad');
            timer = setTimeout(() => { timer = 0; button.textContent = text; button.classList.remove('bad'); }, 3000);
            return;
        }
        clearTimeout(timer);
        timer = 0;
        button.textContent = text;
        button.classList.remove('bad');
        run(job);
    });
}
function button(text, title) {
    const node = document.createElement('button');
    node.type = 'button';
    node.textContent = text;
    node.title = title;
    return node;
}
async function download(works) {
    const url = URL.createObjectURL(await exportSaves(works));
    const link = document.createElement('a');
    link.href = url;
    const now = new Date();
    link.download = `entry-save-${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
}

async function show() {
    const rows = await listSaves();
    $('saves').replaceChildren(...rows.map((row) => {
        const item = document.createElement('li');
        const text = document.createElement('span');
        const small = document.createElement('small');
        text.textContent = row.title;
        text.title = row.title;
        small.textContent = `${row.names}개 · ${size(row.size)} · ${date(row.updated)}`;
        text.append(small);
        const save = button('내보내기', '이 작품이 저장한 것만 파일로');
        save.addEventListener('click', () => run(() => download([row.work])));
        const remove = button('삭제', '이 작품이 저장한 것을 지웁니다');
        twice(remove, async () => { await removeSaves(row.work); say(''); await show(); });
        item.append(text, save, remove);
        return item;
    }));
    $('saves-none').hidden = rows.length > 0;
    $('saves-all').disabled = $('saves-clear').disabled = rows.length === 0;
}

$('saves-all').addEventListener('click', () => run(() => download(null)));
twice($('saves-clear'), async () => { await clearSaves(); say(''); await show(); });
$('saves-in').addEventListener('click', () => $('saves-file').click());
$('saves-file').addEventListener('change', () => run(async () => {
    const [file] = $('saves-file').files;
    if (!file) return;
    say('가져오는 중…');
    const count = await importSaves(file);
    $('saves-file').value = '';
    await show();
    say(`작품 ${count}개의 저장 데이터를 가져왔습니다. 열려 있는 작품은 새로 고치면 적용됩니다.`);
}));
run(show);
