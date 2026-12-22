// The extension's worker: keeps what works save (src/save.js) in the extension's own database, where
// the popup can list it, delete it and write it to a file. The player on playentry.org reaches it
// through content.js, over a port per opened work. The worker runs only while there is something to do.
//
// It also decides whether the pages of playentry.org are asked for with the rule of isolation.json: a
// header (Document-Isolation-Policy) without which a browser does not let a page share memory with
// other threads (src/threads.js). Only while those are wanted: in the JS mode, with the switch on.
import { saveKeeper } from './src/savelink.js';

const api = globalThis.chrome ?? globalThis.browser;
async function isolation() {
    const s = await api.storage.local.get({ enabled: true, mode: 'entry', threads: true });
    const wanted = s.enabled !== false && s.mode === 'js' && s.threads !== false;
    await api.declarativeNetRequest?.updateEnabledRulesets(wanted ? { enableRulesetIds: ['isolation'] } : { disableRulesetIds: ['isolation'] });
}
const renew = () => isolation().catch((err) => console.warn('[엔트리 가속기]', err?.message ?? err));
api.runtime.onInstalled.addListener(renew); // (an update of the extension forgets which rules were on)
api.runtime.onStartup.addListener(renew);
api.storage.onChanged.addListener((changes, area) => { if (area === 'local' && ('enabled' in changes || 'mode' in changes || 'threads' in changes)) renew(); });
api.runtime.onConnect.addListener((port) => {
    if (port.name !== 'saves') return;
    port.onMessage.addListener(saveKeeper((message) => {
        try { port.postMessage(message); } catch { /* the tab is gone */ }
    }));
    port.postMessage({ hello: true });
});
