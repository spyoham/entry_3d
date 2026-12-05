/**
 * @fileoverview `Codegen` 위에 얹는 최적화 층입니다. 만들어 내는 자바스크립트가 하는 일은
 * 원본과 같고(변수에 담기는 값과 그 형, 쓰기 횟수, 호출 순서, 프레임을 넘기는 자리까지),
 * 같은 일을 더 적은 호출로 합니다.
 *
 * 1. 전역 변수·리스트는 `O.getVariable(e, 3)` 대신 모듈 머리에서 잡아 둔 `v3` 로 바로 읽고 씁니다.
 * 2. 함수의 지역 변수(`L["id"]`)와 매개변수(`P[i]`)는 자바스크립트 지역 변수가 됩니다.
 * 3. 사칙연산·비교는 두 값이 이미 숫자일 때의 빠른 길을 그 자리에 펴 두고, 아니면 원본 함수
 *    (`C.calcPlus` 등)를 그대로 부릅니다. 리터럴은 컴파일 때 한 번만 숫자로 읽습니다.
 * 4. 함수 호출은 표(`F[i]`)를 거치지 않고 바로 부르며 인자 배열을 만들지 않습니다. 프레임을
 *    넘길 일이 없는 함수는 스레드의 프레임 스택을 거치지 않고 평범한 함수로 부릅니다.
 * 5. 프레임을 넘기지 않는 반복의 지킴이는 `O.frame()` 을 부르지 않고 돌기 횟수만 셉니다.
 * 6. 숫자로만 쓰이는 지역 변수(반복 카운터)는 숫자 그대로 둡니다(`numericLocals`): 넣는 값이
 *    모두 숫자이거나 "12" 같은 정수 글자이고, 읽는 자리가 모두 "1"과 1을 똑같이 읽을 때만.
 * 7. 0.4 계열의 묶은 리스트(`Variable.values`)와 저장 변수 알림(`onStoreChange`)은 그 판의
 *    런타임이 하는 그대로 씁니다(`input.packedLists`, `input.storeHooks`).
 *
 * 분류(어느 함수가 평범한 함수가 되는가)는 원본 코드를 원본 그대로 한 번 만들어 보고 정하므로
 * 원본과 같은 결과가 나옵니다. `input.optimize === false` 면 전부 원본 그대로입니다.
 */
import {
  Codegen,
  collectParams,
  findFunctionDefine,
  functionBody,
  internals,
  parseScript,
} from './codegen.js';
import { functionLabel, saveFunctionKind } from '../runtime/save.js';
import { isNumber, num as castNum } from '../runtime/cast.js';

const {
  literal,
  text,
  pick,
  isBlock,
  carriedTrick,
  SPIN_LIMIT,
  DIRECT_SPIN_LIMIT,
  CALL_DEPTH_LIMIT,
  DIRECT_CALL_DEPTH,
} = internals;

/** A body whose last statement jumps never reaches the frame that follows it. */
const JUMP_TAIL = /(?:^|\n)\s*(?:continue|break(?: fn)?);\n$/;
const YIELDS = /\byield\b/;
/** Thrown out of a function body whose locals cannot be plain javascript names. */
const NEED_OBJECT = Symbol('locals need an object');
/**
 * Past this many blocks a body is written with helper calls instead of the
 * expanded fast paths: the engine does not optimize a function whose bytecode
 * is too long, and an expanded operator is several times a call.
 */
const COMPACT_AT = 1400;

const isInt32 = (value) => (value | 0) === value;

/** A number as source text, safe next to an operator. */
function numLit(value) {
  const out = Object.is(value, -0) ? '0' : String(value);
  return out[0] === '-' ? `(${out})` : out;
}

/** What a literal in a value slot holds, as `Codegen.value` reads it; undefined for anything else. */
function constantOf(node) {
  if (!isBlock(node)) {
    return typeof node === 'number' || typeof node === 'string' ? node : undefined;
  }
  if (node.type === 'number' || node.type === 'text') {
    const held = node.params?.[0] ?? '';
    return typeof held === 'number' || typeof held === 'string' ? held : undefined;
  }
  return undefined;
}

/**
 * Text that is a whole number written the one way a number writes itself: "12", "-3", "0".
 * `num`, `isNumber`, `comparable` and `Number` all read it as that number, and the number
 * joins into text as it.
 */
function wholeText(value) {
  if (typeof value !== 'string') {
    return false;
  }
  const number = Number(value);
  return isInt32(number) && !Object.is(number, -0) && String(number) === value;
}

/**
 * The locals of a function that can be kept as javascript numbers.
 *
 * Entry's number blocks hold text, so `i = 1` puts "1" in the local and the first
 * `i + 1` makes a number of it. Where every value a local is given is a number or such
 * text, and every place it is read reads "1" and 1 alike (an operand, a side of a
 * comparison, a position in a list), nothing can tell which of the two it holds — and as
 * a number it needs no test at each read.
 */
function numericLocals(fn, define, body) {
  const start = new Map();
  for (const local of fn.localVariables ?? []) {
    start.set(text(local.id), local.value ?? 0);
  }
  const shown = new Set();           // read somewhere that tells text from a number
  const given = new Map();           // key -> the values it is set to
  const visit = (node, alike) => {
    if (!isBlock(node)) {
      return;
    }
    const p = node.params ?? [];
    let safe = null;                 // the slots that read text and number alike
    switch (node.type) {
      case 'get_func_variable':
        if (!alike) {
          shown.add(text(p[0]));
        }
        return;
      case 'set_func_variable': {
        const key = text(p[0]);
        if (!given.has(key)) {
          given.set(key, []);
        }
        given.get(key).push(p[1]);
        break;
      }
      case 'calc_basic':
      case 'boolean_basic_operator':
        safe = [0, 2];
        break;
      case 'value_of_index_from_list':
        safe = [3];
        break;
      case 'change_value_list_index':
        safe = [1];
        break;
      case 'remove_value_from_list':
        safe = [0];
        break;
      case 'insert_value_to_list':
        safe = [2];
        break;
      default:
        break;
    }
    p.forEach((param, at) => visit(param, safe !== null && safe.includes(at)));
    for (const stack of node.statements ?? []) {
      for (const block of stack ?? []) {
        visit(block, false);
      }
    }
  };
  for (const block of body) {
    visit(block, false);
  }
  if (define.type === 'function_create_value') {
    visit(define.params[3], false);
  }

  const numeric = new Set();
  for (const [key, value] of start) {
    if (!shown.has(key) && ((typeof value === 'number' && Number.isFinite(value)) || wholeText(value))) {
      numeric.add(key);
    }
  }
  // A number for certain: a literal that is one, or arithmetic. `+` joins text, so both its
  // sides have to be numbers; the other operators give a number whatever they are handed.
  const adds = (node) => {
    const constant = constantOf(node);
    if (constant !== undefined) {
      return isNumber(constant);
    }
    if (!isBlock(node)) {
      return false;
    }
    if (node.type === 'get_func_variable') {
      return numeric.has(text(node.params?.[0]));
    }
    return certain(node);
  };
  const certain = (node) => {
    const constant = constantOf(node);
    if (constant !== undefined) {
      return (typeof constant === 'number' && Number.isFinite(constant)) || wholeText(constant);
    }
    if (!isBlock(node) || node.type !== 'calc_basic') {
      return false;
    }
    const p = node.params ?? [];
    return text(p[1] ?? 'PLUS') !== 'PLUS' || (adds(p[0]) && adds(p[2]));
  };
  for (let changed = true; changed;) {
    changed = false;
    for (const key of [...numeric]) {
      if (!(given.get(key) ?? []).every(certain)) {
        numeric.delete(key);
        changed = true;
      }
    }
  }
  return numeric;
}

