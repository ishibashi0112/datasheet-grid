// 追加(1.11.0 / 行ごとのエディタ): 列の editorForRow を行ごとに解決する入口(resolveColumnEditor ほか)と、それを通す所
//   (既定のパーサ・確定・開いたときの文字・組み込みの検査・コピーの label・imeDirectInput・検索の対象外・フィルハンドル)を固定します。
import { describe, expect, it } from 'vitest';
import type { GridColumn, GridColumnEditor, GridSelectEditorOption, RowModel } from '../model/gridTypes.unbound';
import { hasRowEditor, mayHaveEditorType, resolveColumnEditor, resolveStaticColumnEditor } from './columnEditor';
import { isUnchangedEditorCommit, parseCommittedValue, resolveCellParser, toEditorStartText } from './editorValues';
import { getInvalidMessage, hasCellValidation } from './validation';
import { formatCellClipboardText } from './selectLabels';
import { canStartImeEdit, resolveImeEditText } from './imeInput';
import { isFindableColumn } from './find';
import { buildFillEdits, type FillRange } from './fillHandle';

type Row = { id: number; kind: 'qty' | 'status' | 'flag' | 'note' | 'day'; value: unknown };

const STATUS: GridSelectEditorOption[] = [
  { value: 'open', label: '受付' },
  { value: 'done', label: '完了' },
];

const EDITORS: Record<Row['kind'], GridColumnEditor<Row> | undefined> = {
  qty: { type: 'number', min: 0, max: 10 },
  status: { type: 'select', options: STATUS, clipboard: 'label' },
  flag: { type: 'checkbox' },
  note: undefined,
  day: { type: 'date' },
};

const column: GridColumn<Row> = {
  key: 'value',
  width: 100,
  editor: { type: 'text' },
  editorForRow: (row) => EDITORS[row.kind],
};

const row = (kind: Row['kind'], value: unknown = null, id = 1): Row => ({ id, kind, value });

describe('resolveColumnEditor', () => {
  it('editorForRow の返した値が editor に勝ち、undefined / null と行が無いときは editor', () => {
    expect(resolveColumnEditor(column, row('qty'))).toEqual({ type: 'number', min: 0, max: 10 });
    expect(resolveColumnEditor(column, row('note'))).toEqual({ type: 'text' });
    expect(resolveColumnEditor(column, undefined)).toEqual({ type: 'text' });
    const nullColumn: GridColumn<Row> = {
      key: 'value',
      width: 100,
      editor: { type: 'date' },
      editorForRow: () => null as unknown as undefined,
    };
    expect(resolveColumnEditor(nullColumn, row('qty'))).toEqual({ type: 'date' });
  });

  it('editorForRow の無い列は editor のまま(関数を呼ばない)', () => {
    const plain: GridColumn<Row> = { key: 'value', width: 100, editor: { type: 'number' } };
    expect(resolveColumnEditor(plain, row('flag'))).toEqual({ type: 'number' });
    expect(resolveColumnEditor({ key: 'value', width: 100 } as GridColumn<Row>, row('flag'))).toBeUndefined();
    expect(resolveStaticColumnEditor(column)).toEqual({ type: 'text' });
  });

  it('hasRowEditor / mayHaveEditorType', () => {
    expect(hasRowEditor(column)).toBe(true);
    expect(hasRowEditor({ editor: { type: 'checkbox' } })).toBe(false);
    expect(mayHaveEditorType(column, 'checkbox')).toBe(true);
    expect(mayHaveEditorType({ editor: { type: 'checkbox' } }, 'checkbox')).toBe(true);
    expect(mayHaveEditorType({ editor: { type: 'text' } }, 'checkbox')).toBe(false);
    expect(mayHaveEditorType({}, 'custom')).toBe(false);
  });
});

