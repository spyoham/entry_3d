const DEFAULTS = { enabled: true, mode: 'entry', turbo: false, tessvm: 'auto', threads: true, webgl: true };
const api = globalThis.chrome ?? globalThis.browser;
const $ = (id) => document.getElementById(id);

api.storage.local.get(DEFAULTS).then((s) => {
    $('enabled').checked = s.enabled !== false;
    $('turbo').checked = s.turbo === true;
    $('threads').checked = s.threads !== false;
    $('webgl').checked = s.webgl !== false;
    $('tessvm').value = ['auto', 'on', 'off'].includes(s.tessvm) ? s.tessvm : 'auto';
    for (const radio of document.querySelectorAll('input[name=mode]')) radio.checked = radio.value === (s.mode === 'js' ? 'js' : 'entry');
});
$('enabled').addEventListener('change', (e) => api.storage.local.set({ enabled: e.target.checked }));
$('turbo').addEventListener('change', (e) => api.storage.local.set({ turbo: e.target.checked }));
$('threads').addEventListener('change', (e) => api.storage.local.set({ threads: e.target.checked }));
$('webgl').addEventListener('change', (e) => api.storage.local.set({ webgl: e.target.checked }));
$('tessvm').addEventListener('change', (e) => api.storage.local.set({ tessvm: e.target.value }));
// the page for .ent files, with the settings chosen here
$('open').addEventListener('click', async (event) => {
    event.preventDefault();
    const s = await api.storage.local.get(DEFAULTS);
    const query = new URLSearchParams({ mode: s.mode === 'js' ? 'js' : 'entry', tessvm: ['auto', 'on', 'off'].includes(s.tessvm) ? s.tessvm : 'auto', ...(s.turbo === true ? { turbo: '1' } : {}), ...(s.threads === false ? { threads: '0' } : {}), ...(s.webgl === false ? { webgl: '0' } : {}) });
    // file.html fetches Entry's default pictures and sound and goes on to player.html with them
    api.tabs.create({ url: api.runtime.getURL('file.html') + '?' + query });
});
for (const radio of document.querySelectorAll('input[name=mode]')) {
    radio.addEventListener('change', () => { if (radio.checked) api.storage.local.set({ mode: radio.value }); });
}
