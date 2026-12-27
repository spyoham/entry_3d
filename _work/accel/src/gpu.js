/**
 * Runs the loops of a work's $GPU functions on the graphics card (mode 'js'). glsl.js has found them
 * and written them as shaders; the compiled code asks here before each whether it is done already:
 *
 *     if (o_gpu(0, ...)) { all rounds but the last have been done }      Gpu.enter
 *     ... the loop as it always was ...
 *     o_gpuEnd(0)                                                        Gpu.end
 *
 * What happens to a loop:
 *   making    the browser compiles the shader (seconds for a large one), without holding up the
 *             work: the processor runs the loop as ever, and how long it takes is noted
 *   checking  the card and the processor both run it once and the results are compared: a shader has
 *             32-bit numbers, and some works need more. Plainly different ones: off (a long program is
 *             first made once more in its other form, as Windows' compiler gets some wrong: glsl.js, hidden)
 *   on        the card runs it. While that takes longer than the processor did: a rest
 *   resting   the processor runs it for 2 s, then 8, 32 ...; then the card has another try
 *   off       for good, and `why` tells the author the reason
 *
 * A round's results are one pixel of a floating-point picture that is read back at once: what comes
 * after the loop in the work finds them in its lists. The lists a loop reads lie in one texture;
 * a copy is kept to see which of its rows have changed. A picture that takes long is drawn in strips,
 * as the driver gives up on a card that does not answer for two seconds.
 *
 * Lists that stay on the card (v1.13): one whose own name begins with $GPU. The work promises that only $GPU
 * functions write to it once it has been read there, or that it changes the variable $GPU_SEND. Then nothing is compared: it is sent once
 * (and again when it has another length, when $GPU_SEND has changed, or when the processor has run a loop that writes it), and what a loop
 * writes into it, one item after the other, is copied on the card and never read back. For maps and pictures of millions of
 * items, and for what one picture hands on to the next. The processor's own copy is then out of date while the card runs.
 *
 * The picture itself (v1.14): the list $SCREEN stays on the card as well when only $GPU loops write to it (compiler.js, screenOfGpu), without any promise:
 * whoever wants to read it after all gets it from there first (give). It has a texture of its own (easel): the others may fill theirs. It goes to the stage as a picture of the card (picture). Then nothing at all may
 * come back in a frame, and nobody has to wait for the card: the work goes on while it calculates, two frames ahead at most (afterTick, behind).
 */
import { KEPT, STUCK, SCRATCH, Refused, isGpuName, hidden, led, LONG } from './glsl.js';

/** The texture the lists lie in is so many items wide (the shaders know it: & 4095, >> 12). */
const WIDE = 4096;
/** Below so many rounds the way to the card and back is never worth it. */
const LEAST = 64;
/** From here on a 32-bit float cannot count the rounds any more. */
const MOST = 1 << 24;
/** So long one strip may take, in ms: far from the two seconds the driver allows, and few enough of them. */
const STRIP = 60;
/** A share of the results that is plainly different: the card is not used / the author is told. */
const TOO_MANY = 0.2;
const SOME = 0.01;
/** When nothing comes back, the time is taken once in so many runs only (and nobody waits in the others). */
const LOOK = 64;

const VERTEX = `#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0); }`;

// One channel of a loop's results into the rows of a list: round `first` + n is item `base` + first + n (from 0).
const KEEP = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D R;
uniform int row, base, first, count, wide, channel;
out vec4 o;
void main() {
    int i = (int(gl_FragCoord.y) - row) * ${WIDE} + int(gl_FragCoord.x) - base - first;
    if (i < 0 || i >= count) discard;
    float v = texelFetch(R, ivec2(i % wide, i / wide), 0)[channel];
    if (v < -8.0e37 || v > 8.0e37) discard; // KEPT, STUCK: the item stays what it was
    o = vec4(v, 0.0, 0.0, 1.0);
}`;

// The items of a list as a picture, the first one at the top left. As the renderer has them from the list itself: b, g, r (render.js), and what `| 0` makes of a number.
const SHOW = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D D;
uniform int row, w, h;
out vec4 o;
void main() {
    int i = (h - 1 - int(gl_FragCoord.y)) * w + int(gl_FragCoord.x);
    float v = texelFetch(D, ivec2(i & ${WIDE - 1}, row + i / ${WIDE}), 0).x;
    float far = trunc(v / 4294967296.0) * 4294967296.0;
    float m = trunc(v) - far;
    int c = !(abs(v) < 1.0e38) ? 0 : m >= 2147483648.0 ? int(m - 4294967296.0) : m < -2147483648.0 ? int(m + 4294967296.0) : int(m);
    o = vec4(float(c & 255), float(c >> 8 & 255), float(c >> 16 & 255), 255.0) / 255.0;
}`;

