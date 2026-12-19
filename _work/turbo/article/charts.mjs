// The charts of the write-up, as SVG strings. Colours come from CSS variables of the page (light and dark),
// text never wears a series colour, every mark has a <title> for hover.
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const fmt = (v) => {
    if (v == null || Number.isNaN(v)) return '–';
    const a = Math.abs(v);
    if (a === 0) return '0';
    if (a < 0.1) return v.toFixed(3).replace(/0$/, '');
    if (a < 10) return v.toFixed(2);
    if (a < 100) return v.toFixed(1);
    return Math.round(v).toLocaleString('en-US');
};
export const times = (r) => (r >= 100 ? Math.round(r).toLocaleString('en-US') : r >= 10 ? r.toFixed(0) : r.toFixed(1)) + '배';
const logScale = ([lo, hi], [x0, x1]) => (v) => x0 + (Math.log10(v) - Math.log10(lo)) / (Math.log10(hi) - Math.log10(lo)) * (x1 - x0);
const decades = ([lo, hi]) => { const out = []; for (let e = Math.ceil(Math.log10(lo) - 1e-9); e <= Math.floor(Math.log10(hi) + 1e-9); e++) out.push(10 ** e); return out; };
const tickText = (v) => (v >= 1 ? v.toLocaleString('en-US') : String(+v.toPrecision(1)));
const svg = (w, h, body, label) => `<svg class="chart" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(label)}">${body}</svg>`;

// Two values a row on a log axis, joined by a line; the ratio is written at the right.
// groups: [{ title, rows: [{ label, now, next }] }]; nowCls: the series class of the "now" dot (another one when
// the thing compared with is another thing than in the figure before)
export function dumbbell({ groups, domain, unit, label, labelW = 300, ratioW = 78, width = 760, nowName = '지금 엔진', nextName = '새 엔진', ref = null, nowCls = 's2' }) {
    const x0 = labelW + 12, x1 = width - ratioW - 14;
    const X = logScale(domain, [x0, x1]);
    const rowH = 24, groupH = 30, top = 34;
    let y = top, body = '';
    const ticks = decades(domain);
    const rowsOut = [];
    for (const g of groups) {
        if (g.title) { rowsOut.push(`<text class="t grp" x="0" y="${y + 20}">${esc(g.title)}</text>`); y += groupH; }
        for (const r of g.rows) {
            const cy = y + rowH / 2;
            const a = X(Math.max(r.now, domain[0])), b = X(Math.max(r.next, domain[0]));
            const ratio = r.ratio ?? r.now / r.next;      // a row may bring its own (say the lowest of several runs)
            const same = ratio < 1.15 && ratio > 0.87;
            rowsOut.push(`<g><title>${esc(r.label)}: ${nowName} ${fmt(r.now)} ${unit} → ${nextName} ${fmt(r.next)} ${unit}</title>
<rect x="0" y="${y}" width="${width}" height="${rowH}" fill="transparent"/>
<text class="t lab" x="${labelW}" y="${cy + 4.5}" text-anchor="end">${esc(r.label)}</text>
<line class="link" x1="${Math.min(a, b).toFixed(1)}" x2="${Math.max(a, b).toFixed(1)}" y1="${cy}" y2="${cy}"/>
<circle class="${nowCls} ring" cx="${a.toFixed(1)}" cy="${cy}" r="5.5"/><circle class="s1 ring" cx="${b.toFixed(1)}" cy="${cy}" r="5.5"/>
<text class="t num" x="${width}" y="${cy + 4.5}" text-anchor="end">${same ? '<tspan class="t2">거의 같음</tspan>' : ratio >= 1 ? times(ratio) : '<tspan class="warn">' + times(1 / ratio) + ' 느림</tspan>'}</text></g>`);
            y += rowH;
        }
        y += 6;
    }
    const h = y + 6;
    for (const t of ticks) body += `<line class="grid" x1="${X(t).toFixed(1)}" x2="${X(t).toFixed(1)}" y1="${top - 6}" y2="${h - 8}"/><text class="t2 tick" x="${X(t).toFixed(1)}" y="${top - 12}" text-anchor="middle">${tickText(t)}</text>`;
    if (ref) body += `<line class="mark" x1="${X(ref.v).toFixed(1)}" x2="${X(ref.v).toFixed(1)}" y1="${top - 2}" y2="${h + 4}"/><text class="t tick halo" x="${X(ref.v).toFixed(1)}" y="${h + 18}" text-anchor="middle">${esc(ref.label)}</text>`;
    body += `<text class="t2 tick" x="${Math.min(x0 - 8, X(ticks[0]) - 24).toFixed(1)}" y="${top - 12}" text-anchor="end">${esc(unit)}</text><text class="t2 tick" x="${width}" y="${top - 12}" text-anchor="end">빨라진 배수</text>`;
    return svg(width, h + (ref ? 24 : 0), body + rowsOut.join(''), label);
}

