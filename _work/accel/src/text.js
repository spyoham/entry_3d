/**
 * Text boxes: measuring and painting them the way Entry's stage does.
 *
 * Entry draws a text box with its middle on the entity's position. Without line breaks the box
 * is as wide as its longest line and (font size + 2) high per line. With line breaks the box keeps
 * the size the work gave it and the text wraps inside.
 */

export const FALLBACK_FONTS = '"Nanum Gothic", "NanumGothic", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';

let measureContext = null;
function context() {
    if (!measureContext) {
        const canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(4, 4) : document.createElement('canvas');
        measureContext = canvas.getContext('2d');
    }
    return measureContext;
}

export function fontOf(e, scale = 1) {
    const family = /^[\w -]+$/.test(e.fontFamily) ? `"${e.fontFamily}", ` : '';
    return `${e.fontItalic ? 'italic ' : ''}${e.fontBold ? 'bold ' : ''}${e.fontSize * scale}px ${family}${FALLBACK_FONTS}`;
}

/** Lines longer than this are measured and painted without their long runs of blanks (see `pieces`). */
const LONG_LINE = 64;

/**
 * A long line as pieces: [[text, x], ...] and the width of the whole line. Runs of eight or more
 * of one blank character (the empty parts of a picture's row, made of em spaces) are left out and
 * only counted: a blank has the same width wherever it stands, and thousands of them cost as much
 * to shape as visible glyphs do.
 */
const BLANK_RUN = /(\s)\1{7,}/g;
function pieces(ctx, line) {
    const out = [];
    let x = 0;
    let from = 0;
    BLANK_RUN.lastIndex = 0;
    for (let m; (m = BLANK_RUN.exec(line)); ) {
        if (m.index > from) { const part = line.slice(from, m.index); out.push([part, x]); x += ctx.measureText(part).width; }
        x += m[0].length * ctx.measureText(m[1]).width;
        from = m.index + m[0].length;
    }
    if (from === 0) return null; // no long blank run: the line as it is
    if (from < line.length) { const part = line.slice(from); out.push([part, x]); x += ctx.measureText(part).width; }
    return { parts: out, width: x };
}

function longWidth(ctx, line) {
    const p = pieces(ctx, line);
    return p ? p.width : ctx.measureText(line).width;
}

/** Paints one line; a long one piece by piece (see `pieces`), the same pixels for a fraction of the time. */
function paintLine(ctx, line, x, y) {
    const p = line.length > LONG_LINE ? pieces(ctx, line) : null;
    if (!p) { ctx.fillText(line, x, y); return; }
    const align = ctx.textAlign;
    const left = align === 'left' ? x : align === 'right' ? x - p.width : x - p.width / 2;
    ctx.textAlign = 'left';
    for (const [part, dx] of p.parts) ctx.fillText(part, left + dx, y);
    ctx.textAlign = align;
}

/** Lines of a text box: hard lines, and wrapped ones when the box breaks lines. */
export function linesOf(e, ctx = context()) {
    const hard = String(e.text).split(/\r\n|\r|\n/);
    if (!e.lineBreak) return hard;
    const limit = Math.ceil(e.width);
    ctx.font = fontOf(e);
    const out = [];
    // A picture written as text has hundreds of long lines and many of them are the same (blank) line.
    let seen = null;
    for (const line of hard) {
        if (line.length > LONG_LINE) {
            seen ??= new Map();
            let fits = seen.get(line);
            if (fits === undefined) seen.set(line, fits = longWidth(ctx, line) <= limit);
            if (fits) { out.push(line); continue; }
        } else if (ctx.measureText(line).width <= limit) { out.push(line); continue; }
        // by words first, by letters when one word is wider than the box
        const words = line.split(/(\s)/);
        let current = '';
        const pushLong = (word) => {
            let part = '';
            for (const ch of word) {
                if (part && ctx.measureText(part + ch).width > limit) { out.push(part); part = ch; }
                else part += ch;
            }
            return part;
        };
        for (let i = 0; i < words.length; i++) {
            const word = words[i];
            if (word === '') continue;
            if (ctx.measureText(current + word).width <= limit) { current += word; continue; }
            if (current) out.push(current);
            current = ctx.measureText(word).width > limit ? pushLong(word) : /^\s$/.test(word) ? '' : word;
        }
        out.push(current);
    }
    return out;
}

