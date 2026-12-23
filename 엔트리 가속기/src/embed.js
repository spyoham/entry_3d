/**
 * The extension's part that lives in the page of playentry.org: it puts the player in the place of
 * the site's own (the /iframe/<id> frame of a work page).
 *
 * It has to be the page's own world: the runtime compiles the work to JavaScript, which an
 * extension's content script is not allowed to do. The settings come from the content script
 * (which can read the extension's storage) as events on the document, and go back the same way
 * when the viewer changes them in the bar under the stage.
 */
import { Player } from './player.js';
import { linkedSaves } from './savelink.js';
import { cloudServerInfo, fetchWork, saveSharedVariables, signedInUser, siteResolver, workIdOf } from './site.js';

const settings = { enabled: true, mode: 'entry', turbo: false, tessvm: 'auto', threads: true, webgl: true };
let known = false; // the settings have arrived
let current = null; // { frame, holder, id, player, source }
const failed = new Set(); // frame addresses that could not be taken over: left to the site's player

function release(restore) {
    const was = current;
    if (!was) return;
    current = null;
    try { was.player?.dispose(); } catch { /* already gone */ }
    was.holder.remove();
    if (restore && was.frame.isConnected) {
        was.frame.style.display = '';
        was.frame.setAttribute('src', was.source);
    }
}

async function takeOver(frame) {
    const id = workIdOf(frame.getAttribute('src'));
    if (!id) return;
    release(false);
    const source = frame.getAttribute('src');
    const holder = document.createElement('div');
    holder.style.cssText = 'width: 100%; position: relative;';
    const mine = (current = { frame, holder, id, player: null, source });
    // the site's own player must not run (and sound) underneath
    frame.setAttribute('src', 'about:blank');
    frame.style.display = 'none';
    frame.after(holder);
    try {
        const user = signedInUser();
        const player = new Player(holder, {
            user: user ? { id: user.id || undefined, nickname: user.nickname || undefined } : {},
            mode: settings.mode,
            turbo: settings.turbo,
            tessvm: settings.tessvm,
            threads: settings.threads,
            webgl: settings.webgl,
            // the work's real-time variables live on Entry's server, and its shared ones are stored when it stops
            cloud: { serverInfo: () => cloudServerInfo(id), save: (variables) => saveSharedVariables(id, variables) },
            // what the work keeps for this viewer alone is in the extension's own storage: content.js passes it on
            saves: (project) => linkedSaves((port) => window.postMessage({ entryAccel: 'saves' }, location.origin, [port]), id, project.name || id),
            onChange: (p) => {
                if (p.mode === settings.mode && p.turbo === settings.turbo) return;
                settings.mode = p.mode;
                settings.turbo = p.turbo;
                document.dispatchEvent(new CustomEvent('entry-accel:save', { detail: JSON.stringify({ mode: p.mode, turbo: p.turbo }) }));
            },
        });
        mine.player = player;
        const work = await fetchWork(id);
        if (current !== mine) return;
        await player.load(work, siteResolver());
    } catch (err) {
        if (current !== mine) return;
        console.error('[엔트리 가속기]', err);
        // nothing is lost: the site's own player comes back
        failed.add(source);
        release(true);
    }
}

function scan() {
    if (!known) return;
    if (current && !current.frame.isConnected) release(false);
    if (!settings.enabled) { release(true); return; }
    for (const frame of document.querySelectorAll('iframe[src*="/iframe/"]')) {
        if (current?.frame === frame) continue;
        const src = frame.getAttribute('src');
        if (failed.has(src) || !workIdOf(src)) continue;
        takeOver(frame);
        return;
    }
}

let queued = false;
function later() {
    if (queued) return;
    queued = true;
    setTimeout(() => { queued = false; scan(); }, 50);
}

document.addEventListener('entry-accel:settings', (event) => {
    let next;
    try { next = JSON.parse(event.detail); } catch { return; }
    if (!next || typeof next !== 'object') return;
    const before = { ...settings };
    settings.enabled = next.enabled !== false;
    settings.mode = next.mode === 'js' ? 'js' : 'entry';
    settings.turbo = next.turbo === true;
    settings.tessvm = ['auto', 'on', 'off'].includes(next.tessvm) ? next.tessvm : 'auto';
    settings.threads = next.threads !== false;
    settings.webgl = next.webgl !== false;
    known = true;
    const player = current?.player;
    if (player && settings.enabled) {
        if (before.tessvm !== settings.tessvm) { player.tessvm = settings.tessvm; player.rebuild().catch(() => {}); }
        if (before.threads !== settings.threads) player.setThreads(settings.threads).catch(() => {});
        if (before.webgl !== settings.webgl) player.setWebgl(settings.webgl).catch(() => {});
        if (player.mode !== settings.mode) player.setMode(settings.mode).catch(() => {});
        if (player.turbo !== settings.turbo) player.setTurbo(settings.turbo);
    }
    if (before.enabled !== settings.enabled) failed.clear();
    scan();
});
new MutationObserver(later).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
document.dispatchEvent(new CustomEvent('entry-accel:ready'));
