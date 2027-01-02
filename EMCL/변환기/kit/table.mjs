// 엔트리 AI 키트(만든이: spyoham)의 tools/runner/table.js 에서 옮긴 것: 테이블의 줄들
/** What a cell holds after a value is put into it: a text that reads as a number is that number. */
export function cellValue(v) {
    if (typeof v !== 'string' || Number.isNaN(parseInt(v, 10))) return v;
    const n = Number(v);
    return Number.isNaN(n) ? v : n;
}

/** The rows of a work's file: { key, value } as Entry saves them (a row without a key is left out), or arrays, which are cut or filled up with 0 to the number of columns. */
export function loadRows(data, width) {
    const rows = [];
    for (const row of Array.isArray(data) ? data : []) {
        if (Array.isArray(row)) rows.push(fitted(row, width));
        else if (row && row.key) rows.push((row.value ?? []).map(cellValue));
    }
    return rows;
}
const fitted = (row, width) => Array.from({ length: width }, (_, i) => (i < row.length ? cellValue(row[i]) : 0));