describe('行ごとのエディタで決まる値の読み方', () => {
  it('既定のパーサ(貼り付け / 確定)は行のエディタの型で読む', () => {
    const parse = resolveCellParser(column);
    expect(parse('12', row('qty'))).toBe(12);
    expect(parse('完了', row('status'))).toBe('done');
    expect(parse('12', row('note'))).toBe('12');
    expect(parse('2026/12/5', row('day'))).toBe('2026-12-05');
  });

  it('列の parseClipboardValue は行に関係なく勝つ', () => {
    const explicit: GridColumn<Row> = { ...column, parseClipboardValue: (raw) => `[${raw}]` };
    expect(resolveCellParser(explicit)('1', row('qty'))).toBe('[1]');
  });

  it('確定: select の行は値のまま、number の行は数値へ', () => {
    expect(parseCommittedValue(column, 'done', row('status'))).toBe('done');
    expect(parseCommittedValue(column, '3', row('qty'))).toBe(3);
  });

  it('開いたときの文字と「変えていない」の判定も行のエディタで決める', () => {
    expect(toEditorStartText(column, '2026-12-05T10:00', row('day'))).toBe('2026-12-05');
    expect(toEditorStartText(column, 5, row('qty'))).toBe('5');
    // number の行で数値 5 を '5' のまま確定 = 変えていない。
    expect(isUnchangedEditorCommit(column, 5, '5', row('qty'))).toBe(true);
    // text の行では 5 と '5' は別の値。
    expect(isUnchangedEditorCommit(column, 5, '05', row('note'))).toBe(false);
  });

  it('組み込みの検査(number の min / max)は行のエディタで決め、editorForRow の列は検査のある列', () => {
    expect(hasCellValidation(column)).toBe(true);
    expect(getInvalidMessage(column, row('qty', 11), 11)).not.toBeNull();
    expect(getInvalidMessage(column, row('qty', 5), 5)).toBeNull();
    // text の行では 11 は検査しない。
    expect(getInvalidMessage(column, row('note', 11), 11)).toBeNull();
  });

  it("コピーの文字は行のエディタが clipboard: 'label' の select のときだけ label", () => {
    expect(formatCellClipboardText(column, 'done', row('status', 'done'))).toBe('完了');
    expect(formatCellClipboardText(column, 'done', row('note', 'done'))).toBe('done');
  });
});

describe('行ごとのエディタで決まる操作の可否', () => {
  const rows = [row('qty', 1, 1), row('flag', true, 2), row('note', 'a', 3), row('status', 'open', 4)];
  const model: RowModel<Row> = {
    getRowCount: () => rows.length,
    getRow: (index) => rows[index],
    getSourceIndex: (index) => index,
    getRowKey: (index) => rows[index]?.id,
  };
  const ctx = { rowModel: model, columns: [column], readOnly: false, canEditCell: undefined };

  it('imeDirectInput: text / number の行だけ打ち始められ、number の行は確定した文字を半角の数値へ', () => {
    expect(canStartImeEdit(ctx, { row: 0, col: 0 })).toBe(true);
    expect(canStartImeEdit(ctx, { row: 1, col: 0 })).toBe(false);
    expect(canStartImeEdit(ctx, { row: 2, col: 0 })).toBe(true);
    expect(canStartImeEdit(ctx, { row: 3, col: 0 })).toBe(false);
    expect(resolveImeEditText([column], { row: 0, col: 0 }, '12', model)).toBe('12');
    expect(resolveImeEditText([column], { row: 2, col: 0 }, '12', model)).toBe('12');
  });

  it('検索の対象外はチェックボックスの行だけ', () => {
    expect(isFindableColumn(column, true, rows[0])).toBe(true);
    expect(isFindableColumn(column, true, rows[1])).toBe(false);
    expect(isFindableColumn(column, true, rows[2])).toBe(true);
  });

  it('フィルハンドル: 元の範囲の最後の行が select なら既定はコピー(連続データにしない)', () => {
    const fillRows = [row('status', 'v1', 1), row('status', 'v2', 2), row('note', null, 3), row('note', null, 4)];
    const fillModel: RowModel<Row> = {
      getRowCount: () => fillRows.length,
      getRow: (index) => fillRows[index],
      getSourceIndex: (index) => index,
      getRowKey: (index) => index,
    };
    const range = (startRow: number, endRow: number): FillRange => ({ startRow, endRow, startCol: 0, endCol: 0 });
    const result = buildFillEdits({
      rowModel: fillModel,
      columns: [column],
      source: range(0, 1),
      target: { direction: 'down', range: range(2, 3) },
      request: 'auto',
      canWriteCell: () => true,
    });
    expect(result.kind).toBe('copy');
    expect(result.edits.map((edit) => edit.value)).toEqual(['v1', 'v2']);
    // 最後の行が text なら連続データ(v3, v4)。
    fillRows[1] = row('note', 'v2', 2);
    const series = buildFillEdits({
      rowModel: fillModel,
      columns: [column],
      source: range(0, 1),
      target: { direction: 'down', range: range(2, 3) },
      request: 'auto',
      canWriteCell: () => true,
    });
    expect(series.edits.map((edit) => edit.value)).toEqual(['v3', 'v4']);
  });
});