function countBlocks(node, limit) {
  let count = 0;
  const walk = (value) => {
    if (count > limit || value === null || typeof value !== 'object') {
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) walk(item);
      return;
    }
    if (typeof value.type === 'string') {
      count += 1;
      walk(value.params);
      walk(value.statements);
    }
  };
  walk(node);
  return count;
}

/**
 * What the generated module defines before the work's own code. Each of these
 * does what the op of the same job does (`runtime/ops.ts`), on a variable the
 * compiler has already looked up.
 */
const HELPERS = [
  // `listIndex`, over a list's records or over its bare values
  "const $li = (raw, items) => { if (typeof raw === 'string') { if (raw === 'FIRST') return 1; if (raw === 'LAST') return items.length; if (raw === 'RANDOM') return Math.floor(Math.random() * items.length) + 1; } return Number(raw); };",
  // `Vm.variableAt` for a variable that belongs to an object
  'const $lo = (e, k, v) => e.isClone ? (e.localVars?.[k] ?? v) : v;',
  // `setVariable` where the variable may be a stored one
  "const $sv = (v, x) => { v.setValue(x); v.onStoreChange?.({ type: 'set', value: v.value }); };",
  // The list operations. `values` is there on a packed list (0.4, fast paths) and the items are
  // bare; anywhere else it is not and the items are records. `onStoreChange` likewise.
  "const $lv = (list, raw) => { const vs = list.values; return vs ? vs[(typeof raw === 'number' ? raw : $li(raw, vs)) - 1] ?? 0 : list.array[(typeof raw === 'number' ? raw : $li(raw, list.array)) - 1]?.data ?? 0; };",
  "const $la = (list, value) => { const vs = list.values; if (vs) vs.push(value); else list.array.push({ data: value }); list.touch(); list.onStoreChange?.({ type: 'append', data: value }); };",
  "const $lr = (list, raw) => { const items = list.values ?? list.array; const at = typeof raw === 'number' ? raw : $li(raw, items); if (at >= 1 && at <= items.length) { items.splice(at - 1, 1); list.touch(); list.onStoreChange?.({ type: 'delete', index: at - 1 }); } };",
  "const $ln = (list, raw, value) => { const vs = list.values, items = vs ?? list.array; const at = typeof raw === 'number' ? raw : $li(raw, items); if (at >= 1 && at <= items.length + 1) { items.splice(at - 1, 0, vs ? value : { data: value }); list.touch(); list.onStoreChange?.({ type: 'insert', index: at - 1, data: value }); } };",
  "const $lp = (list, raw, value) => { const vs = list.values, items = vs ?? list.array; const at = typeof raw === 'number' ? raw : $li(raw, items); if (at >= 1 && at <= items.length) { items[at - 1] = vs ? value : { data: value }; list.touch(); list.onStoreChange?.({ type: 'replace', index: at - 1, data: value }); } };",
  // The operators with their fast paths, for bodies too long to expand them in.
  "const $ad = (a, b) => typeof a === 'number' && typeof b === 'number' && (a | 0) === a && (b | 0) === b ? (a | 0) + (b | 0) : C.calcPlus(a, b);",
  "const $sb = (a, b) => typeof a === 'number' && typeof b === 'number' && (a | 0) === a && (b | 0) === b ? (a | 0) - (b | 0) : C.subNum(n(a), n(b));",
  "const $ml = (a, b) => typeof a === 'number' && typeof b === 'number' && (a | 0) === a && (b | 0) === b ? (a | 0) * (b | 0) : C.mulNum(n(a), n(b));",
  "const $eq = (a, b) => typeof a === 'number' && typeof b === 'number' ? a === b : C.cmpEqual(a, b);",
  "const $ne = (a, b) => typeof a === 'number' && typeof b === 'number' ? a !== b : C.cmpNotEqual(a, b);",
  "const $gt = (a, b) => typeof a === 'number' && typeof b === 'number' ? a > b : C.cmpGreater(a, b);",
  "const $lt = (a, b) => typeof a === 'number' && typeof b === 'number' ? a < b : C.cmpLess(a, b);",
  "const $ge = (a, b) => typeof a === 'number' && typeof b === 'number' ? a >= b : C.cmpGreaterEqual(a, b);",
  "const $le = (a, b) => typeof a === 'number' && typeof b === 'number' ? a <= b : C.cmpLessEqual(a, b);",
  "const $bo = (v) => typeof v === 'boolean' ? v : b(v);",
].join('\n');

const COMPARE = {
  cmpEqual: { op: '===', helper: '$eq' },
  cmpNotEqual: { op: '!==', helper: '$ne' },
  cmpGreater: { op: '>', helper: '$gt' },
  cmpLess: { op: '<', helper: '$lt' },
  cmpGreaterEqual: { op: '>=', helper: '$ge' },
  cmpLessEqual: { op: '<=', helper: '$le' },
};

const COMPARE_BY_NAME = {
  EQUAL: 'cmpEqual',
  NOT_EQUAL: 'cmpNotEqual',
  GREATER: 'cmpGreater',
  LESS: 'cmpLess',
  GREATER_OR_EQUAL: 'cmpGreaterEqual',
  LESS_OR_EQUAL: 'cmpLessEqual',
};

