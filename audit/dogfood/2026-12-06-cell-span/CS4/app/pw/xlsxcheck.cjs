// xlsx を ExcelJS で読み直して、結合と値を調べる
const ExcelJS = require('../node_modules/exceljs');
async function readXlsx(base64) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(Buffer.from(base64, 'base64'));
  const ws = wb.worksheets[0];
  const merges = (ws.model.merges || []).slice().sort();
  const values = [];
  ws.eachRow({ includeEmpty: true }, (row, n) => { values[n - 1] = row.values.slice(1).map((v) => (v && typeof v === 'object' && 'result' in v ? v.result : v)); });
  return { merges, values, rowCount: ws.rowCount, colCount: ws.columnCount };
}
const colLetter = (n) => { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
// 期待する結合を、行のデータとこのアプリの規則から自分で求める
function expectedSpans(columns, rowKeys, rowsById, { colSpanSubtotal = 4 } = {}) {
  const spans = [];
  const ci = (k) => columns.findIndex((c) => c.key === k);
  const rows = rowKeys.map((k) => rowsById[k]);
  const vert = (key, same) => {
    const c = ci(key);
    if (c < 0) return;
    let start = 0;
    for (let i = 1; i <= rows.length; i++) {
      const a = rows[i - 1], b = rows[i];
      const joined = b && a[key] !== '' && a[key] != null && same(a, b);
      if (!joined) { if (i - start > 1) spans.push({ row: start, col: c, rowSpan: i - start, colSpan: 1 }); start = i; }
    }
  };
  vert('invoiceNo', (a, b) => a.invoiceNo === b.invoiceNo);
  vert('customer', (a, b) => a.invoiceNo === b.invoiceNo && a.customer === b.customer);
  const ic = ci('itemCode');
  if (ic >= 0) rows.forEach((r, i) => { if (r.kind === 'subtotal') { const n = Math.min(colSpanSubtotal, columns.length - ic); if (n > 1) spans.push({ row: i, col: ic, rowSpan: 1, colSpan: n }); } });
  return spans;
}
const key = (s) => `${s.row},${s.col},${s.rowSpan},${s.colSpan}`;
function compareSpans(actual, expected) {
  const a = new Set(actual.map(key)), e = new Set(expected.map(key));
  return { missing: [...e].filter((x) => !a.has(x)), extra: [...a].filter((x) => !e.has(x)) };
}
function spansToRanges(spans) {
  return spans.map((s) => `${colLetter(s.col + 1)}${s.row + 2}:${colLetter(s.col + s.colSpan)}${s.row + s.rowSpan + 1}`).sort();
}
module.exports = { readXlsx, expectedSpans, compareSpans, spansToRanges, colLetter };
