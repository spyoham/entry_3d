// The extension's worker: keeps what works save (src/save.js) in the extension's own database, where
// the popup can list it, delete it and write it to a file. The player on playentry.org reaches it
// through content.js, over a port per opened work. The worker runs only while there is something to do.
import { saveKeeper } from './src/savelink.js';

const api = globalThis.chrome ?? globalThis.browser;
api.runtime.onConnect.addListener((port) => {
    if (port.name !== 'saves') return;
    port.onMessage.addListener(saveKeeper((message) => {
        try { port.postMessage(message); } catch { /* the tab is gone */ }
    }));
    port.postMessage({ hello: true });
});