/** `Math` functions `O.mathOp` hands a value straight to. */
const MATH_DIRECT = {
  root: 'Math.sqrt',
  ln: 'Math.log',
  abs: 'Math.abs',
  floor: 'Math.floor',
  ceil: 'Math.ceil',
  round: 'Math.round',
};

export class FastCodegen extends Codegen {
  /** Whether this compile is optimized at all. */
  optimize;
  /** On while the optimized form is being written; off while the original one is. */
  fast = false;
  /** Functions the kernel may take over: calls to them stay on the table. */
  roots;
  /** Functions with nothing to wait for, called as plain javascript (when direct calls are off). */
  strict = new Set();
  /** Set while trying a function out as a plain one: the functions it calls. */
  strictPass = null;
  /** `const d3 = function ...;` for every function, in index order. */
  implementations = [];
  /** Indices of the variables the generated code names. */
  usedVars = new Set();
  /** The body being written: its temporaries and, in a function, its locals. */
  scope = null;
  /** Lists hold bare values in `Variable.values` (0.4, on a fast-path work). */
  packed;
  /** A stored variable tells its store of every write (`Variable.onStoreChange`, 0.4). */
  hooks;

  constructor(input) {
    super(input);
    this.optimize = input.optimize !== false;
    this.roots = input.kernelRoots ?? new Set();
    this.packed = input.packedLists === true;
    this.hooks = input.storeHooks === true;
  }

  // An editor's probes are compiled the original way: they run once.
  compileProbe(block) {
    this.optimize = false;
    return super.compileProbe(block);
  }

  compileStackProbe(stack) {
    this.optimize = false;
    return super.compileStackProbe(stack);
  }

  emitModule() {
    if (!this.optimize) {
      return super.emitModule();
    }
    const parts = [];
    parts.push('"use strict";');
    parts.push('const O = R.ops, V = R.variables, T = R.targets, C = R.cast;');
    parts.push('const n = C.num, s = C.str, b = C.bool, nf = C.field;');
    parts.push('const F = [], FP = [];');
    parts.push(HELPERS);
    const used = [...this.usedVars].sort((a, b) => a - b);
    for (let at = 0; at < used.length; at += 16) {
      parts.push(`const ${used.slice(at, at + 16).map((index) => `v${index} = V[${index}]`).join(', ')};`);
    }
    for (const source of this.implementations) {
      parts.push(source);
    }
    this.functionSources.forEach((source, index) => {
      parts.push(`F[${index}] = ${source};`);
    });
    for (const [index, source] of this.directSources) {
      parts.push(`FP[${index}] = ${source};`);
    }
    parts.push(`return { scripts: [\n${this.bodies.join(',\n')}\n], functions: F, direct: FP };`);
    return parts.join('\n');
  }

  compileFunctions() {
    if (!this.optimize) {
      super.compileFunctions();
      return;
    }
    const functions = this.input.functions;
    if (this.input.directCalls) {
      // Settled on the original code, so the same functions come out plain.
      this.direct = this.settleDirect();
    }
    this.directSources.clear();
    this.fast = true;
    this.strict = this.settleStrict();
    functions.forEach((fn, index) => {
      const direct = Boolean(this.direct?.has(index));
      const strict = this.strict.has(index);
      // The original never counts what a direct function could not compile.
      const before = direct ? new Map(this.unknown) : null;
      if (direct) {
        this.directPass = { callees: new Set() };
      }
      const built = this.compileFast(fn, direct || strict);
      if (direct) {
        this.directPass = null;
        this.restoreUnknown(before);
      }
      let args = '';
      for (let at = 0; at < built.arity; at += 1) {
        args += `, P[${at}]`;
      }
      if (direct) {
        this.implementations.push(`const d${index} = ${built.source};`);
        this.functionSources.push(`function* (e, th, P) { return FP[${index}](e, th, P); }`);
        this.directSources.set(index, `function (e, th, P) { return d${index}(e, th${args}); }`);
      } else if (strict) {
        this.implementations.push(`const d${index} = ${built.source};`);
        this.functionSources.push(`function* (e, th, P) { return d${index}(e, th${args}); }`);
      } else {
        this.implementations.push(`const g${index} = ${built.source};`);
        this.functionSources.push(`function (e, th, P) { return g${index}(e, th${args}); }`);
      }
    });
  }

  restoreUnknown(saved) {
    this.unknown.clear();
    for (const [type, count] of saved) {
      this.unknown.set(type, count);
    }
  }

  /**
   * With direct calls off every call goes through the thread's frame stack.
   * A function that has nothing to wait for — no loop round, no timed block,
   * and only such callees — runs to its end inside one resume either way, so
   * it is called as plain javascript. The limits are `settleDirect`'s.
   */
  settleStrict() {
    const settled = new Set();
    if (this.input.directCalls) {
      return settled;
    }
    const functions = this.input.functions;
    const saved = new Map(this.unknown);
    const plain = functions.map((fn, index) => {
      if (this.roots.has(index)) {
        return null;
      }
      const pass = { callees: new Set() };
      this.strictPass = pass;
      const built = this.compileFast(fn, true);
      this.strictPass = null;
      return YIELDS.test(built.source) ? null : pass;
    });
    this.restoreUnknown(saved);

    const callers = functions.map(() => []);
    const waiting = functions.map(() => 0);
    const depth = functions.map(() => 1);
    const ready = [];
    plain.forEach((entry, index) => {
      if (!entry) {
        return;
      }
      for (const callee of entry.callees) {
        callers[callee].push(index);
      }
      waiting[index] = entry.callees.size;
      if (!entry.callees.size) {
        ready.push(index);
      }
    });
    while (ready.length) {
      const index = ready.pop();
      settled.add(index);
      for (const caller of callers[index]) {
        if (!plain[caller]) {
          continue;
        }
        depth[caller] = Math.max(depth[caller], depth[index] + 1);
        waiting[caller] -= 1;
        if (waiting[caller] === 0 && depth[caller] <= DIRECT_CALL_DEPTH) {
          ready.push(caller);
        }
      }
    }
    return settled;
  }

  compileFunction(fn, plain = false) {
    if (!this.fast) {
      return super.compileFunction(fn, plain);
    }
    return this.compileFast(fn, plain).source;
  }

