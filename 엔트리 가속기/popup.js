const DEFAULTS = { enabled: true, mode: 'entry', turbo: false, tessvm: 'auto' };
const api = globalThis.chrome ?? globalThis.browser;
const $ = (id) => document.getElementById(id);

api.storage.local.get(DEFAULTS).then((s) => {
    $('enabled').checked = s.enabled !== false;
    $('turbo').checked = s.turbo === true;
    $('tessvm').value = ['auto', 'on', 'off'].includes(s.tessvm) ? s.tessvm : 'auto';
    for (const radio of document.querySelectorAll('input[name=mode]')) radio.checked = radio.value === (s.mode === 'js' ? 'js' : 'entry');
});
$('enabled').addEventListener('change', (e) => api.storage.local.set({ enabled: e.target.checked }));
$('turbo').addEventListener('change', (e) => api.storage.local.set({ turbo: e.target.checked }));
$('tessvm').addEventListener('change', (e) => api.storage.local.set({ tessvm: e.target.value }));
// the page for .ent files, with the settings chosen here
$('open').addEventListener('click', async (event) => {
    event.preventDefault();
    const s = await api.storage.local.get(DEFAULTS);
    const query = new URLSearchParams({ mode: s.mode === 'js' ? 'js' : 'entry', tessvm: ['auto', 'on', 'off'].includes(s.tessvm) ? s.tessvm : 'auto', ...(s.turbo === true ? { turbo: '1' } : {}) });
    api.tabs.create({ url: api.runtime.getURL('player.html') + '?' + query });
});
for (const radio of document.querySelectorAll('input[name=mode]')) {
    radio.addEventListener('change', () => { if (radio.checked) api.storage.local.set({ mode: radio.value }); });
}
