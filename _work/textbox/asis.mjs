// 질문한 사람의 작품(받아 둔 사본)을 실제 사이트의 작품 화면에서 그대로 돌려 한 프레임 시간을 잰다.
//   node asis.mjs            기본 화면(캔버스)
//   node asis.mjs --boost    부스트 모드(WebGL)
import { openViewer, localCopy, instrument, sample } from './lib.mjs';
const boost = process.argv.includes('--boost'), headed = process.argv.includes('--headed'), gpu = boost || process.argv.includes('--gpu');
const ID = '6af87d00fd75b9cf0d0eafa1';
const v = await openViewer(ID, { boost, headed, gpu });
console.log('engine', JSON.stringify(v.info));
const { page, frame } = v;
const proj = localCopy('paint.json');
await frame.evaluate((p) => { Entry.engine.state !== 'stop' && Entry.engine.toggleStop(); Entry.clearProject(); Entry.loadProject(p); }, proj);
await page.waitForTimeout(2500);
await frame.evaluate(instrument);
const idle = await frame.evaluate(sample, 2000);
console.log('before run          ', JSON.stringify(idle));
await frame.evaluate(() => Entry.engine.toggleRun());
const box = await (await frame.frameElement()).boundingBox();
const cv = await frame.evaluate(() => { const r = document.querySelector('#entryCanvas').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
const at = (fx, fy) => [box.x + cv.x + cv.w * fx, box.y + cv.y + cv.h * fy];
await page.mouse.move(...at(0.5, 0.5));
await page.waitForTimeout(6000);
const state = () => frame.evaluate(() => { const o = Entry.container.getAllObjects()[0]; const c = o.clonedEntities || []; return { clones: c.length, shown: c.filter((e) => e.getVisible()).length, chars: c.filter((e) => e.getVisible()).reduce((a, e) => a + String(e.getText()).length, 0), state: Entry.engine.state }; });
console.log('started             ', JSON.stringify(await state()), JSON.stringify(await frame.evaluate(sample, 2500)));
// 마우스를 움직였다 멈추면 그림들이 제자리에 나타난다
for (let i = 0; i < 12; i++) { await page.mouse.move(...at(0.5 + 0.002 * i, 0.5)); await page.waitForTimeout(40); }
await page.waitForTimeout(2500);
console.log('drawings shown      ', JSON.stringify(await state()), JSON.stringify(await frame.evaluate(sample, 4000)));
await page.screenshot({ path: 'shots/asis' + (boost ? '_boost' : gpu ? '_gpu' : '') + '.png' });
// 움직이는 동안(마우스를 계속 움직임)
const mv = (async () => { for (let i = 0; i < 60; i++) { await page.mouse.move(...at(0.5 + 0.003 * Math.sin(i / 3) , 0.5)); await page.waitForTimeout(50); } })();
console.log('while moving        ', JSON.stringify(await frame.evaluate(sample, 2500)));
await mv;
if (v.errors.length) console.log('errors', v.errors.slice(0, 5));
await v.browser.close();