  /** `compileFunction` with the parameters and the locals as javascript names. */
  compileFast(fn, plain, asObject = false) {
    const saving = saveFunctionKind(functionLabel(fn.content));
    const save = saving === 'wait' ? '  yield* O.saveStoreWait();\n'
      : saving === 'async' ? '  O.saveStore();\n' : '';
    const content = parseScript(fn.content);
    const stack = findFunctionDefine(content);
    const define = stack?.[0];
    if (!define) {
      return { source: plain ? 'function () {}' : 'function* () {}', arity: 0 };
    }
    const params = collectParams(define.params[0]);
    const declared = new Map();
    for (const local of fn.localVariables ?? []) {
      declared.set(text(local.id), literal(local.value ?? 0));
    }
    // A name `Object.prototype` answers for reads as something other than a
    // missing local in the original, so such a body keeps its object.
    const object = asObject || [...declared.keys()].some((key) => key in Object.prototype);
    const names = object ? null : new Map([...declared.keys()].map((key, at) => [key, `l${at}`]));
    const numeric = object ? new Set() : numericLocals(fn, define, functionBody(stack));
    for (const local of fn.localVariables ?? []) {
      const key = text(local.id);
      if (numeric.has(key)) {
        declared.set(key, numLit(Number(local.value ?? 0)));
      }
    }

    const outer = {
      paramSlots: this.paramSlots,
      funcLocals: this.funcLocals,
      loopDepth: this.loopDepth,
      funcLabel: this.funcLabel,
      scope: this.scope,
      spinning: this.spinning.length,
    };
    const unknown = new Map(this.unknown);
    this.paramSlots = new Map(params.map((name, index) => [name, index]));
    this.funcLocals = new Set((fn.localVariables ?? []).map((local) => local.id));
    this.loopDepth = 0;
    this.funcLabel = 'fn';
    this.scope = { depth: 0, most: 0, names, numeric, inFunction: true, compact: countBlocks(stack, COMPACT_AT) > COMPACT_AT };
    let body;
    let result = '';
    let most = 0;
    let retry = false;
    try {
      body = this.compileStack(functionBody(stack), '    ');
      if (define.type === 'function_create_value') {
        result = `  return ${this.value(define.params[3]).code};\n`;
      }
      most = this.scope.most;
    } catch (error) {
      if (error !== NEED_OBJECT || object) {
        throw error;
      }
      retry = true;
    } finally {
      this.paramSlots = outer.paramSlots;
      this.funcLocals = outer.funcLocals;
      this.loopDepth = outer.loopDepth;
      this.funcLabel = outer.funcLabel;
      this.scope = outer.scope;
      this.spinning.length = outer.spinning;
    }
    if (retry) {
      this.restoreUnknown(unknown);
      return this.compileFast(fn, plain, true);
    }

    let locals;
    if (object) {
      const pairs = (fn.localVariables ?? [])
        .map((local) => `${literal(text(local.id))}: ${literal(local.value ?? 0)}`)
        .join(', ');
      locals = `  const L = {${pairs}};\n`;
    } else if (names.size) {
      const list = [...names].map(([key, name]) => (declared.has(key) ? `${name} = ${declared.get(key)}` : name));
      locals = `  let ${list.join(', ')};\n`;
    } else {
      locals = '';
    }
    let head = '';
    for (let at = 0; at < params.length; at += 1) {
      head += `, p${at}`;
    }
    const source =
      `${plain ? 'function' : 'function*'} (e, th${head}) {\n` +
      `  if (th.depth >= ${CALL_DEPTH_LIMIT}) return;\n` +
      `  th.depth += 1;\n` +
      `  try {\n` + save + locals + this.temporaries(most, '  ') +
      `  fn: {\n${body}  }\n` + result +
      '  } finally { th.depth -= 1; }\n}';
    return { source, arity: params.length };
  }

  temporaries(count, indent) {
    if (!count) {
      return '';
    }
    const names = [];
    for (let at = 0; at < count; at += 1) {
      names.push(`t${at}`);
    }
    return `${indent}let ${names.join(', ')};\n`;
  }

  compileStack(blocks, indent = '  ') {
    if (!this.fast || this.scope) {
      return super.compileStack(blocks, indent);
    }
    // The body of a script: it keeps temporaries of its own.
    this.scope = { depth: 0, most: 0, names: null, inFunction: false, compact: countBlocks(blocks, COMPACT_AT) > COMPACT_AT };
    try {
      const body = super.compileStack(blocks, indent);
      return this.temporaries(this.scope.most, indent) + body;
    } finally {
      this.scope = null;
    }
  }

  // -------------------------------------------------------------------------
  //  Temporaries
  // -------------------------------------------------------------------------
  /** The next free temporary. Whatever is emitted until it is released sits above it. */
  hold() {
    const scope = this.scope;
    const name = `t${scope.depth}`;
    scope.depth += 1;
    if (scope.depth > scope.most) {
      scope.most = scope.depth;
    }
    return name;
  }

  /** Whether a value has to be kept in a temporary to be read twice. */
  needsTemp(value) {
    return value.constant === undefined && !value.simple;
  }

  /** True where the fast paths are written as helper calls rather than expanded. */
  compactMode() {
    return !this.scope || this.scope.compact;
  }

  /**
   * Two operands in the order they are read. The second is emitted above the
   * temporary of the first, so that one survives while the other is worked out.
   */
  pair(leftParam, rightParam) {
    const scope = this.scope;
    const base = scope.depth;
    const left = this.value(leftParam);
    const leftTemp = this.needsTemp(left) ? this.hold() : null;
    const right = this.value(rightParam);
    const rightTemp = this.needsTemp(right) ? this.hold() : null;
    scope.depth = base;
    return { left, right, leftTemp, rightTemp };
  }

  // -------------------------------------------------------------------------
  //  Variables
  // -------------------------------------------------------------------------
  /** `varRef`, and the variable itself where the work has it. */
  varUse(param) {
    const index = this.varRef(param);
    if (index === 'null') {
      return { index, ref: null, local: true };
    }
    const at = Number(index);
    this.usedVars.add(at);
    // Only a variable known to be the work's own is read without asking the entity.
    const known = this.input.variables[at];
    const local = known?.local !== false;
    return {
      index,
      ref: local ? `$lo(e, ${at}, v${at})` : `v${at}`,
      local,
      // A list for certain: on a packed work its items are in `values`, whoever's copy it is.
      list: known?.list === true,
      // Only the work's own variables that are not stored are known to tell no store.
      hooked: this.hooks && (local || known?.stored !== false),
    };
  }

  /** The item at `at` (0-based, as code) of a list read in place. */
  itemAt(use, at) {
    return this.packed ? `${use.ref}.values[${at}] ?? 0` : `${use.ref}.array[${at}]?.data ?? 0`;
  }

