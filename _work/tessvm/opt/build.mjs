// Builds the optimized tessvm: a copy of a pristine extension folder with the optimizing code
// generator (src/fastgen.js) put in and a few files patched to use it.
//
//   node build.mjs [--from ../ext] [--to ext-opt] [--name "tessvm for Entry (opt)"]
//
// Every patch is an exact piece of text that has to be there once; if the extension changed under
// it the build stops rather than guess. The folder it writes can be loaded as an unpacked extension.
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { castEdits } from './src/cast-parts.mjs';

const HERE = path.dirname(url.fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const FROM = path.resolve(opt('from', path.join(HERE, '../ext')));
const TO = path.resolve(opt('to', path.join(HERE, 'ext-opt')));
const SKIP = new Set(['_metadata', 'harness']);      // the store's signatures do not cover a changed file

function copyDir(from, to) {
    fs.mkdirSync(to, { recursive: true });
    for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
        if (SKIP.has(entry.name)) continue;
        const a = path.join(from, entry.name), b = path.join(to, entry.name);
        if (entry.isDirectory()) copyDir(a, b); else fs.copyFileSync(a, b);
    }
}

function patch(file, edits) {
    const full = path.join(TO, file);
    let text = fs.readFileSync(full, 'utf8');
    for (const [find, put, optional] of edits) {
        const count = text.split(find).length - 1;
        if (count !== 1) {
            if (optional && count === 0) continue;
            throw new Error(`${file}: expected one place for\n${find}\nfound ${count}`);
        }
        text = text.replace(find, () => put);
    }
    fs.writeFileSync(full, text);
}

if (fs.existsSync(TO)) fs.rmSync(TO, { recursive: true });
copyDir(FROM, TO);
const version = JSON.parse(fs.readFileSync(path.join(FROM, 'manifest.json'), 'utf8')).version;
// 0.4 keeps the lists of a fast-path work as bare values and tells a store of single writes;
// the layer writes what the runtime it is built into does.
const PACKS = fs.readFileSync(path.join(FROM, 'vendor/tessvm/runtime/ops.js'), 'utf8').includes('export function packedListOps(');

// 1. the optimizing layer itself
fs.copyFileSync(path.join(HERE, 'src/fastgen.js'), path.join(TO, 'vendor/tessvm/compile/fastgen.js'));

// 2. codegen.js: hand its private helpers to the layer (nothing else changes)
patch('vendor/tessvm/compile/codegen.js', [[
    'export { parseScript, findFunctionDefine, functionBody, collectParams };',
    'export { parseScript, findFunctionDefine, functionBody, collectParams };\n\n' +
    '/** For `fastgen.js`, which writes the same code a faster way. */\n' +
    'export const internals = {\n  literal,\n  text,\n  number,\n  pick,\n  comment,\n  isBlock,\n  slotTrick,\n  carriedTrick,\n' +
    '  SPIN_LIMIT,\n  DIRECT_SPIN_LIMIT,\n  CALL_DEPTH_LIMIT,\n  DIRECT_CALL_DEPTH,\n};',
]]);

