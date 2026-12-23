// 엔트리 가속기: 작품 쪽의 실행 화면(/iframe/<id> 틀)을 가속기 실행기로 바꾼다.
// 실행기는 페이지 쪽에서 돈다(src/embed.js). 작품을 자바스크립트로 옮겨 돌리는데, 확장의 격리된
// 영역에서는 그렇게 만든 코드를 실행할 수 없기 때문이다. 이 파일은 설정(켜기, 계산 방식, 터보,
// tessvm 호환, 스레드, WebGL)을 확장 저장소에서 읽어 페이지에 알려 주고, 실행기 아래 막대에서 바꾼 것을 저장한다.
// 작품이 저장하는 값(@ 이름, src/save.js)도 여기를 거쳐 확장의 저장소(background.js)로 오간다.
(() => {
    'use strict';
    const api = globalThis.chrome ?? globalThis.browser;
    if (!api?.runtime?.getURL || !api.storage) return;
    const DEFAULTS = { enabled: true, mode: 'entry', turbo: false, tessvm: 'auto', threads: true, webgl: true };
    const settings = { ...DEFAULTS };
    const send = () => document.dispatchEvent(new CustomEvent('entry-accel:settings', { detail: JSON.stringify(settings) }));

    document.addEventListener('entry-accel:ready', send);
    document.addEventListener('entry-accel:save', (event) => {
        // the page is not trusted: only the two choices of the bar, and only their known values
        let wanted;
        try { wanted = JSON.parse(event.detail); } catch { return; }
        if (!wanted || typeof wanted !== 'object') return;
        const next = {};
        if (wanted.mode === 'entry' || wanted.mode === 'js') next.mode = wanted.mode;
        if (typeof wanted.turbo === 'boolean') next.turbo = wanted.turbo;
        Object.assign(settings, next);
        api.storage.local.set(next);
    });
    // What works keep between runs: the player opens a line of its own for it, passed on as it is to the
    // extension's worker (which offers no more on it than to read and write a work's values).
    window.addEventListener('message', (event) => {
        if (event.source !== window || event.data?.entryAccel !== 'saves' || !event.ports[0]) return;
        const [port] = event.ports;
        const lost = () => { port.postMessage({ lost: true }); port.close(); };
        let line;
        try { line = api.runtime.connect({ name: 'saves' }); } catch { lost(); return; } // (the extension was updated under the page)
        line.onMessage.addListener((message) => port.postMessage(message));
        line.onDisconnect.addListener(() => { void api.runtime.lastError; lost(); });
        port.onmessage = ({ data }) => { try { line.postMessage(data); } catch { lost(); } };
    });
    api.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local') return;
        let changed = false;
        for (const [key, change] of Object.entries(changes)) {
            if (!(key in DEFAULTS)) continue;
            const value = change.newValue ?? DEFAULTS[key];
            if (settings[key] !== value) { settings[key] = value; changed = true; }
        }
        if (changed) send();
    });
    api.storage.local.get(DEFAULTS).then((stored) => {
        Object.assign(settings, stored);
        const script = document.createElement('script');
        script.type = 'module';
        script.src = api.runtime.getURL('src/embed.js');
        (document.head ?? document.documentElement).appendChild(script);
    });
})();