  /** The items of a list read in place, for `$li`. */
  itemsOf(use) {
    return this.packed ? `${use.ref}.values` : `${use.ref}.array`;
  }

  /** Whether a list's items can be read in place: on a packed work only a list has `values`. */
  inPlace(use) {
    return !this.packed || use.list;
  }

  localName(key) {
    const names = this.scope.names;
    let name = names.get(key);
    if (name === undefined) {
      if (key in Object.prototype) {
        throw NEED_OBJECT;
      }
      name = `l${names.size}`;
      names.set(key, name);
    }
    return name;
  }

  // -------------------------------------------------------------------------
  //  Statements
  // -------------------------------------------------------------------------
  statement(block, ind) {
    if (!this.fast || carriedTrick(block)) {
      return super.statement(block, ind);
    }
    const p = block.params;
    const line = (code) => `${ind}${code}\n`;
    switch (block.type) {
      case 'set_variable': {
        const use = this.varUse(p[0]);
        const value = this.raw(p[1]);
        if (!use.ref) {
          return line(`O.setVariable(e, ${use.index}, ${value});`);
        }
        return line(use.hooked ? `$sv(${use.ref}, ${value});` : `${use.ref}.setValue(${value});`);
      }
      case 'add_value_to_list': {
        const use = this.varUse(p[1]);
        const value = this.raw(p[0]);
        return line(use.ref ? `$la(${use.ref}, ${value});` : `O.listAppend(e, ${use.index}, ${value});`);
      }
      case 'remove_value_from_list': {
        const use = this.varUse(p[1]);
        const at = this.raw(p[0]);
        return line(use.ref ? `$lr(${use.ref}, ${at});` : `O.listRemove(e, ${use.index}, ${at});`);
      }
      case 'insert_value_to_list': {
        const use = this.varUse(p[1]);
        const at = this.raw(p[2]);
        const value = this.raw(p[0]);
        return line(use.ref ? `$ln(${use.ref}, ${at}, ${value});` : `O.listInsert(e, ${use.index}, ${at}, ${value});`);
      }
      case 'change_value_list_index': {
        const use = this.varUse(p[0]);
        const at = this.raw(p[1]);
        const value = this.raw(p[2]);
        return line(use.ref ? `$lp(${use.ref}, ${at}, ${value});` : `O.listReplace(e, ${use.index}, ${at}, ${value});`);
      }
      case 'set_func_variable': {
        if (!this.scope?.names) {
          break;
        }
        const key = text(p[0]);
        const name = this.localName(key);
        if (this.scope.numeric?.has(key)) {
          // Whole-number text goes in as the number every reader of this local takes it for.
          const constant = constantOf(p[1]);
          if (typeof constant === 'string') {
            return line(`${name} = ${numLit(Number(constant))};`);
          }
        }
        return line(`${name} = ${this.raw(p[1])};`);
      }
      default:
        break;
    }
    return super.statement(block, ind);
  }

  // -------------------------------------------------------------------------
  //  Loops
  // -------------------------------------------------------------------------
  loopTail(inner, ind) {
    if (!this.fast) {
      return super.loopTail(inner, ind);
    }
    // Never reached after a jump, in a generator as much as in a plain body.
    return JUMP_TAIL.test(inner) ? '' : `${ind}  yield 0;\n`;
  }

  /**
   * A round that gives up no frame of its own sees the same frame every time,
   * and the only frame that goes by is the one the guard itself gives up — so
   * counting the rounds is all the guard has to do.
   */
  guardHead(depth, quiet) {
    return quiet ? `s${depth} = 0` : `s${depth} = 0, m${depth} = R.frame`;
  }

  guardLine(depth, ind, quiet) {
    const spins = `s${depth}`;
    const mark = `m${depth}`;
    if (this.directPass) {
      return `${ind}  if ((${spins} += 1) >= ${DIRECT_SPIN_LIMIT}) { throw O.spinOut(); }\n`;
    }
    if (quiet) {
      return `${ind}  if ((${spins} += 1) >= ${SPIN_LIMIT}) { ${spins} = 0; yield 0; }\n`;
    }
    return (
      `${ind}  if (${mark} !== R.frame) { ${mark} = R.frame; ${spins} = 0; }\n` +
      `${ind}  else if ((${spins} += 1) >= ${SPIN_LIMIT}) { ${spins} = 0; yield 0; ${mark} = R.frame; }\n`
    );
  }

  repeatBasic(block, ind) {
    if (!this.fast) {
      return super.repeatBasic(block, ind);
    }
    const count = this.num(block.params[0]);
    const depth = this.loopDepth;
    const varName = `i${depth}`;
    this.loopDepth += 1;
    this.spinning.push(false);
    const inner = this.compileStack(block.statements?.[0] ?? [], `${ind}  `);
    const spins = this.spinning.pop() ?? false;
    this.loopDepth -= 1;
    const tail = this.loopTail(inner, ind);
    const quiet = Boolean(this.directPass) || !YIELDS.test(inner + tail);
    const head = spins ? `, ${this.guardHead(depth, quiet)}` : '';
    return (
      `${ind}{ let ${varName} = Math.floor(${count})${head};\n` +
      `${ind}while (${varName} !== 0 && !(${varName} < 0)) { ${varName}--;\n` +
      (spins ? this.guardLine(depth, ind, quiet) : '') +
      inner +
      `${tail}${ind}} }\n`
    );
  }

  loop(header, body, ind, frameless = false) {
    if (!this.fast) {
      return super.loop(header, body, ind, frameless);
    }
    const depth = this.loopDepth;
    this.loopDepth += 1;
    this.spinning.push(false);
    const inner = this.compileStack(body, `${ind}  `);
    const spins = (this.spinning.pop() ?? false) || frameless;
    this.loopDepth -= 1;
    const tail = frameless ? '' : this.loopTail(inner, ind);
    if (!spins) {
      return `${ind}${header}\n${inner}${tail}${ind}}\n`;
    }
    // The condition is read every round as well, and a call in it can wait.
    const quiet = Boolean(this.directPass) || !YIELDS.test(header + inner + tail);
    return (
      `${ind}{ let ${this.guardHead(depth, quiet)};\n` +
      `${ind}${header}\n${this.guardLine(depth, ind, quiet)}${inner}${tail}${ind}} }\n`
    );
  }