/** The graphics card, shared by every work the page runs. Nothing is asked of it before a work has a loop for it. */
export class Card {
    /**
     * For the tests: software: also a card that is only calculated by the processor will do;
     * eager: it runs whatever it can, worth it or not
     */
    constructor({ software = false, eager = false } = {}) {
        this.software = software;
        this.eager = eager;
        this.gl = undefined; // null: none
        this.why = '';
        this.name = '';
        this.programs = new Map(); // a shader's text -> Program: a work that is started again finds its own
        this.targets = new Map();
        this.misread = new Map(); // the texts of which both forms were asked for: { plain: which one is used, share: how much of the other's results was wrong, last: no third time }
    }
    /** The WebGL2 context, or null with the reason in `why`. */
    open() {
        if (this.gl !== undefined) return this.gl;
        this.gl = null;
        let gl = null;
        try {
            const canvas = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(1, 1) : document.createElement('canvas');
            canvas.addEventListener('webglcontextlost', () => this.lose());
            gl = canvas.getContext('webgl2', { powerPreference: 'high-performance', antialias: false, depth: false, alpha: false, preserveDrawingBuffer: true });
            this.canvas = canvas;
        } catch { /* none */ }
        if (!gl) return this.no('이 브라우저에서는 WebGL2를 쓸 수 없습니다');
        const info = gl.getExtension('WEBGL_debug_renderer_info');
        this.name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
        if (!this.software && /swiftshader|llvmpipe|softpipe|basic render|software/i.test(this.name)) return this.no('그래픽 장치 없이 CPU로 흉내 내는 WebGL입니다');
        if (!gl.getExtension('EXT_color_buffer_float')) return this.no('이 그래픽 장치는 소수 그림에 계산할 수 없습니다');
        const high = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
        if (!high || high.precision < 23) return this.no('이 그래픽 장치의 계산이 너무 거칩니다');
        this.later = gl.getExtension('KHR_parallel_shader_compile');
        this.d3d = /direct3d|d3d/i.test(this.name);
        this.most = Math.min(gl.getParameter(gl.MAX_DRAW_BUFFERS), gl.getParameter(gl.MAX_COLOR_ATTACHMENTS));
        this.maxSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);
        this.gl = gl;
        this.vertex = gl.createShader(gl.VERTEX_SHADER);
        gl.shaderSource(this.vertex, VERTEX);
        gl.compileShader(this.vertex);
        gl.bindVertexArray(gl.createVertexArray());
        gl.disable(gl.DITHER);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
        gl.pixelStorei(gl.PACK_ALIGNMENT, 4);
        return gl;
    }
    no(why) { this.why = why; return null; }
    lose() { this.gl = null; this.why = '그래픽 장치와의 연결이 끊겼습니다'; this.programs.clear(); this.targets.clear(); }

    /** A little program of our own, made when it is first needed. */
    own(what, source, names) {
        const known = this[what];
        if (known?.card === this.gl) return known;
        const { gl } = this;
        const shader = gl.createShader(gl.FRAGMENT_SHADER);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        const program = gl.createProgram();
        gl.attachShader(program, this.vertex);
        gl.attachShader(program, shader);
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`셰이더를 만들지 못했습니다 (${what})`);
        return (this[what] = { card: gl, program, at: Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(program, n)])) });
    }
    /** The one that copies results into a list on the card. */
    get keeper() { return this.own('keep_', KEEP, ['R', 'row', 'base', 'first', 'count', 'wide', 'channel']); }
    /** The one that makes a picture of a list on the card. */
    get shower() { return this.own('show_', SHOW, ['D', 'row', 'w', 'h']); }
    program(source) {
        let p = this.programs.get(source);
        if (!p) this.programs.set(source, (p = new Program(this, source)));
        return p;
    }
    /** Whether the results of a program with so many pictures lie one further on, behind one of nothing (glsl.js, led). */
    leads(count) { return this.d3d && count > 1 && count < this.most ? 1 : 0; }
    /** A place to draw to: `count` pictures of at least so many pixels, with 1, 2 or 4 numbers each. */
    target(width, count, w, h) {
        const { gl } = this;
        const key = `${width} ${count}`;
        const lead = this.leads(count);
        let t = this.targets.get(key);
        if (t && t.w >= w && t.h >= h) { gl.bindFramebuffer(gl.FRAMEBUFFER, t.frame); return t; }
        if (t) { gl.deleteFramebuffer(t.frame); for (const x of t.textures) gl.deleteTexture(x); }
        t = { w: Math.max(w, t?.w ?? 0), h: Math.max(h, t?.h ?? 0), frame: gl.createFramebuffer(), textures: [], stride: width, format: 0, first: gl.COLOR_ATTACHMENT0 + lead };
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.frame);
        gl.activeTexture(gl.TEXTURE1);
        const all = lead ? [gl.NONE] : [];
        for (let i = 0; i < count; i++) {
            const texture = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.texStorage2D(gl.TEXTURE_2D, 1, { 1: gl.R32F, 2: gl.RG32F, 4: gl.RGBA32F }[width], t.w, t.h);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, t.first + i, gl.TEXTURE_2D, texture, 0);
            t.textures.push(texture);
            all.push(t.first + i);
        }
        gl.drawBuffers(all);
        gl.readBuffer(t.first);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('그래픽 장치에 그릴 자리를 만들지 못했습니다');
        // four numbers a pixel can always be read; fewer only where the driver offers it
        const wanted = { 1: gl.RED, 2: gl.RG, 4: gl.RGBA }[width];
        const offered = gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_FORMAT) === wanted && gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_TYPE) === gl.FLOAT;
        t.format = offered ? wanted : gl.RGBA;
        t.stride = offered ? width : 4;
        this.targets.set(key, t);
        return t;
    }
}

/** A shader on its way through the browser's compiler. */
class Program {
    constructor(card, source) {
        const { gl } = card;
        this.card = card;
        this.state = 'making'; // 'ready' | 'failed'
        this.why = '';
        this.since = performance.now();
        this.took = 0;
        this.shader = gl.createShader(gl.FRAGMENT_SHADER);
        gl.shaderSource(this.shader, source);
        gl.compileShader(this.shader);
        this.program = gl.createProgram();
        gl.attachShader(this.program, card.vertex);
        gl.attachShader(this.program, this.shader);
        gl.linkProgram(this.program);
    }
    /** Whether it is done. (Without the extension the browser holds the page until it is.) */
    look() {
        const { gl, later } = this.card;
        if (this.state !== 'making') return this.state;
        if (later && !gl.getProgramParameter(this.program, later.COMPLETION_STATUS_KHR)) return this.state;
        this.took = performance.now() - this.since;
        if (gl.getProgramParameter(this.program, gl.LINK_STATUS)) {
            this.state = 'ready';
            this.at = new Map();
            for (const name of ['D', 'T', 'U', 'S', 'N', 'first', 'wide', 'total', 'seed', 'one']) this.at.set(name, gl.getUniformLocation(this.program, name));
        } else {
            this.state = 'failed';
            this.why = (gl.getShaderInfoLog(this.shader) || gl.getProgramInfoLog(this.program) || '').trim();
        }
        return this.state;
    }
}