/** Sets the size of a text box that does not break lines (the runtime's `host.measureText`). */
export function measureTextBox(e) {
    if (e.type !== 'textBox') return;
    const ctx = context();
    const lineHeight = e.fontSize + 2;
    if (e.lineBreak) return;
    ctx.font = fontOf(e);
    const lines = String(e.text).split(/\r\n|\r|\n/);
    let width = 0;
    for (const line of lines) width = Math.max(width, ctx.measureText(line).width);
    e.width = width;
    e.height = lineHeight * lines.length;
}

/** Where the box sits relative to the entity's position: [left, top] in stage units (y down). */
export function boxOrigin(e) {
    if (e.lineBreak || e.textAlign === 0) return [e.width / 2, e.height / 2];
    return e.textAlign === 1 ? [0, e.height / 2] : [e.width, e.height / 2];
}

/**
 * Paints a text box into `canvas` at `scale` pixels per stage unit.
 * The canvas is sized to the box plus `pad` units on every side (text may hang over the box).
 * Returns { width, height, pad } in stage units.
 */
export function paintTextBox(canvas, e, scale) {
    const lineHeight = e.fontSize + 2;
    const lines = linesOf(e);
    const pad = Math.ceil(e.fontSize * 0.35) + 2;
    const boxW = Math.max(e.width, 1);
    const boxH = Math.max(e.height, 1);
    // text of a box without line breaks can run below the box when it has several lines
    const textH = e.lineBreak ? boxH : Math.max(boxH, lineHeight * lines.length);
    const w = boxW + pad * 2;
    const h = textH + pad * 2 + (e.lineBreak ? 0 : (lines.length - 1) * lineHeight / 2);
    canvas.width = Math.max(1, Math.ceil(w * scale));
    canvas.height = Math.max(1, Math.ceil(h * scale));
    const ctx = canvas.getContext('2d');
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const bg = String(e.bgColor ?? '');
    if (bg[0] === '#') {
        ctx.fillStyle = bg;
        ctx.fillRect(pad, pad, boxW, boxH);
    }
    ctx.font = fontOf(e);
    ctx.fillStyle = e.colour || '#000000';
    ctx.textBaseline = 'middle';
    let anchorX;
    let firstY;
    if (e.lineBreak) {
        ctx.textAlign = e.textAlign === 1 ? 'left' : e.textAlign === 2 ? 'right' : 'center';
        anchorX = pad + (e.textAlign === 1 ? 0 : e.textAlign === 2 ? boxW : boxW / 2);
        firstY = pad + lineHeight / 2 + 5;
    } else {
        // The entity's position is the middle of the first line; the box is centred on it.
        ctx.textAlign = e.textAlign === 1 ? 'left' : e.textAlign === 2 ? 'right' : 'center';
        anchorX = pad + (e.textAlign === 1 ? 0 : e.textAlign === 2 ? boxW : boxW / 2);
        firstY = pad + boxH / 2;
    }
    for (let i = 0; i < lines.length; i++) {
        const y = firstY + i * lineHeight;
        if (e.lineBreak && y - lineHeight / 2 > pad + boxH) break;
        paintLine(ctx, lines[i], anchorX, y);
        if (e.underLine || e.strike) {
            const width = ctx.measureText(lines[i]).width;
            const left = ctx.textAlign === 'left' ? anchorX : ctx.textAlign === 'right' ? anchorX - width : anchorX - width / 2;
            const thick = Math.max(1, e.fontSize / 16);
            if (e.underLine) ctx.fillRect(left, y + e.fontSize * 0.5, width, thick);
            if (e.strike) ctx.fillRect(left, y - thick / 2, width, thick);
        }
    }
    return { width: w, height: h, pad };
}