  // -------------------------------------------------------------------------
  //  Values
  // -------------------------------------------------------------------------
  bool(param) {
    if (!this.fast) {
      return super.bool(param);
    }
    const value = this.value(param);
    if (value.constant !== undefined) {
      return String(Boolean(value.constant));
    }
    if (value.kind === 'bool') {
      return value.code;
    }
    if (value.kind === 'num') {
      // `bool` of a number: NaN is true, both zeros are false.
      return `(${value.code} !== 0)`;
    }
    if (value.kind !== 'any') {
      return `b(${value.code})`;
    }
    if (value.simple) {
      return `(typeof ${value.code} === 'boolean' ? ${value.code} : b(${value.code}))`;
    }
    if (this.compactMode()) {
      return `$bo(${value.code})`;
    }
    const temp = this.hold();
    this.scope.depth -= 1;
    return `(typeof (${temp} = ${value.code}) === 'boolean' ? ${temp} : b(${temp}))`;
  }

  value(param) {
    if (!this.fast || !isBlock(param)) {
      return super.value(param);
    }
    const p = param.params;
    switch (param.type) {
      case 'calc_basic':
        return this.calcBasic(param);
      case 'calc_plus':
        return this.plus(p[0], p[2]);
      case 'calc_minus':
        return this.arith('subNum', '-', '$sb', p[0], p[2]);
      case 'calc_times':
        return this.arith('mulNum', '*', '$ml', p[0], p[2]);
      case 'boolean_basic_operator':
        return this.compare(param);
      case 'boolean_equal':
        return this.cmp('cmpEqual', p[0], p[2]);
      case 'boolean_bigger':
        return this.cmp('cmpGreater', p[0], p[2]);
      case 'boolean_smaller':
        return this.cmp('cmpLess', p[0], p[2]);
      case 'boolean_and_or':
        return this.logic(text(p[1] ?? 'AND') === 'AND' ? 'andOf' : 'orOf', p[0], p[2]);
      case 'boolean_and':
        return this.logic('andOf', p[0], p[2]);
      case 'boolean_or':
        return this.logic('orOf', p[0], p[2]);
      case 'get_variable': {
        const use = this.varUse(p[0]);
        return { code: use.ref ? `(${use.ref}.value ?? 0)` : `O.getVariable(e, ${use.index})`, kind: 'any' };
      }
      case 'value_of_index_from_list':
        return this.listValue(p[1], p[3]);
      case 'length_of_list': {
        const use = this.varUse(p[1]);
        if (!use.ref) {
          return { code: `O.listLength(e, ${use.index})`, kind: 'num' };
        }
        // `Variable.size` on a packed work, where a variable that is no list still has its `array`.
        return { code: !this.packed ? `${use.ref}.array.length` : use.list ? `${use.ref}.values.length` : `${use.ref}.size`, kind: 'num' };
      }
      case 'get_func_variable': {
        if (!this.scope?.names) {
          break;
        }
        const key = text(p[0]);
        return { code: this.localName(key), kind: this.scope.numeric?.has(key) ? 'num' : 'any', simple: true };
      }
      case 'quotient_and_mod':
        return this.quotient(p);
      case 'calc_operation':
        return this.mathOp(p);
      default:
        break;
    }
    const result = super.value(param);
    // A parameter of the function being written.
    if (this.scope?.inFunction) {
      const slot = /^P\[(\d+)\]$/.exec(result.code);
      if (slot) {
        return { code: `p${slot[1]}`, kind: 'any', simple: true };
      }
    }
    return result;
  }

  listValue(listParam, atParam) {
    const use = this.varUse(listParam);
    if (!use.ref) {
      return { code: `O.listValue(e, ${use.index}, ${this.raw(atParam)})`, kind: 'any' };
    }
    const ref = use.ref;
    const at = this.value(atParam);
    if (!this.inPlace(use)) {
      return { code: `$lv(${ref}, ${at.code})`, kind: 'any' };
    }
    if (at.constant !== undefined) {
      const constant = at.constant;
      const keyword = constant === 'LAST' || constant === 'RANDOM';
      if (!keyword && (typeof constant === 'number' || typeof constant === 'string')) {
        // `listIndex` reads anything but the three words with `Number`.
        const index = constant === 'FIRST' ? 1 : Number(constant);
        return { code: `(${this.itemAt(use, numLit(index - 1))})`, kind: 'any' };
      }
      return { code: `$lv(${ref}, ${at.code})`, kind: 'any' };
    }
    // The index is worked out before the list is looked at, as an argument is.
    if (at.kind === 'num') {
      if (at.simple) {
        return { code: `(${this.itemAt(use, `${at.code} - 1`)})`, kind: 'any' };
      }
      if (!this.compactMode()) {
        const temp = this.hold();
        this.scope.depth -= 1;
        return { code: `(${temp} = ${at.code}, ${this.itemAt(use, `${temp} - 1`)})`, kind: 'any' };
      }
      return { code: `$lv(${ref}, ${at.code})`, kind: 'any' };
    }
    if (at.kind !== 'any' || use.local || this.compactMode()) {
      return { code: `$lv(${ref}, ${at.code})`, kind: 'any' };
    }
    const index = (x) => `(typeof ${x} === 'number' ? ${x} : $li(${x}, ${this.itemsOf(use)})) - 1`;
    if (at.simple) {
      return { code: `(${this.itemAt(use, index(at.code))})`, kind: 'any' };
    }
    const temp = this.hold();
    this.scope.depth -= 1;
    return { code: `(${temp} = ${at.code}, ${this.itemAt(use, index(temp))})`, kind: 'any' };
  }

  calcBasic(block) {
    if (!this.fast) {
      return super.calcBasic(block);
    }
    const operator = text(block.params[1] ?? 'PLUS');
    const left = block.params[0];
    const right = block.params[2];
    switch (operator) {
      case 'PLUS':
        return this.plus(left, right);
      case 'MINUS':
        return this.arith('subNum', '-', '$sb', left, right);
      case 'MULTI':
        return this.arith('mulNum', '*', '$ml', left, right);
      default: {
        const l = this.num(left);
        const r = this.num(right);
        return { code: `C.divNum(${l}, ${r})`, kind: 'num' };
      }
    }
  }

  /**
   * One side of `calcPlus`. A literal that `isNumber` takes is the number
   * `calcPlus` would read it as every time; one it does not take joins as text.
   */
  plusSide(value) {
    if (value.constant !== undefined) {
      if (!isNumber(value.constant)) {
        return { cls: 'gen', text: value.code };
      }
      const number = castNum(value.constant);
      return { cls: isInt32(number) ? 'int' : 'flt', text: numLit(number) };
    }
    if (value.kind === 'num' || value.kind === 'any') {
      return { cls: value.kind, text: value.code };
    }
    return { cls: 'gen', text: value.code };
  }