// 3. engine.js: compile with the layer; tell it which variables belong to an object and which
//    functions the kernel may take (planned once, before the code is written, and used again after)
patch('vendor/tessvm/runtime/engine.js', [
    [
        "import { planKernel,                 } from '../kernel/plan.js';",
        "import { planKernel,                 } from '../kernel/plan.js';\nimport { FastCodegen } from '../compile/fastgen.js';",
    ],
    [
        "    this.fastPathsOption = options.fastPaths ?? 'auto';\n",
        "    this.fastPathsOption = options.fastPaths ?? 'auto';\n    this.optimizeOption = options.optimize ?? true;\n",
    ],
    [
        '      variables: this.variables.map((variable) => ({ id: variable.id })),\n' +
        '      functions: project.functions.map((fn) => ({\n' +
        '        id: String(fn.id),\n' +
        "        type: String(fn.type ?? 'normal'),\n" +
        '        localVariables:\n' +
        '          (fn.localVariables                                                               ) ?? [],\n' +
        '        content: fn.content                         ,\n' +
        '      })),\n' +
        '      scenes: this.scenes,\n' +
        '      messages: this.messages,\n' +
        '      tables: this.tables,\n' +
        '      directCalls: this.fastPaths,\n' +
        '    };\n' +
        '    this.compileInput = input;\n' +
        '    const codegen = new Codegen(input);\n',
        '      variables: this.variables.map((variable) => ({\n' +
        '        id: variable.id,\n' +
        '        local: Boolean(variable.objectId),\n' +
        '        list: variable.isList,\n' +
        '        stored: variable.isStored,\n' +
        '      })),\n' +
        '      functions: project.functions.map((fn) => ({\n' +
        '        id: String(fn.id),\n' +
        "        type: String(fn.type ?? 'normal'),\n" +
        '        localVariables:\n' +
        '          (fn.localVariables                                                               ) ?? [],\n' +
        '        content: fn.content                         ,\n' +
        '      })),\n' +
        '      scenes: this.scenes,\n' +
        '      messages: this.messages,\n' +
        '      tables: this.tables,\n' +
        '      directCalls: this.fastPaths,\n' +
        '    };\n' +
        '    this.compileInput = input;\n' +
        '    this.plannedKernel = this.kernelSupply && this.optimizeOption\n' +
        '      ? planKernel(input.objects, input.functions, this.variables)\n' +
        '      : null;\n' +
        '    const codegen = new FastCodegen({\n' +
        '      ...input,\n' +
        '      optimize: this.optimizeOption,\n' +
        (PACKS ? '      packedLists: this.fastPaths,\n      storeHooks: true,\n' : '') +
        '      kernelRoots: new Set(this.plannedKernel ? this.plannedKernel.roots.keys() : []),\n' +
        '    });\n',
    ],
    [
        '    const plan = planKernel(input.objects, input.functions, this.variables);\n    this.kernelPlan = plan;\n',
        '    const plan = this.plannedKernel ?? planKernel(input.objects, input.functions, this.variables);\n' +
        '    this.plannedKernel = null;\n    this.kernelPlan = plan;\n',
    ],
]);

// 4. cast.js: the decimal arithmetic asks fewer questions for the same answers
patch('vendor/tessvm/runtime/cast.js', castEdits);

// 5. engine.js (0.4): the lists of a fast-path work get their fast shape back. `Variable.pack()` turns
//    `array` into an accessor on the variable itself, and V8 answers that by keeping the variable's
//    properties in a hash table from then on, so every `list.values` and `list.touch()` is a lookup
//    (measured alone: reading an item costs 2 times, replacing or adding one 6 to 8 times what it does
//    on a shaped object). Only the work's own variables are settled, once, at load: a clone's copy of
//    a list is left as it is - each settled object has a shape of its own, and making one costs more
//    than a short-lived clone gets back.
if (PACKS) {
    patch('vendor/tessvm/runtime/engine.js', [
        [
            'export const MAX_CLONES = 360;\n',
            [
                'export const MAX_CLONES = 360;',
                '',
                '/**',
                " * (opt) Redefining `array` as an accessor leaves a packed list in the engine's dictionary mode,",
                ' * where every `list.values` is a hash lookup. An object that serves as a prototype is given its',
                ' * fast shape back on the first lookups that go through it. Nothing a script or the page can',
                ' * observe changes: the probe is dropped, and the name it asks for is nowhere on the chain.',
                ' */',
                'function settleShape(object) {',
                '  const probe = Object.create(object);',
                '  for (let k = 0; k < 8; k += 1) {',
                '    void probe.$shape;',
                '  }',
                '}',
                '',
            ].join('\n'),
        ],
        [
            '      for (const variable of this.variables) {\n        variable.pack();\n      }\n',
            '      for (const variable of this.variables) {\n        variable.pack();\n' +
            '        if (variable.values) {\n          settleShape(variable);\n        }\n      }\n',
        ],
    ]);
}

// 6. the manifest says what this is
const manifestFile = path.join(TO, 'manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
manifest.name = opt('name', `${manifest.name} (opt)`);
delete manifest.update_url;
delete manifest.key;
fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 2) + '\n');

console.log(`tessvm ${version}${PACKS ? ' (packed lists, store hooks)' : ''} from ${FROM}\n  -> ${TO}`);