// rows x stages: each cell is the number with a thin bar scaled to the row's largest value
export function stageTable({ cols, rows, unit, label, labelW = 226, width = 760 }) {
    const colW = (width - labelW) / cols.length, top = 50, rowH = 44;
    let body = '';
    cols.forEach((c, i) => {
        const cx = labelW + i * colW + 8;
        body += `<text class="t colh" x="${cx}" y="18">${esc(c.label)}</text><text class="t2 tick" x="${cx}" y="35">${esc(c.sub || '')}</text>`;
    });
    body += `<line class="axis" x1="0" x2="${width}" y1="${top - 6}" y2="${top - 6}"/>`;
    rows.forEach((r, k) => {
        const y = top + k * rowH, max = Math.max(...r.values);
        body += `<text class="t lab" x="0" y="${y + 20}">${esc(r.label)}</text>${r.sub ? `<text class="t2 tick" x="0" y="${y + 35}">${esc(r.sub)}</text>` : ''}`;
        r.values.forEach((v, i) => {
            const cx = labelW + i * colW + 8, w = Math.max(2, v / max * (colW - 22));
            const drop = i > 0 && r.values[i - 1] / v >= 1.5;
            body += `<g><title>${esc(r.label)} · ${esc(cols[i].label)}: ${fmt(v)} ${unit}</title><rect x="${cx - 8}" y="${y}" width="${colW}" height="${rowH}" fill="transparent"/>
<text class="t num${drop ? ' strong' : ''}" x="${cx}" y="${y + 18}">${fmt(v)}</text>
<path class="s1" d="M${cx},${y + 25}h${(w - 3).toFixed(1)}a3,3 0 0 1 3,3v2a3,3 0 0 1 -3,3h-${(w - 3).toFixed(1)}z"/></g>`;
        });
        body += `<line class="grid" x1="0" x2="${width}" y1="${y + rowH - 2}" y2="${y + rowH - 2}"/>`;
    });
    return svg(width, top + rows.length * rowH + 4, body, label);
}