/** The lists the shaders read, in one texture. Every list has rows of its own, and a 0 behind its last item: what a shader finds for one that is not there. */
class Atlas {
    /** grows: its lists are only ever appended to by others than the card */
    constructor(card, grows = false) {
        this.card = card;
        this.grows = grows;
        this.places = new Map(); // list -> { row, rows, copy: Float32Array }; one that stays on the card: { row, rows, stays, sent: its length there or -1 }
        this.rows = 0;
        this.height = 0;
        this.texture = null;
    }
    /** Puts the items of these lists there, as far as they have changed. */
    bring(lists, itemsOf, stays = () => false) {
        const { gl, maxSize } = this.card;
        const now = lists.map((l) => itemsOf(l));
        let need = false;
        lists.forEach((l, i) => { const p = this.places.get(l); if (!p || p.rows * WIDE <= now[i].length) need = true; });
        if (need) {
            // (a list that has grown gets room to grow on, as long as there is room for all; nothing is changed before that is known)
            const room = (slack) => {
                const plan = new Map([...this.places].map(([l, p]) => [l, p.rows]));
                lists.forEach((l, i) => { const rows = Math.ceil((now[i].length + 1) / WIDE), old = plan.get(l); if (old === undefined || old < rows) plan.set(l, old === undefined ? rows : Math.ceil(rows * slack)); });
                return [plan, [...plan.values()].reduce((a, b) => a + b, 0)];
            };
            let [plan, all] = room(1.5);
            if (all > maxSize) [plan, all] = room(1);
            if (all > maxSize) throw new Error('읽는 리스트가 너무 커서 그래픽 장치에 다 들어가지 않습니다');
            for (const l of lists) {
                const old = this.places.get(l);
                if (!old || old.rows < plan.get(l)) this.places.set(l, { row: 0, rows: plan.get(l), copy: null, stays: stays(l), sent: -1, was: old && old.sent >= 0 ? old : null });
            }
            let row = 0;
            const moves = []; // (what lies there for good moves along, on the card: the processor may not have it)
            for (const p of this.places.values()) {
                const from = p.was ?? p;
                if (p.stays && this.texture && from.sent >= 0) { moves.push([from.row, row, from.rows]); p.sent = from.sent; p.newer = from.newer; }
                p.was = null;
                p.row = row; p.copy = null; row += p.rows;
            }
            this.rows = row;
            const old = this.texture;
            this.texture = gl.createTexture();
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, this.texture);
            gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R32F, WIDE, row);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
            if (old && moves.length) {
                this.bindFrame(old);
                for (const [from, to, rows] of moves) gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, to, 0, from, WIDE, rows);
            }
            if (old) gl.deleteTexture(old);
            this.framed = null;
        }
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.texture);
        lists.forEach((l, i) => {
            const p = this.places.get(l);
            const items = now[i];
            const n = items.length;
            if (p.stays) {
                if (this.grows && p.newer && p.sent !== n) this.fetch(p, items); // (what the card has of it is right still)
                this.lay(p, items);
                return;
            }
            const fresh = p.copy === null;
            if (fresh) p.copy = new Float32Array(p.rows * WIDE);
            const { copy } = p;
            const rows = Math.ceil((n + 1) / WIDE);
            let from = -1; // the first of the changed rows not sent yet
            const send = (to) => {
                if (from < 0) return;
                gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, p.row + from, WIDE, to - from, gl.RED, gl.FLOAT, copy, from * WIDE);
                from = -1;
            };
            for (let r = 0; r < rows; r++) {
                const end = Math.min(n, (r + 1) * WIDE);
                let k = r * WIDE;
                const last = n < (r + 1) * WIDE; // (the row with the 0)
                if (!fresh) while (k < end && copy[k] === Math.fround(items[k])) k++;
                if (k === end && !fresh && !(last && copy[n] !== 0)) { send(r); continue; }
                for (; k < end; k++) copy[k] = items[k];
                if (last) copy[n] = 0;
                if (from < 0) from = r;
            }
            send(rows);
        });
    }
    /** A list that stays on the card: all of it, when that is due. */
    lay(p, items) {
        const { gl } = this.card;
        const n = items.length;
        if (p.sent !== n) {
            const rows = Math.ceil((n + 1) / WIDE);
            const some = new Float32Array(Math.min(rows, 256) * WIDE);
            for (let r = 0; r < rows; r += 256) {
                const h = Math.min(256, rows - r);
                const from = r * WIDE, end = Math.min(n, from + h * WIDE);
                for (let k = from; k < end; k++) some[k - from] = items[k];
                if (end < from + h * WIDE) some.fill(0, end - from);
                gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, p.row + r, WIDE, h, gl.RED, gl.FLOAT, some, 0);
            }
            p.sent = n;
            p.newer = false;
        }
    }
    /** Such a list as the card has it, for the processor. */
    fetch(p, items) {
        const { gl } = this.card;
        p.newer = false;
        this.bindFrame();
        const n = Math.min(items.length, p.sent);
        const some = new Float32Array(Math.min(Math.ceil(n / WIDE), 256) * WIDE * 4);
        gl.readBuffer(gl.COLOR_ATTACHMENT0);
        for (let k = 0; k < n; k += 256 * WIDE) {
            const h = Math.min(256, Math.ceil((n - k) / WIDE));
            gl.readPixels(0, p.row + k / WIDE, WIDE, h, gl.RGBA, gl.FLOAT, some);
            for (let i = k, q = 0, end = Math.min(n, k + h * WIDE); i < end; i++, q += 4) items[i] = some[q];
        }
    }
    /** The lists' texture as the place to draw to (or to copy from). */
    bindFrame(texture = this.texture) {
        const { gl } = this.card;
        this.frame ??= gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
        if (this.framed === texture) return;
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('그래픽 장치에 리스트를 둘 자리를 만들지 못했습니다');
        this.framed = texture;
    }
    /** Copies one channel of a picture of results (rounds first .. first + count, `wide` a row) to where the list lies. */
    keep(p, base, first, count, wide, texture, channel) {
        const { card } = this;
        const { gl } = card;
        const { program, at } = card.keeper;
        p.newer = true;
        this.bindFrame();
        gl.useProgram(program);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.uniform1i(at.R, 1);
        gl.uniform1i(at.row, p.row); gl.uniform1i(at.base, base); gl.uniform1i(at.first, first);
        gl.uniform1i(at.count, count); gl.uniform1i(at.wide, wide); gl.uniform1i(at.channel, channel);
        const top = Math.floor((base + first) / WIDE), end = Math.floor((base + first + count - 1) / WIDE);
        gl.viewport(0, p.row + top, WIDE, end - top + 1);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    /** The items of a list from the first on as a picture of w x h, on the card's own canvas. */
    show(p, w, h) {
        const { gl, canvas } = this.card;
        const { program, at } = this.card.shower;
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.useProgram(program);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.texture);
        gl.uniform1i(at.D, 0); gl.uniform1i(at.row, p.row); gl.uniform1i(at.w, w); gl.uniform1i(at.h, h);
        gl.viewport(0, 0, w, h);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        return canvas;
    }
    dispose() {
        const { gl } = this.card;
        if (this.texture) gl?.deleteTexture(this.texture);
        if (this.frame) gl?.deleteFramebuffer(this.frame);
        this.texture = null; this.frame = null; this.framed = null;
        this.places.clear();
    }
}

const middle = (list) => { const s = [...list].sort((a, b) => a - b); return s[s.length >> 1]; };
const remember = (list, v) => { list.push(v); if (list.length > 8) list.shift(); };
/** Whether two results are as good as the same: by the number itself, or (a colour in one number) by each of its bytes. */
function alike(a, b) {
    if (a === b || (a !== a && b !== b)) return true;
    const d = Math.abs(a - b);
    if (d <= 1e-3 || d <= 0.01 * Math.max(Math.abs(a), Math.abs(b))) return true;
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0 || a >= MOST || b >= MOST) return false;
    for (let s = 0; s < 24; s += 8) if (Math.abs(((a >> s) & 255) - ((b >> s) & 255)) > 4) return false;
    return true;
}

