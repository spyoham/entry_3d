// EMCL <-> 엔트리 작품(.ent) 변환기
//   node emcl.mjs 작품.ent [폴더] [--전문]      .ent -> 폴더 (작품.emcl 과 그림·소리·자료·원본)
//   node emcl.mjs 폴더 [새작품.ent]             폴더(작품.emcl) -> .ent
//   node emcl.mjs 작품.emcl --전문 | --일반     모드만 바꿔 다시 적음 (작품.전문.emcl)
import fs from 'node:fs';
import path from 'node:path';
import { importEnt, buildEmcl, otherMode, writeAll, NAME } from './files.mjs';
import { EmclError } from './work.mjs';

const args = process.argv.slice(2), flags = args.filter((a) => a.startsWith('--')).map((a) => a.normalize('NFC')), [from, to] = args.filter((a) => !a.startsWith('--')), en = flags.includes('--전문') || flags.includes('--pro');
if (!from) { console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(0, 4).map((l) => l.replace(/^\/\/ ?/, '')).join('\n')); process.exit(1); }
if (!fs.existsSync(from)) { console.error(`그런 파일이 없습니다: ${from}`); process.exit(1); }
const count = (project) => JSON.stringify([project.objects.map((o) => o.script), (project.functions ?? []).map((f) => f.content)]).split(/"type\\*":/).length - 1;
try {
    if (/\.ent$/i.test(from)) {
        const dir = to ?? from.replace(/\.ent$/i, ''), at = path.join(dir, NAME);
        if (fs.existsSync(at) && !flags.includes('--덮어쓰기')) { console.error(`${at} 가 이미 있습니다. 고친 글이 지워지지 않게 멈춥니다 (새로 쓰려면 --덮어쓰기)`); process.exit(1); }
        const r = await importEnt(fs.readFileSync(from), { en, title: undefined });
        writeAll(dir, r.files);
        console.log(`${at}  ${r.text.split('\n').length}줄, 블록 ${count(r.project)}개, ${en ? '전문' : '일반'} 모드`);
        if (r.generic.size) console.log(`'${en ? 'block' : '블록'} : 타입(…)' 으로 적은 블록: ${[...r.generic].map(([t, n]) => `${t} ${n}`).join(', ')}`);
        for (const n of r.notes) console.log('· ' + n);
    } else {
        const file = fs.statSync(from).isDirectory() ? path.join(from, NAME) : from;
        if (flags.some((f) => ['--전문', '--일반', '--pro', '--basic'].includes(f))) {
            const r = otherMode(file, en), at = to ?? file.replace(/\.emcl$/i, `.${en ? '전문' : '일반'}.emcl`);
            fs.writeFileSync(at, r.text);
            console.log(at);
        } else {
            const r = await buildEmcl(file, { keep: !flags.includes('--새로') }), at = to ?? (fs.statSync(from).isDirectory() ? from.replace(/[\\/]+$/, '') + '.emcl.ent' : file.replace(/\.emcl$/i, '.ent'));
            fs.writeFileSync(at, r.bytes);
            console.log(`${at}  블록 ${count(r.project)}개, ${(r.bytes.length / 1024).toFixed(0)} KB`);
        }
    }
} catch (e) { if (!(e instanceof EmclError)) throw e; console.error(e.message); process.exit(1); }