  plus(leftParam, rightParam) {
    if (this.compactMode()) {
      const l = this.plusSide(this.value(leftParam));
      const r = this.plusSide(this.value(rightParam));
      const numeric = l.cls !== 'gen' && l.cls !== 'any' && r.cls !== 'gen' && r.cls !== 'any';
      if (l.cls === 'gen' || r.cls === 'gen') {
        return { code: `C.calcPlus(${l.text}, ${r.text})`, kind: 'any' };
      }
      return { code: `$ad(${l.text}, ${r.text})`, kind: numeric ? 'num' : 'any' };
    }
    const { left, right, leftTemp, rightTemp } = this.pair(leftParam, rightParam);
    const l = this.plusSide(left);
    const r = this.plusSide(right);
    if (l.cls === 'gen' || r.cls === 'gen') {
      return { code: `C.calcPlus(${l.text}, ${r.text})`, kind: 'any' };
    }
    const lConst = l.cls === 'int' || l.cls === 'flt';
    const rConst = r.cls === 'int' || r.cls === 'flt';
    const numeric = l.cls !== 'any' && r.cls !== 'any';
    if (lConst && rConst) {
      return { code: `C.calcPlus(${l.text}, ${r.text})`, kind: 'num' };
    }
    const pre = [];
    const lx = lConst ? l.text : leftTemp ?? left.code;
    const rx = rConst ? r.text : rightTemp ?? right.code;
    if (!lConst && leftTemp) pre.push(`${leftTemp} = ${left.code}`);
    if (!rConst && rightTemp) pre.push(`${rightTemp} = ${right.code}`);
    const head = pre.length ? `${pre.join(', ')}, ` : '';
    // What `calcPlus` does with two numbers: `addNum(num(a), num(b))`.
    const add = `C.addNum(${lConst ? lx : `${lx} || 0`}, ${rConst ? rx : `${rx} || 0`})`;
    if (l.cls === 'flt' || r.cls === 'flt') {
      if (numeric) {
        return { code: `(${head}${add})`, kind: 'num' };
      }
      const x = lConst ? rx : lx;
      return { code: `(${head}typeof ${x} === 'number' ? ${add} : C.calcPlus(${lx}, ${rx}))`, kind: 'any' };
    }
    const tests = [];
    if (l.cls === 'any') tests.push(`typeof ${lx} === 'number'`);
    if (r.cls === 'any') tests.push(`typeof ${rx} === 'number'`);
    if (!lConst) tests.push(`(${lx} | 0) === ${lx}`);
    if (!rConst) tests.push(`(${rx} | 0) === ${rx}`);
    const sum = `${lConst ? lx : `(${lx} | 0)`} + ${rConst ? rx : `(${rx} | 0)`}`;
    const slow = numeric ? add : `C.calcPlus(${lx}, ${rx})`;
    return { code: `(${head}${tests.join(' && ')} ? ${sum} : ${slow})`, kind: numeric ? 'num' : 'any' };
  }

  /** One side of `subNum`·`mulNum`, which read every slot with `num`. */
  numSide(value) {
    if (value.constant !== undefined) {
      const number = parseFloat(text(value.constant)) || 0;
      return { cls: isInt32(number) ? 'int' : 'flt', text: numLit(number) };
    }
    if (value.kind === 'num' || value.kind === 'any') {
      return { cls: value.kind, text: value.code };
    }
    return { cls: 'gen', text: value.code };
  }

  arith(fn, op, helper, leftParam, rightParam) {
    if (this.compactMode()) {
      const l = this.numSide(this.value(leftParam));
      const r = this.numSide(this.value(rightParam));
      return { code: `${helper}(${l.text}, ${r.text})`, kind: 'num' };
    }
    const { left, right, leftTemp, rightTemp } = this.pair(leftParam, rightParam);
    const l = this.numSide(left);
    const r = this.numSide(right);
    const lConst = l.cls === 'int' || l.cls === 'flt';
    const rConst = r.cls === 'int' || r.cls === 'flt';
    // `num` of each side, as the original reads it.
    const read = (side, code) =>
      side.cls === 'int' || side.cls === 'flt' ? side.text : side.cls === 'num' ? `(${code} || 0)` : `n(${code})`;
    if (l.cls === 'flt' || r.cls === 'flt' || l.cls === 'gen' || r.cls === 'gen' || (lConst && rConst)) {
      return { code: `C.${fn}(${read(l, left.code)}, ${read(r, right.code)})`, kind: 'num' };
    }
    const pre = [];
    const lx = lConst ? l.text : leftTemp ?? left.code;
    const rx = rConst ? r.text : rightTemp ?? right.code;
    if (!lConst && leftTemp) pre.push(`${leftTemp} = ${left.code}`);
    if (!rConst && rightTemp) pre.push(`${rightTemp} = ${right.code}`);
    const head = pre.length ? `${pre.join(', ')}, ` : '';
    const tests = [];
    if (l.cls === 'any') tests.push(`typeof ${lx} === 'number'`);
    if (r.cls === 'any') tests.push(`typeof ${rx} === 'number'`);
    if (!lConst) tests.push(`(${lx} | 0) === ${lx}`);
    if (!rConst) tests.push(`(${rx} | 0) === ${rx}`);
    const quick = `${lConst ? lx : `(${lx} | 0)`} ${op} ${rConst ? rx : `(${rx} | 0)`}`;
    const slow = `C.${fn}(${read(l, lx)}, ${read(r, rx)})`;
    return { code: `(${head}${tests.join(' && ')} ? ${quick} : ${slow})`, kind: 'num' };
  }

  compare(block) {
    if (!this.fast) {
      return super.compare(block);
    }
    const fn = pick(COMPARE_BY_NAME, text(block.params[1] ?? 'EQUAL')) ?? 'cmpEqual';
    return this.cmp(fn, block.params[0], block.params[2]);
  }

  /**
   * One side of a comparison. `comparable` reads a literal the same way every
   * time: text that `Number` takes is that number, anything else is itself.
   */
  cmpSide(value) {
    if (value.constant !== undefined) {
      const constant = value.constant;
      if (typeof constant === 'number') {
        return { cls: 'cnum', text: numLit(constant) };
      }
      if (typeof constant === 'string') {
        if (constant.length) {
          const number = Number(constant);
          if (!isNaN(number)) {
            return { cls: 'cnum', text: numLit(number) };
          }
        }
        return { cls: 'cstr', text: value.code };
      }
      return { cls: 'gen', text: value.code };
    }
    if (value.kind === 'num' || value.kind === 'any') {
      return { cls: value.kind, text: value.code };
    }
    return { cls: 'gen', text: value.code };
  }