/** The loops of one work. */
export class Gpu {
    /**
     * @param vm     the work that runs
     * @param card   the Card
     * @param found  what findLoops gave: { loops, refused }
     */
    constructor(vm, card, found) {
        this.vm = vm;
        this.card = card;
        this.refused = found.refused;
        this.atlas = null;
        this.easel = null; // the texture of $SCREEN, when it stays on the card
        this.looked = -Infinity; // see making
        this.busy = false;
        this.seed = (Math.random() * 2 ** 32) >>> 0;
        this.sums = []; // what the last run has added up, and what it has given the variables that not every round gives one
        this.lasts = [];
        this.loops = found.loops.map((loop) => ({
            loop, state: 'new', why: '', notes: [...loop.notes], key: null, program: null,
            cpu: [], card: [], rate: 0, runs: 0, wait: 2000, until: 0, size: 0, from: 0, hold: null, checks: 0, data: [], args: null,
        }));
        this.variable = vm.model.globals.findIndex((v) => v.name === '$GPU_STATE');
        this.leftVar = vm.model.globals.findIndex((v) => v.name === '$GPU_LEFT');
        this.sendVar = vm.model.globals.findIndex((v) => v.name === '$GPU_SEND');
        this.listsVar = vm.model.globals.findIndex((v) => v.name === '$GPU_LISTS');
        this.sentAt = undefined;
        this.screen = found.screen ?? -1; // the list $SCREEN, when only the card writes to it
        this.stays = vm.model.lists.map((v, i) => isGpuName(v.name) || i === this.screen);
        this.ahead = false; // whether the card has been given work since that nobody has waited for
        this.fences = []; // for each frame with such work, until the card has done it
        this.drained = 0; // how long this run has waited for the work of others
        this.backs = 0; // how often the picture had to come back lately
        for (const r of this.refused) this.say(r.name, r.some ? r.why : `CPU로 돌립니다: ${r.why}`);
        if (this.loops.length && !card.open()) for (const s of this.loops) this.off(s, card.why, false);
        if (this.loops.length && !card.gl) this.say('WebGL', card.why);
    }
    say(name, text) { console.warn(`[엔트리 가속기] ${name}: ${text}`); }
    off(s, why, aloud = true) {
        s.state = 'off';
        s.why = why;
        s.hold = null;
        s.data = [];
        if (aloud) this.say(s.loop.name, `CPU로 돌립니다: ${why}`);
        this.tell();
    }
    /** 2: the card runs a loop, 1: it is being got ready, 0: the processor runs everything */
    get state() {
        let state = 0;
        for (const s of this.loops) { if (s.state === 'on' || s.state === 'resting') return 2; if (s.state !== 'off') state = 1; }
        return state;
    }
    tell() {
        if (this.variable >= 0) this.vm.globalSet?.[this.variable]?.(this.state);
        // (of several loops one may be ready long before another: how many are still being made)
        if (this.leftVar >= 0) this.vm.globalSet?.[this.leftVar]?.(this.loops.reduce((n, s) => n + (s.state === 'making' || s.state === 'checking' ? 1 : 0), 0));
        if (this.listsVar >= 0) this.vm.globalSet?.[this.listsVar]?.(1); // (a work can see that lists can stay on the card)
    }

    /* ---- what the compiled code calls ---- */

    /** Before a loop: true when all its rounds but the last are done. args: the values of loop.locals. */
    enter(id, args) {
        const done = this.begin(id, args);
        // (the processor writes them now: they have to be sent again)
        if (!done && this.atlas) {
            this.settle(this.loops[id]);
            for (const slot of this.loops[id].loop.slots) { const p = this.placeOf(slot.l); if (p) p.sent = -1; }
        }
        return done;
    }
    /** Before the processor runs a loop: what only the card has of the lists it touches comes back. (While the loops of a work change over, one after the other.) */
    settle(s) {
        if (!this.atlas || !this.card.gl || this.card.gl.isContextLost()) return;
        for (const l of new Set([...s.loop.inputs, ...s.loop.slots.map((x) => x.l)])) {
            this.give(l);
        }
    }
    begin(id, args) {
        const s = this.loops[id];
        s.from = 0;
        this.drained = 0;
        if (s.state === 'off') return false;
        const from = performance.now();
        s.args = args;
        try {
            if (this.card.gl === null || this.card.gl.isContextLost()) { this.off(s, this.card.why || '그래픽 장치와의 연결이 끊겼습니다'); return false; }
            const job = this.job(s);
            if (job === null) return false;
            s.rounds = job.total + 1;
            // (a time says nothing about a loop of a quite different length: a short one is mostly the way to the card and back)
            if (job.total > s.size * 4 || job.total < s.size / 4) {
                if (s.state === 'resting' && job.total > s.size) { this.become(s, 'on'); s.wait = 2000; }
                s.card = [];
                s.size = job.total;
            }
            if (s.state === 'resting' && from >= s.until) this.become(s, 'on');
            if (!this.ready(s) || s.state === 'resting') { s.from = performance.now(); return false; }
            // (a loop that reads the picture gets it as it gets any other list; and the last round is the processor's)
            if (this.screen >= 0 && s.loop.all.reads.has(this.screen)) this.give(this.screen);
            if (!this.draw(s, job)) return false;
            if (s.state === 'checking') {
                this.settle(s);
                s.hold = this.expect(s, job);
                s.from = performance.now();
                return false;
            }
            this.deliver(s, job);
            s.after = s.whole ? job : null;
            if (s.waited) remember(s.card, (performance.now() - from - this.drained) / job.total);
            s.runs++;
            if (!this.card.eager && s.waited && s.card.length === 8 && s.runs % 8 === 0 && s.cpu.length && middle(s.card) > middle(s.cpu) * 0.95) {
                s.until = performance.now() + s.wait;
                s.wait = Math.min(s.wait * 4, 128000);
                s.card = [];
                s.cpu = [];
                this.become(s, 'resting');
            }
            return true;
        } catch (err) {
            if (!(err instanceof Refused) && !(err instanceof Error)) throw err;
            if (err.stuck && this.another(s, 1)) { s.from = performance.now(); return false; }
            this.off(s, err.message);
            return false;
        }
    }
    /** After a loop, whoever has run it. */
    end(id) {
        const s = this.loops[id];
        if (s.after) { this.last(s, s.after); s.after = null; }
        if (!s.from) return;
        remember(s.cpu, (performance.now() - s.from) / s.rounds);
        s.from = 0;
        if (s.hold) this.compare(s);
    }
    /** The last round is the processor's, but where lists stay on the card it has read old values: the card's results take its place. */
    last(s, job) {
        const keeps = new Set(s.kept.map((x) => x.k));
        s.loop.slots.forEach((slot, k) => {
            if (keeps.has(k)) return;
            const where = job.slots[k];
            const p = job.total * s.stride;
            const v = s.data[slot.out >> 2][p + (slot.out & 3)];
            const at = where ? where.steps.reduce((sum, step, l) => sum + (job.counts[l] - 1) * step, where.base) : s.data[(slot.out + 1) >> 2][p + ((slot.out + 1) & 3)];
            const items = this.itemsOf(slot.l);
            if (v !== KEPT && v !== STUCK && at >= 1 && at <= items.length && at === Math.floor(at)) items[at - 1] = v;
        });
    }
    become(s, state) { s.state = state; this.tell(); }
    /** Whether the browser is making a shader now. (Asked after every frame, looked at four times a second.) */
    get making() {
        const now = performance.now();
        if (now - this.looked > 250) { this.looked = now; this.busy = this.loops.some((s) => s.state === 'making' && s.program.look() === 'making'); }
        return this.busy;
    }

