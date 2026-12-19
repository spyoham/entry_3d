// A local copy of the Entry board's write box, for trying what a paste does before a post is written by hand.
// The site's write page (community/tips/write) starts SmartEditor ONE 2.20.0 from editor-static.pstatic.net with the
// settings below (read from the site's scripts, 2026-12-19). Here the same editor starts on a blank local page:
// no Entry page is opened, nobody is logged in and nothing is uploaded. Three things are answered locally:
//   - the editor's settings request (the real one needs the login token),
//   - the upload of a picture (the site sends it to its picture store; here it is only counted),
//   - the conversion of pasted markup into paragraphs (the real one is the editor platform's service; the stand-in
//     keeps the text of every paragraph and whether it had bold letters, nothing else).
// So this shows what the editor does with the clipboard and where pasted things land, not how the real service
// styles pasted markup.
import { createRequire } from 'node:module';
const require = createRequire(new URL('../../../entry-vibe-coding/package.json', import.meta.url));
const { chromium } = require('@playwright/test');
export const ORIGIN = 'http://localhost:8765';
export async function openEditor({ headless = true, quiet = false, grant = true, channel } = {}) {
    const browser = await chromium.launch({ headless, channel });
    const ctx = await browser.newContext({ locale: 'ko-KR', viewport: { width: 1500, height: 1100 }, permissions: grant ? ['clipboard-read', 'clipboard-write'] : [] });
    const page = await ctx.newPage();
    page.setDefaultTimeout(8000);
    if (!quiet) {
        page.on('console', m => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 200)); });
        page.on('pageerror', e => console.log('[pageerror]', String(e).slice(0, 300)));
    }
    await page.route(ORIGIN + '/**', r => r.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html><meta charset="utf-8"><title>write box</title><body style="margin:0"><div id="ed" style="height:1000px;border:1px solid #ccc"></div>' }));
    await page.route('**/platform.editor.naver.com/**', r => r.fulfill({ status: 200, contentType: 'application/json; charset=utf-8', headers: { 'access-control-allow-origin': ORIGIN, 'access-control-allow-credentials': 'true' }, body: '{"serviceInfo":{"isInHouse":false}}' }));
    await page.route('**/undefined?documentWidth=*', async r => {
        const html = r.request().postData() || '';
        if (!globalThis.__posted) globalThis.__posted = []; globalThis.__posted.push(html);
        let paras = [...html.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)].map(m => m[1]);
        if (!paras.length) paras = html.replace(/^[\s\S]*<body[^>]*>|<\/body>[\s\S]*$/g, '').split(/<br\s*\/?>|<\/div>\s*<div[^>]*>|\n/).map(x => x.replace(/<\/?div[^>]*>/g, ''));
        const dec = (t) => t.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&#([0-9]+);/g, (m, d) => String.fromCharCode(Number(d))).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
        const comp = { '@ctype': 'text', layout: 'default', value: paras.map(p => ({ '@ctype': 'paragraph', nodes: [{ '@ctype': 'textNode', value: dec(p), style: Object.assign({ '@ctype': 'nodeStyle' }, /<b>/.test(p) ? { bold: true } : {}) }], style: { '@ctype': 'paragraphStyle' } })) };
        await r.fulfill({ status: 200, contentType: 'application/json; charset=utf-8', body: JSON.stringify(paras.length ? [comp] : []) });
    });
    await page.goto(ORIGIN + '/');
    await page.addScriptTag({ url: 'https://editor-static.pstatic.net/e/basic.desktop/2.20.0/se-launcher.js' });
    await page.waitForFunction(() => !!window.SmartEditor, null, { timeout: 30000 });
    const err = await page.evaluate(async () => {
        window.__uploads = []; window.__toasts = [];
        try {
            window.__ed = await window.SmartEditor.launch({
                appCode: 'entrypc001', token: 'x', document: null, containerElement: document.getElementById('ed'),
                productConfig: { help: false, documentWidth: 1062, contentStandardWidth: 1062, insertMenu: false, complexImageLayoutsEnabled: false, representativeEnabled: false, layoutType: 'embed', textFormat: { list: false }, documentToolbar: { buttonSet: ['image', 'quotation', 'horizontal-line', 'oglink', 'file', 'table'] }, searchPanel: { photo: false } },
                infraConfig: { image: { acceptExt: '.jpg,.jpeg,.png', maxImageUploadSize: 1048576, maximumImagesPerUpload: 2 }, file: { acceptExt: '.jpg', useMybox: false } },
                modules: { photoEditor: { config: { functions: { useSticker: false }, sticker: { useGrafolio: false }, photoInfra: false } }, videoUploader: { config: { featureCloudVid: false } } },
                plugins: { excludeComponents: ['documentTitle', 'sticker'], componentSettings: { text: { config: { toolbar: { propertyToolbar: { exclude: ['speller'] } } } } } },
                executers: {
                    // what the site does here: send the file or the base64 text to its picture store and hand back the address
                    imageUpload: async ({ data, handleEachUpload }) => data.map(({ file, base64image, id }) => {
                        const n = window.__uploads.length + 1;
                        window.__uploads.push({ id, file: file ? [file.name, file.size, file.type] : null, b64: base64image ? base64image.length : 0, head: base64image ? base64image.slice(0, 30) : '' });
                        const a = { id, code: 'SUCCESS', data: { fileSize: file?.size, alt: file?.name, fileName: file?.name, path: '/uploads/te/st/pic' + n + '.png', domain: location.origin, width: 1600, height: 900, originalWidth: 1600, originalHeight: 900, format: 'normal', displayFormat: 'normal', internalResource: true } };
                        handleEachUpload(a); return a;
                    }),
                    fileUpload: async ({ data }) => ({ id: data.id, data: { fileId: 'f1', fileName: data.file.name, fileSize: data.file.size } }),
                },
            });
            return '';
        } catch (e) { return String(e && (e.stack || e.message || JSON.stringify(e))); }
    });
    if (err) throw new Error('editor did not start: ' + err);
    // close the two notices the editor opens on its own
    await page.waitForTimeout(1500);
    await page.evaluate(() => { document.querySelectorAll('.se-modal button[class*="close"], .se-popup-close-button').forEach(b => b.click()); });
    await page.waitForTimeout(300);
    await page.evaluate(() => document.querySelectorAll('.se-modal').forEach(m => m.remove()));
    const paste = async (html, text) => {
        await page.evaluate(async ({ html, text }) => {
            const item = new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([text ?? ''], { type: 'text/plain' }) });
            await navigator.clipboard.write([item]);
        }, { html, text });
        await page.locator('.se-component.se-text .se-text-paragraph').last().click().catch(() => {});
        await page.keyboard.press('Control+V');
        await page.waitForTimeout(2500);
    };
    const doc = () => page.evaluate(() => window.__ed.getDocument());
    return { browser, ctx, page, paste, doc };
}