// one dot a row on a log axis, the value written beside it; several panels share the row labels
// panels: [{ title, values: [number | [lo, hi] | null] }], rows: [{ label, sub, cls }]
export function dotPanels({ rows, panels, domain, unit, label, labelW = 232, width = 760 }) {
    const gap = 26, pw = (width - labelW - gap * (panels.length - 1)) / panels.length, top = 62, rowH = 40;
    let body = '';
    const h = top + rows.length * rowH + 8;
    rows.forEach((r, k) => {
        const y = top + k * rowH;
        body += `<text class="t lab" x="0" y="${y + 18}">${esc(r.label)}</text>${r.sub ? `<text class="t2 tick" x="0" y="${y + 33}">${esc(r.sub)}</text>` : ''}<line class="grid" x1="0" x2="${width}" y1="${y + rowH - 1}" y2="${y + rowH - 1}"/>`;
    });
    panels.forEach((p, i) => {
        const x0 = labelW + i * (pw + gap) + 6, x1 = x0 + pw - 74;
        const X = logScale(domain, [x0, x1]);
        body += `<text class="t colh" x="${x0 - 6}" y="16">${esc(p.title)}</text>`;
        for (const t of decades(domain)) body += `<line class="grid" x1="${X(t).toFixed(1)}" x2="${X(t).toFixed(1)}" y1="${top - 8}" y2="${h - 10}"/><text class="t2 tick" x="${X(t).toFixed(1)}" y="${top - 14}" text-anchor="middle">${tickText(t)}</text>`;
        p.values.forEach((v, k) => {
            if (v == null) return;
            const y = top + k * rowH + rowH / 2 - 1, lo = Array.isArray(v) ? v[0] : v, hi = Array.isArray(v) ? v[1] : v, mid = Math.sqrt(lo * hi);
            const show = (n) => (Number.isInteger(n) ? String(n) : fmt(n));
            // the two ends of a range with the same number of decimals (4.9~5.0, not 4.90~5)
            const dec = (n) => (String(n).split('.')[1] ?? '').length, d = Array.isArray(v) ? Math.max(dec(lo), dec(hi)) : 0;
            const text = Array.isArray(v) ? (d && d <= 3 ? `${lo.toFixed(d)}~${hi.toFixed(d)}` : `${show(lo)}~${show(hi)}`) : show(v);
            body += `<g><title>${esc(rows[k].label)} · ${esc(p.title)}: ${text} ${unit}</title><rect x="${x0 - 6}" y="${y - rowH / 2}" width="${pw}" height="${rowH}" fill="transparent"/>
<line class="stem" x1="${x0}" x2="${X(mid).toFixed(1)}" y1="${y}" y2="${y}"/><circle class="${rows[k].cls || 's1'} ring" cx="${X(mid).toFixed(1)}" cy="${y}" r="6"/>
<text class="t num" x="${(X(mid) + 11).toFixed(1)}" y="${y + 4.5}">${text}</text></g>`;
        });
    });
    return svg(width, h, body, label);
}

// horizontal bars from zero, one or two a row (linear axis)
// rows: [{ label, sub, bars: [{ v, cls, text }] }]
export function hbars({ rows, max, unit, label, labelW = 250, width = 760, barH = 16 }) {
    const x0 = labelW + 10, x1 = width - 96, top = 8;
    const m = max || Math.max(...rows.flatMap(r => r.bars.map(b => b.v)));
    let y = top, body = '';
    for (const r of rows) {
        const hh = r.bars.length * (barH + 2) + 14;
        body += `<text class="t lab" x="${labelW}" y="${y + 13 + (r.sub ? 0 : (r.bars.length - 1) * (barH + 2) / 2)}" text-anchor="end">${esc(r.label)}</text>${r.sub ? `<text class="t2 tick" x="${labelW}" y="${y + 29}" text-anchor="end">${esc(r.sub)}</text>` : ''}`;
        r.bars.forEach((b, i) => {
            const by = y + i * (barH + 2), w = Math.max(2, b.v / m * (x1 - x0));
            body += `<g><title>${esc(r.label)}${b.name ? ' · ' + esc(b.name) : ''}: ${fmt(b.v)} ${unit}</title><path class="${b.cls}" d="M${x0},${by}h${Math.max(0, w - 4).toFixed(1)}a4,4 0 0 1 4,4v${barH - 8}a4,4 0 0 1 -4,4h-${Math.max(0, w - 4).toFixed(1)}z"/>
<text class="t num" x="${(x0 + w + 7).toFixed(1)}" y="${by + barH - 3.5}">${esc(b.text ?? fmt(b.v))}</text></g>`;
        });
        y += hh;
    }
    body += `<line class="axis" x1="${x0}" x2="${x0}" y1="${top - 4}" y2="${y - 8}"/>`;
    return svg(width, y, body, label);
}