    /* ---- one run ---- */

    itemsOf(l) { return this.vm.itemsHere(l); }
    /** Where a list that stays on the card lies there; undefined: nowhere yet, or it is none. */
    placeOf(l) { return this.stays[l] ? (l === this.screen ? this.easel : this.atlas)?.places.get(l) : undefined; }
    /** For whoever reads a list from outside the compiled code: what only the card has of it comes back first. */
    give(l) {
        const p = this.placeOf(l);
        if (!p?.newer || !this.card.gl || this.card.gl.isContextLost()) return;
        (l === this.screen ? this.easel : this.atlas).fetch(p, this.itemsOf(l));
        // a work in which the picture goes to and fro nearly every frame: then the loops' results may as well come back as they are
        if (l === this.screen && ++this.backs > 30) { this.stays[l] = false; this.screen = -1; this.easel.dispose(); this.easel = null; }
    }
    /** A list has been given other items from outside, all of them: what the card has is out of date. */
    wrote(l) {
        const p = this.placeOf(l);
        if (p) { p.sent = -1; p.newer = false; }
    }
    /** The first w x h items of $SCREEN as a picture (a canvas), when the card has them; null: the processor has. */
    picture(l, w, h) {
        if (l < 0 || l !== this.screen || !(w > 0) || !(h > 0) || !this.easel || !this.card.gl || this.card.gl.isContextLost()) return null;
        const p = this.placeOf(l);
        const n = this.itemsOf(l).length;
        if (!p?.newer || p.sent !== n || w * h > n || w > this.card.maxSize || h > this.card.maxSize) return null;
        this.backs = Math.max(0, this.backs - 0.1);
        return this.easel.show(p, w, h);
    }

    /* ---- not waiting for the card ---- */