  cmp(fn, leftParam, rightParam) {
    const { op, helper } = COMPARE[fn];
    const compact = this.compactMode();
    let left;
    let right;
    let leftTemp = null;
    let rightTemp = null;
    if (compact) {
      left = this.value(leftParam);
      right = this.value(rightParam);
    } else {
      ({ left, right, leftTemp, rightTemp } = this.pair(leftParam, rightParam));
    }
    const l = this.cmpSide(left);
    const r = this.cmpSide(right);
    const lConst = l.cls === 'cnum' || l.cls === 'cstr';
    const rConst = r.cls === 'cnum' || r.cls === 'cstr';
    const generic = { code: `C.${fn}(${l.text}, ${r.text})`, kind: 'bool' };
    if (l.cls === 'gen' || r.cls === 'gen' || (lConst && rConst)) {
      return generic;
    }
    if (l.cls === 'cstr' || r.cls === 'cstr') {
      // Text that is not a number is equal only to the same text.
      return fn === 'cmpEqual' ? { code: `(${l.text} === ${r.text})`, kind: 'bool' } : generic;
    }
    if (l.cls !== 'any' && r.cls !== 'any') {
      return { code: `(${l.text} ${op} ${r.text})`, kind: 'bool' };
    }
    if (compact) {
      return { code: `${helper}(${l.text}, ${r.text})`, kind: 'bool' };
    }
    const pre = [];
    const lx = lConst ? l.text : leftTemp ?? left.code;
    const rx = rConst ? r.text : rightTemp ?? right.code;
    if (!lConst && leftTemp) pre.push(`${leftTemp} = ${left.code}`);
    if (!rConst && rightTemp) pre.push(`${rightTemp} = ${right.code}`);
    const head = pre.length ? `${pre.join(', ')}, ` : '';
    const tests = [];
    if (l.cls === 'any') tests.push(`typeof ${lx} === 'number'`);
    if (r.cls === 'any') tests.push(`typeof ${rx} === 'number'`);
    return { code: `(${head}${tests.join(' && ')} ? ${lx} ${op} ${rx} : C.${fn}(${lx}, ${rx}))`, kind: 'bool' };
  }

  /** `andOf`·`orOf`: both sides are read, then combined as booleans. */
  logic(fn, leftParam, rightParam) {
    if (this.compactMode()) {
      return { code: `C.${fn}(${this.raw(leftParam)}, ${this.raw(rightParam)})`, kind: 'bool' };
    }
    const { left, right, leftTemp, rightTemp } = this.pair(leftParam, rightParam);
    const op = fn === 'andOf' ? '&&' : '||';
    const pre = [];
    if (leftTemp) pre.push(`${leftTemp} = ${left.code}`);
    if (rightTemp) pre.push(`${rightTemp} = ${right.code}`);
    const head = pre.length ? `${pre.join(', ')}, ` : '';
    return { code: `(${head}!!${leftTemp ?? left.code} ${op} !!${rightTemp ?? right.code})`, kind: 'bool' };
  }

  quotient(p) {
    const left = this.num(p[1]);
    if (isBlock(p[5])) {
      return { code: `O.quotient(${left}, ${this.num(p[3])}, ${this.field(p[5])})`, kind: 'num' };
    }
    if (p[5] === 'QUOTIENT') {
      return { code: `Math.floor(${left} / ${this.num(p[3])})`, kind: 'num' };
    }
    if (this.compactMode()) {
      return { code: `O.quotient(${left}, ${this.num(p[3])}, ${this.field(p[5])})`, kind: 'num' };
    }
    const scope = this.scope;
    const base = scope.depth;
    const a = this.hold();
    const right = this.num(p[3]);
    const b = this.hold();
    scope.depth = base;
    return { code: `(${a} = ${left}, ${b} = ${right}, ${a} - ${b} * Math.floor(${a} / ${b}))`, kind: 'num' };
  }

  mathOp(p) {
    const value = this.num(p[1]);
    const generic = () => ({ code: `O.mathOp(${value}, ${this.field(p[3])})`, kind: 'num' });
    if (typeof p[3] !== 'string') {
      return generic();
    }
    let operator = p[3];
    if (operator.indexOf('_') > 0) {
      operator = operator.split('_')[0];
    }
    const direct = pick(MATH_DIRECT, operator);
    if (direct) {
      return { code: `${direct}(${value})`, kind: 'num' };
    }
    switch (operator) {
      case 'log':
        return { code: `(Math.log(${value}) / Math.LN10)`, kind: 'num' };
      case 'asin':
      case 'acos':
      case 'atan':
        return { code: `((Math.${operator}(${value}) * 180) / Math.PI)`, kind: 'num' };
      case 'square': {
        if (this.compactMode()) {
          return generic();
        }
        const temp = this.hold();
        this.scope.depth -= 1;
        return { code: `(${temp} = ${value}, ${temp} * ${temp})`, kind: 'num' };
      }
      default:
        return generic();
    }
  }

  // -------------------------------------------------------------------------
  //  Calls
  // -------------------------------------------------------------------------
  callFunction(block, ind, asValue) {
    if (!this.fast) {
      return super.callFunction(block, ind, asValue);
    }
    const id = block.type.slice('func_'.length);
    const index = this.funcIndex.get(id);
    if (index === undefined) {
      return super.callFunction(block, ind, asValue);
    }
    const args = block.params.map((param) => this.raw(param));
    const list = args.length ? `, ${args.join(', ')}` : '';
    let call;
    if (this.strictPass) {
      if (this.roots.has(index)) {
        call = `(yield F[${index}](e, th, [${args.join(', ')}]))`;
      } else {
        this.strictPass.callees.add(index);
        call = `d${index}(e, th${list})`;
      }
    } else if (this.directPass || this.direct?.has(index)) {
      // The kernel swaps its own entry into the table, so its functions are read from there.
      call = this.roots.has(index) ? `FP[${index}](e, th, [${args.join(', ')}])` : `d${index}(e, th${list})`;
    } else if (this.roots.has(index)) {
      call = `(yield F[${index}](e, th, [${args.join(', ')}]))`;
    } else if (this.strict.has(index)) {
      call = `d${index}(e, th${list})`;
    } else {
      call = `(yield g${index}(e, th${list}))`;
    }
    return { code: asValue ? call : `${ind}${call};\n` };
  }
}