// the December pull requests on a day axis: one bar from opened to merged, markers for other dates
export function prTimeline({ start, end, prs, marks, label, width = 760 }) {
    const day = 86400000, t0 = Date.parse(start), t1 = Date.parse(end);
    const x0 = 18, x1 = width - 22;
    const X = (iso) => x0 + (Date.parse(iso) - t0) / (t1 - t0) * (x1 - x0);
    const top = 52, rowH = 46, h = top + prs.length * rowH + 30;
    let body = '';
    for (let t = t0; t <= t1; t += day) {
        const d = new Date(t + 9 * 3600000), dd = d.getUTCDate(), wd = d.getUTCDay();
        const x = x0 + (t - t0) / (t1 - t0) * (x1 - x0);
        if (wd === 1) body += `<line class="grid" x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${top - 8}" y2="${h - 24}"/><text class="t2 tick" x="${x.toFixed(1)}" y="${h - 8}" text-anchor="middle">${d.getUTCMonth() + 1}/${dd}</text>`;
    }
    for (const m of marks) {
        const x = X(m.at);
        body += `<line class="mark" x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${top - 20}" y2="${h - 24}"/><text class="t tick halo" x="${(x + (m.anchor === 'end' ? -5 : 5)).toFixed(1)}" y="${m.dy ? top - 26 + m.dy : top - 26}" text-anchor="${m.anchor || 'start'}">${esc(m.label)}</text>`;
    }
    prs.forEach((p, k) => {
        const y = top + k * rowH, a = X(p.opened), b = Math.max(X(p.merged), a + 8);
        const tx = p.side === 'left' ? a - 8 : b + 8, anchor = p.side === 'left' ? 'end' : 'start';
        body += `<g><title>#${p.n} ${esc(p.title)}: ${p.opened.slice(0, 10)} 열림 → ${p.merged.slice(0, 10)} 합쳐짐</title>
<path class="${p.cls || 's1'}" d="M${a.toFixed(1)},${y + 6}h${(b - a - 4).toFixed(1)}a4,4 0 0 1 4,4v8a4,4 0 0 1 -4,4h-${(b - a - 4).toFixed(1)}a4,4 0 0 1 -4,-4v-8a4,4 0 0 1 4,-4z"/>
<text class="t lab strong halo" x="${tx.toFixed(1)}" y="${y + 13}" text-anchor="${anchor}">#${p.n} ${esc(p.title)}</text>
<text class="t2 tick halo" x="${tx.toFixed(1)}" y="${y + 30}" text-anchor="${anchor}">${esc(p.note)}</text></g>`;
    });
    return svg(width, h, body, label);
}

// release dates on a month axis, with the gap in days written between them and a shaded guess for the next one
export function cadence({ start, end, releases, guess, label, width = 760 }) {
    const t0 = Date.parse(start), t1 = Date.parse(end), x0 = 22, x1 = width - 16;
    const X = (iso) => x0 + (Date.parse(iso) - t0) / (t1 - t0) * (x1 - x0);
    const y = 74, h = 140;
    let body = `<line class="axis" x1="${x0}" x2="${x1}" y1="${y}" y2="${y}"/>`;
    const d = new Date(t0);
    for (;;) {
        const iso = d.toISOString();
        if (Date.parse(iso) > t1) break;
        const x = X(iso);
        body += `<line class="axis" x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${y}" y2="${y + 5}"/><text class="t2 tick" x="${x.toFixed(1)}" y="${y + 20}" text-anchor="middle">${d.getUTCMonth() + 1}월</text>${d.getUTCMonth() === 0 || Date.parse(iso) === t0 ? `<text class="t tick" x="${x.toFixed(1)}" y="${y + 37}" text-anchor="middle">${d.getUTCFullYear()}년</text>` : ''}`;
        d.setUTCMonth(d.getUTCMonth() + 1);
    }
    if (guess) {
        const a = X(guess.from), b = X(guess.to);
        body += `<rect class="guess" x="${a.toFixed(1)}" y="${y - 30}" width="${(b - a).toFixed(1)}" height="30" rx="3"/><text class="t tick" x="${b.toFixed(1)}" y="${y - 38}" text-anchor="end">${esc(guess.label)}</text>`;
    }
    releases.forEach((r, i) => {
        const x = X(r.at);
        body += `<g><title>${esc(r.at.slice(0, 10))} ${esc(r.tag || '')}</title><circle class="${r.cls || 's1'} ring" cx="${x.toFixed(1)}" cy="${y}" r="6"/><text class="t tick" x="${x.toFixed(1)}" y="${y - 14}" text-anchor="middle">${esc(r.label)}</text></g>`;
        if (i > 0 && r.gap) { const px = X(releases[i - 1].at); body += `<text class="t2 tick" x="${((px + x) / 2).toFixed(1)}" y="${y + 58}" text-anchor="middle">${r.gap}일</text>`; }
    });
    return svg(width, h, body, label);
}