    /** Waits until the card has done all it was given. */
    drain() {
        if (!this.ahead && !this.fences.length) return;
        const { gl } = this.card;
        const from = performance.now();
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); // (one pixel of whatever: it is there when all before it is done)
        for (const f of this.fences) gl.deleteSync(f);
        this.fences = [];
        this.ahead = false;
        this.drained += performance.now() - from;
    }
    /** After a frame: a mark behind what the card was given in it. */
    afterTick() {
        if (!this.ahead) return;
        this.ahead = false;
        const { gl } = this.card;
        if (!gl || gl.isContextLost()) { this.fences = []; return; }
        this.fences.push(gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0));
        gl.flush();
        if (this.fences.length > 4) this.drain(); // (nobody has asked whether it is behind)
    }
    /** Whether the card still has two frames to calculate: the next one can wait, and the page is free until then. */
    get behind() {
        const { gl } = this.card;
        if (!this.fences.length) return false;
        if (!gl || gl.isContextLost()) { this.fences = []; return false; }
        while (this.fences.length && gl.getSyncParameter(this.fences[0], gl.SYNC_STATUS) === gl.SIGNALED) gl.deleteSync(this.fences.shift());
        return this.fences.length >= 2;
    }
    /** How many rounds there are and where the results go, as things stand now; null: not this time. */
    job(s) {
        const { loop } = s;
        const { vm } = this;
        const read = {
            name: (n) => Number(n[0] === 'g' ? vm.globalGet[Number(n.slice(1))]() : s.args[loop.locals.indexOf(n)]),
            length: (l) => this.itemsOf(l).length,
            item: (l, i) => { this.give(l); return this.itemsOf(l)[i - 1] ?? 0; },
        };
        const counts = loop.levels.map((level) => loop.valueOf(level.count, read));
        let all = 1;
        for (const n of counts) {
            if (!Number.isInteger(n)) { this.note(s, `반복 횟수가 정수가 아닌 때는 CPU로 돌립니다 (${n})`); return null; }
            if (n < 1) return null;
            all *= n;
        }
        const total = all - 1;
        if (total < (this.card.eager ? 1 : LEAST)) return null;
        if (total >= MOST) { this.note(s, `반복 횟수가 너무 많은 때는 CPU로 돌립니다 (${all})`); return null; }
        for (const x of loop.scratch) {
            const n = this.itemsOf(x.l).length;
            if (x.single ? x.single.some((i) => i > n) : n < 1) { this.note(s, `리스트 ‘${loop.listName(x.l)}’의 항목이 모자란 때는 CPU로 돌립니다`); return null; }
            if (!x.single && n > SCRATCH) throw new Refused(`바퀴마다 고쳐 쓰고 읽는 리스트 ‘${loop.listName(x.l)}’의 항목이 ${SCRATCH}개보다 많습니다`);
        }
        const inner = counts[counts.length - 1];
        const wide = inner >= 16 && inner <= WIDE ? inner : Math.min(WIDE, Math.max(1, Math.ceil(Math.sqrt(total))));
        if (Math.ceil(total / wide) > this.card.maxSize) throw new Refused('반복 횟수가 너무 많습니다');
        const slots = loop.slots.map((x) => (x.poly ? { base: loop.valueOf(x.poly.base, read), steps: x.poly.steps.map((p) => loop.valueOf(p, read)) } : null));
        return { read, counts, total, wide, rows: Math.ceil(total / wide), slots };
    }
    note(s, text) { if (s.notes.includes(text)) return; s.notes.push(text); this.say(s.loop.name, text); }
    /** The loop's program, in the form this card's compiler is to be given. */
    programOf(s) {
        const text = this.plainOf(s) ? s.text : hidden(s.text);
        return this.card.program(this.card.leads(s.loop.targets) ? led(text) : text);
    }
    /**
     * Which form of a program is used: as it stands, or with its constants hidden. The hidden one is safer and takes longer to make (Glass City: 69-80 s, not 50-56).
     * It comes first where making another one would hold up the picture of the whole browser once more (announced); else the plain one does.
     */
    plainOf(s) {
        const { card } = this;
        return !card.d3d || (card.misread.get(s.text)?.plain ?? !card.leads(s.loop.targets));
    }
    /**
     * The card's results are not the processor's, so much of them (1: they say nothing). True: that may be the driver's compiler, and the program is made once
     * more in the other form; or the other one was the better of the two, and it is taken again.
     */
    another(s, share) {
        const { card } = this;
        if (!card.d3d || hidden(s.text) === s.text) return false;
        const tried = card.misread.get(s.text);
        if (tried && (tried.last || tried.share >= share)) return false;
        card.misread.set(s.text, { plain: !this.plainOf(s), share, last: Boolean(tried) });
        s.program = this.programOf(s);
        s.checks = 0;
        this.become(s, 'making');
        return true;
    }
    /** Whether there is a shader for the loop as it is now. */
    ready(s) {
        const lengths = new Map(s.loop.scratch.map((x) => [x.l, this.itemsOf(x.l).length]));
        const key = s.loop.scratch.filter((x) => !x.single).map((x) => lengths.get(x.l)).join();
        if (s.key !== key) {
            s.key = key;
            s.text = s.loop.source(lengths);
            s.program = this.programOf(s);
            s.checks = 0;
            this.become(s, 'making');
        }
        const state = s.program.look();
        if (state === 'failed') throw new Refused(`셰이더를 만들지 못했습니다${s.program.why ? ` (${s.program.why.split('\n')[0]})` : ''}`);
        if (state === 'making') return false;
        if (s.state !== 'making') return true;
        if (!this.announced(s)) return false;
        this.become(s, s.loop.random ? 'on' : 'checking');
        return true;
    }
    /**
     * A long program with several pictures of results: Windows' compiler gets it only at the first drawing (glsl.js, led), and the picture of the
     * whole browser stands still until that is done, up to ten seconds and more. Then the one who waits is told before. (Not when the browser has
     * it from an earlier visit: it is there at once then.)
     */
    announced(s) {
        const { program } = s;
        if (program.drawn || !this.card.leads(s.loop.targets) || s.text.length < LONG || program.took < 200) { program.drawn = true; return true; }
        if (!program.said) { program.said = performance.now(); this.vm.host.notice?.('그래픽 카드로 그릴 준비를 마무리합니다. 처음 한 번은 화면이 몇 초 멈출 수 있습니다'); }
        if (performance.now() - program.said < 350) return false; // (until it can be read)
        program.drawn = true;
        return true;
    }
    /** Lets the card calculate and takes the results into s.data. */
    draw(s, job) {
        const { card, vm } = this;
        const { gl } = card;
        const { loop, program } = s;
        this.atlas ??= new Atlas(card);
        const { all, inputs } = loop;
        const wanted = inputs.filter((l) => all.reads.has(l) || loop.scratch.some((x) => x.l === l));
        // (results that stay on the card: where they go must be one place after the other. While they are being compared they come back like the others)
        s.kept = s.state === 'checking' ? [] : loop.slots.flatMap((slot, k) => (this.stays[slot.l] ? [{ slot, k, base: this.straight(s, job, k, slot.l !== this.screen) }] : []));
        // (the picture written in another order, or at two places a round: it comes back as it always did)
        const shown = s.kept.filter((x) => x.slot.l === this.screen);
        if (shown.some((x) => x.base === null || x.base !== shown[0].base)) s.kept = s.kept.filter((x) => x.slot.l !== this.screen);
        const stay = (l) => this.stays[l] && l !== this.screen;
        const lists = [...new Set([...wanted, ...s.kept.map((x) => x.slot.l).filter(stay)])];
        // (where lists stay on the card, the card runs the last round as well: see last)
        s.whole = s.state !== 'checking' && (s.kept.length > 0 || lists.some(stay));
        const all_ = job.total + (s.whole ? 1 : 0);
        const high = Math.ceil(all_ / job.wide);
        if (this.sendVar >= 0) {
            const now = vm.globalGet[this.sendVar]();
            if (now !== this.sentAt) { this.sentAt = now; for (const p of this.atlas.places.values()) if (p.stays && !p.newer) p.sent = -1; } // (not what a loop has written there since)
        }
        if (s.kept.some((x) => x.slot.l === this.screen)) (this.easel ??= new Atlas(card, true)).bring([this.screen], (l) => this.itemsOf(l), () => true);
        if (lists.length) this.atlas.bring(lists, (l) => this.itemsOf(l), stay);
        const back = Array.from({ length: loop.targets }, () => s.kept.length === 0);
        if (s.kept.length) {
            const keeps = new Set(s.kept.map((x) => x.k));
            loop.slots.forEach((slot, k) => { if (!keeps.has(k)) { back[slot.out >> 2] = true; if (!slot.poly) back[(slot.out + 1) >> 2] = true; } });
            for (const x of [...loop.pushes, ...loop.sums, ...loop.lasts]) back[x.out >> 2] = true;
            if (loop.guarded && s.card.length < 8) back[0] = true; // (whether every round came to its end: looked at in the first runs)
        }
        const target = card.target(loop.width, loop.targets, job.wide, high);
        gl.useProgram(program.program);
        const at = (name) => program.at.get(name);
        const T = new Int32Array(Math.max(1, inputs.length) * 2);
        inputs.forEach((l, i) => { const p = this.atlas.places.get(l); T[i * 2] = p ? p.row * WIDE : 0; T[i * 2 + 1] = this.itemsOf(l).length; });
        const pack = (values) => { const a = new Float32Array(Math.max(4, Math.ceil(values.length / 4) * 4)); values.forEach((v, i) => { a[i] = v; }); return a; };
        gl.uniform1i(at('D'), 0);
        gl.uniform2iv(at('T'), T);
        gl.uniform4fv(at('U'), pack(loop.names.map((n) => job.read.name(n))));
        gl.uniform4fv(at('S'), pack(loop.stepPolys.map((p) => loop.valueOf(p, job.read))));
        gl.uniform1iv(at('N'), new Int32Array(job.counts));
        gl.uniform1i(at('wide'), job.wide);
        gl.uniform1i(at('total'), all_);
        gl.uniform1f(at('one'), 1);
        this.seed = (this.seed + 0x9e3779b9) >>> 0;
        gl.uniform1ui(at('seed'), this.seed);
        if (!lists.length) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null); }
        const size = job.wide * high * target.stride;
        for (let t = 0; t < loop.targets; t++) if (back[t] && (!s.data[t] || s.data[t].length < size)) s.data[t] = new Float32Array(size);
        const any = back.includes(true);
        const one = this.one ??= new Float32Array(4);
        // strips: short at first, then as long as the time allows
        let guess = s.rate; // ms for one row
        // (nothing comes back, and it is known that one strip will do: nobody has to wait. But now and then, to know how long it takes)
        s.waited = any || s.state !== 'on' || s.card.length < (card.eager ? 2 : 8) || (s.runs + 1) % LOOK === 0 || !(guess > 0) || high * guess > STRIP;
        if (s.waited) { this.drain(); gl.bindFramebuffer(gl.FRAMEBUFFER, target.frame); } else this.ahead = true;
        for (let row = 0; row < high;) {
            const most = guess > 0 ? Math.max(1, Math.floor(STRIP / guess)) : Math.max(1, Math.min(high >> 5, Math.ceil(16384 / job.wide)));
            const rows = Math.min(high - row, most);
            const from = performance.now();
            gl.viewport(0, 0, job.wide, rows);
            gl.uniform1i(at('first'), row * job.wide);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            for (let t = 0; t < loop.targets; t++) if (back[t]) {
                gl.readBuffer(target.first + t);
                gl.readPixels(0, 0, job.wide, rows, target.format, gl.FLOAT, s.data[t], row * job.wide * target.stride);
            }
            if (!any && s.waited) { gl.readBuffer(target.first); gl.readPixels(0, 0, 1, 1, target.format, gl.FLOAT, one); } // (waits for the card: the time tells how long the next strip may be)
            if (s.kept.length) {
                const first = row * job.wide, count = Math.min(rows * job.wide, all_ - first);
                for (const { slot, base } of s.kept) (slot.l === this.screen ? this.easel : this.atlas).keep(this.placeOf(slot.l), base, first, count, job.wide, target.textures[slot.out >> 2], slot.out & 3);
                gl.bindFramebuffer(gl.FRAMEBUFFER, target.frame);
                gl.useProgram(program.program);
            }
            if (!s.waited) break;
            const each = (performance.now() - from) / rows;
            // (the first strips of a shader hold what the driver still has to do for it; and no strip more than eight times the last)
            guess = guess > 0 ? Math.max(each, guess / 8) : Math.max(each, STRIP / (rows * 8));
            row += rows;
        }
        if (s.waited) s.rate = guess * 1.5;
        s.stride = target.stride;
        if (gl.isContextLost()) { this.off(s, '그래픽 장치와의 연결이 끊겼습니다'); return false; }
        if (!s.waited) return true; // (to ask for errors is to wait)
        const error = gl.getError();
        if (error !== gl.NO_ERROR) throw new Error(`그래픽 장치의 오류 ${error}`);
        if (loop.guarded && back[0]) {
            const data = s.data[0];
            for (let i = 0, p = 0; i < job.total; i++, p += target.stride) if (data[p] === STUCK) throw Object.assign(new Refused('안쪽 반복이 끝나지 않는 바퀴가 있습니다 (32비트 숫자로는 다르게 돌 수 있습니다)'), { stuck: true });
        }
        return true;
    }
    /** For a list that stays on the card: the item (from 0) the first round writes. Every round must write the next one. (must: or the loop is not for the card; else null.) */
    straight(s, job, k, must) {
        const where = job.slots[k];
        const name = s.loop.listName(s.loop.slots[k].l);
        const no = () => { throw new Refused(`그래픽 카드에 두는 리스트 ‘${name}’에는 바퀴마다 다음 항목을 차례로 써야 합니다`); };
        if (where === null) { if (!must) return null; no(); }
        for (let l = job.counts.length - 1, each = 1; l >= 0; l--) { if (job.counts[l] > 1 && where.steps[l] !== each) { if (!must) return null; no(); } each *= job.counts[l]; }
        const base = where.base - 1;
        if (!must && (!Number.isInteger(base) || base < 0 || base + job.total >= this.itemsOf(this.screen).length)) return null;
        if (!Number.isInteger(base) || base < 0 || base + job.total >= this.itemsOf(s.loop.slots[k].l).length) throw new Refused(`그래픽 카드에 두는 리스트 ‘${name}’의 항목이 모자랍니다`);
        return base;
    }
    /** Writes one slot's results into `items` as the rounds would have, one after the other. seen: gets a 1 for every item written. */
    scatter(s, job, k, items, seen = null) {
        const slot = s.loop.slots[k];
        const where = job.slots[k];
        const { stride } = s;
        const n = items.length;
        const data = s.data[slot.out >> 2];
        let p = slot.out & 3;
        if (where === null) {
            const places = s.data[(slot.out + 1) >> 2];
            let q = (slot.out + 1) & 3;
            for (let i = 0; i < job.total; i++, p += stride, q += stride) {
                const at = places[q];
                if (at < 1 || at > n || at !== Math.floor(at)) continue;
                items[at - 1] = data[p];
                if (seen) seen[at - 1] = 1;
            }
            return;
        }
        const D = job.counts.length;
        const inner = job.counts[D - 1];
        const step = where.steps[D - 1];
        const always = slot.sure;
        for (let i = 0, outer = 0; i < job.total; outer++) {
            let at = where.base - 1;
            for (let l = D - 2, rest = outer; l >= 0; l--) { at += (rest % job.counts[l]) * where.steps[l]; rest = Math.floor(rest / job.counts[l]); }
            const end = Math.min(job.total, i + inner);
            if (seen === null && always && step === 1 && Number.isInteger(at) && at >= 0 && at + (end - i) <= n) { for (; i < end; i++, at++, p += stride) items[at] = data[p]; continue; }
            for (; i < end; i++, at += step, p += stride) {
                if (at < 0 || at >= n || at !== Math.floor(at)) continue;
                const v = data[p];
                if (v === KEPT && !always) continue;
                items[at] = v;
                if (seen) seen[at] = 1;
            }
        }
    }
    deliver(s, job) {
        const { loop, data, stride } = s;
        const { vm } = this;
        const keeps = new Set(s.kept.map((x) => x.k));
        if (loop.slots.some((slot, k) => slot.l === this.screen && !keeps.has(k))) { this.give(this.screen); this.wrote(this.screen); }
        loop.slots.forEach((slot, k) => { if (!keeps.has(k)) this.scatter(s, job, k, this.itemsOf(slot.l)); });
        if (loop.pushes.length) {
            for (const l of new Set(loop.pushes.map((x) => x.l))) {
                const mine = loop.pushes.filter((x) => x.l === l);
                const old = this.itemsOf(l).length;
                if (vm.mem?.has(l)) vm.mem.resize(l, old + job.total * mine.length); else vm.lists[l].length = old + job.total * mine.length;
                const items = this.itemsOf(l);
                for (const x of mine) { const from = data[x.out >> 2]; for (let i = 0, p = x.out & 3, at = old + x.k; i < job.total; i++, p += stride, at += mine.length) items[at] = from[p]; }
            }
        }
        this.sums = this.sumsOf(s, job);
        this.lasts = loop.lasts.map((x) => {
            const from = data[x.out >> 2];
            for (let p = (job.total - 1) * stride + (x.out & 3); p >= 0; p -= stride) if (from[p] !== KEPT) return from[p];
            return undefined;
        });
    }
    sumsOf(s, job) {
        return s.loop.sums.map((x) => {
            const from = s.data[x.out >> 2];
            let sum = 0;
            for (let i = 0, p = x.out & 3; i < job.total; i++, p += s.stride) sum += from[p];
            return sum;
        });
    }

    /* ---- the card's results against the processor's ---- */

    /** What the lists would hold if the card had run the loop. */
    expect(s, job) {
        const { loop } = s;
        const lists = new Map();
        loop.slots.forEach((slot, k) => {
            if (!lists.has(slot.l)) { const items = Float64Array.from(this.itemsOf(slot.l)); lists.set(slot.l, { items, before: items.slice(), seen: new Uint8Array(items.length) }); }
            const x = lists.get(slot.l);
            this.scatter(s, job, k, x.items, x.seen);
        });
        // (an item the last round writes too, which is the processor's, says nothing)
        loop.slots.forEach((slot, k) => {
            const where = job.slots[k];
            if (where) lists.get(slot.l).seen[where.steps.reduce((at, step, l) => at + (job.counts[l] - 1) * step, where.base) - 1] = 0;
        });
        return {
            job, lists,
            pushed: loop.pushes.map((x) => ({ x, from: this.itemsOf(x.l).length })),
            sums: this.sumsOf(s, job),
            last: loop.sums.length ? this.lastRound(s, job) : [],
            all: loop.sums.map((x) => { const data = s.data[x.out >> 2]; let sum = 0; for (let i = 0, p = x.out & 3; i < job.total; i++, p += s.stride) sum += Math.abs(data[p]); return sum; }),
            old: loop.sums.map((x) => this.valueNow(s, x.n)),
        };
    }
    /** What the last round adds to the sums. It is the processor's, but its sum has it in it. (Right after draw: everything is still set.) */
    lastRound(s, job) {
        const { loop, program } = s;
        const { gl } = this.card;
        const target = this.card.target(loop.width, loop.targets, job.wide, job.rows);
        gl.uniform1i(program.at.get('total'), job.total + 1);
        gl.uniform1i(program.at.get('first'), job.total);
        gl.viewport(0, 0, 1, 1);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        const round = Array.from({ length: loop.targets }, (_, t) => { const a = new Float32Array(4); gl.readBuffer(target.first + t); gl.readPixels(0, 0, 1, 1, target.format, gl.FLOAT, a); return a; });
        return loop.sums.map((x) => round[x.out >> 2][x.out & 3]);
    }
    valueNow(s, n) { return n[0] === 'g' ? Number(this.vm.globalGet[Number(n.slice(1))]()) : null; }
    compare(s) {
        const { loop, hold } = s;
        s.hold = null;
        let count = 0;
        let bad = 0;
        let moved = false; // the results say something: they have changed, or they are not all the same
        let one = NaN;
        let example = '';
        let wrong = '';
        const see = (a, b, where) => { count++; if (!alike(a, b)) { bad++; example ||= `${where()}: GPU ${a}, CPU ${b}`; } };
        for (const [l, x] of hold.lists) {
            const now = this.itemsOf(l);
            for (let i = 0; i < x.items.length; i++) {
                if (!x.seen[i]) continue;
                if (now[i] !== x.before[i] || (one === one && now[i] !== one)) moved = true;
                one = now[i];
                see(x.items[i], now[i], () => `리스트 ‘${loop.listName(l)}’의 ${i + 1}번째`);
            }
        }
        for (const { x, from } of hold.pushed) {
            const now = this.itemsOf(x.l);
            const data = s.data[x.out >> 2];
            moved = true;
            for (let i = 0, p = x.out & 3; i < hold.job.total; i++, p += s.stride) see(data[p], now[from + i * x.of + x.k], () => `리스트 ‘${loop.listName(x.l)}’에 추가한 ${i + 1}번째`);
        }
        loop.sums.forEach((x, k) => {
            if (hold.old[k] === null) return;
            const real = this.valueNow(s, x.n) - hold.old[k];
            const sum = hold.sums[k] + hold.last[k];
            const slack = Math.max(0.02 * Math.abs(real), 1e-3) + 0.01 * hold.all[k] + (20 * Math.abs(sum)) / hold.job.total;
            if (!(Math.abs(real - sum) <= slack)) wrong = `변수 ‘${loop.nameOf(x.n)}’에 더한 값: GPU ${sum}, CPU ${real}`;
        });
        if ((wrong || (count && bad / count > SOME)) && this.another(s, wrong ? 1 : bad / count)) return;
        if (wrong) { this.off(s, `CPU와 답이 다릅니다 (${wrong})`); return; }
        const share = count ? bad / count : 0;
        s.different = share;
        if (share > TOO_MANY) { this.off(s, `CPU와 답이 다릅니다 (${Math.round(share * 100)}%, ${example})`); return; }
        if (share > SOME) this.note(s, `결과의 ${(share * 100).toFixed(1)}%가 CPU와 다릅니다 (${example})`);
        // (one that gives 0 everywhere shows little: a few more of them)
        s.checks++;
        if (moved || s.checks >= 5 || !count) this.become(s, 'on');
    }

    /* ---- for the page ---- */

    /** { state, text, detail }: for the line under the stage; null when the work has no such function. */
    report() {
        if (!this.loops.length && !this.refused.length) return null;
        const { state } = this;
        const says = { new: '아직 안 돌았음', making: '셰이더 만드는 중', checking: '결과를 견주는 중', on: 'GPU로 돌림', resting: 'CPU가 더 빨라 쉬는 중', off: 'CPU로 돌림' };
        const lines = this.loops.map((s) => {
            const times = [s.card.length ? `GPU ${(middle(s.card) * s.rounds).toFixed(1)} ms` : '', s.cpu.length ? `CPU ${(middle(s.cpu) * s.rounds).toFixed(1)} ms` : ''].filter(Boolean).join(', ');
            return [`${s.loop.name}: ${says[s.state]}${s.why ? ` (${s.why})` : ''}${times ? ` – ${times}` : ''}`, ...s.notes.map((n) => `  · ${n}`)].join('\n');
        });
        for (const r of this.refused) lines.push(`${r.name}: ${r.some ? '' : 'CPU로 돌림: '}${r.why}`);
        return { state, text: state === 2 ? 'WebGL' : state === 1 ? 'WebGL 준비 중' : 'WebGL 안 씀', detail: [this.card.name, ...lines].filter(Boolean).join('\n') };
    }
    dispose() { this.fences = []; this.ahead = false; this.atlas?.dispose(); this.easel?.dispose(); this.atlas = this.easel = null; for (const s of this.loops) { s.state = 'off'; s.data = []; s.hold = null; } }
}
