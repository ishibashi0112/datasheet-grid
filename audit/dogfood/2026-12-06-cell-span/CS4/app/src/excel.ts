import ExcelJS from 'exceljs';
import type { GridExportData } from '@ishibashi0112/spreadsheet-grid';

// ガイド「エクスポート」の「結合したセルを含める」の書き方そのまま
export async function buildXlsx(data: GridExportData): Promise<ArrayBuffer> {
  const { columns, rows, cellSpans } = data;
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Sheet1');
  ws.addRow(columns.map((c) => c.title)); // 1 行目は見出し
  for (const r of rows) ws.addRow(r.map((cell) => cell.value));
  for (const span of cellSpans ?? []) {
    // ExcelJS の行と列は 1 から。見出しの 1 行のぶん、データの行は + 2
    ws.mergeCells(span.row + 2, span.col + 1, span.row + span.rowSpan + 1, span.col + span.colSpan);
  }
  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
