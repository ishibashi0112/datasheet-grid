// 1.11.0 で足したエディタの型。正しい書き方が通り、間違いが型エラーになることを確かめます(`exactOptionalPropertyTypes` でも)。
//   行ごとのエディタ(列の editorForRow)・時刻 / 日時 / カレンダーの日付のエディタ・複数選択。
import { SpreadsheetGrid } from '@ishibashi0112/spreadsheet-grid';
import { createSpreadsheetGrid, dateTimeEditorsFeature, multiSelectFeature } from '@ishibashi0112/spreadsheet-grid/lite';
import type { GridColumn, GridColumnEditor } from '@ishibashi0112/spreadsheet-grid';
import { assertType, type Equal } from './expect.js';

type Item = { id: number; kind: 'qty' | 'status' | 'flag' | 'note'; value: unknown };

const EDITORS: Record<Item['kind'], GridColumnEditor<Item> | undefined> = {
  qty: { type: 'number', min: 0 },
  status: { type: 'select', options: [{ value: 'open', label: '受付' }] },
  flag: { type: 'checkbox' },
  note: undefined,
};

export const columns: GridColumn<Item>[] = [
  // 行ごとにエディタを変える(undefined の行は editor)
  {
    key: 'value',
    title: '値',
    width: 120,
    editor: { type: 'text' },
    editorForRow: (row) => {
      assertType<Equal<typeof row, Item>>();
      return EDITORS[row.kind];
    },
  },
  // editor を書かずに editorForRow だけでもよい・undefined も渡せる
  { key: 'kind', title: '種類', width: 80, editorForRow: () => undefined },
  { key: 'id', title: 'ID', width: 60, editorForRow: undefined },
];

// editor の型は 1.10 と同じ(関数を含まない)ので、editor?.type をそのまま読める
export const types = columns.map((column) => column.editor?.type);
assertType<Equal<(typeof types)[number], GridColumnEditor<Item>['type'] | undefined>>();

export const badColumns: GridColumn<Item>[] = [
  // @ts-expect-error editorForRow はエディタを返す
  { key: 'value', title: '値', width: 120, editorForRow: () => 'number' },
  // @ts-expect-error editor は関数を受けない(行ごとは editorForRow)
  { key: 'value', title: '値', width: 120, editor: () => ({ type: 'number' }) },
];

export const grid = <SpreadsheetGrid<Item> rows={[]} columns={columns} rowKeyGetter={(row) => row.id} />;

// 時刻・日時・カレンダーの日付のエディタ(1.11.0)
type Shift = { id: number; day: string | null; start: string | null; at: string | null };
export const dateTimeColumns: GridColumn<Shift>[] = [
  { key: 'day', title: '日付', width: 120, editor: { type: 'date', picker: 'calendar', strict: true } },
  { key: 'day', title: '日付', width: 120, editor: { type: 'date', picker: 'native' } },
  { key: 'start', title: '始業', width: 90, editor: { type: 'time', step: 30, picker: 'list', strict: true } },
  { key: 'at', title: '確認', width: 160, editor: { type: 'datetime', defaultTime: '09:00', timeInput: true, step: 15, strict: true } },
  // exactOptionalPropertyTypes でも undefined を渡せる
  { key: 'at', title: '確認', width: 160, editor: { type: 'datetime', defaultTime: undefined, timeInput: undefined, step: undefined } },
];
export const badDateTimeColumns: GridColumn<Shift>[] = [
  // @ts-expect-error date の picker は 'native' か 'calendar'
  { key: 'day', title: '日付', width: 120, editor: { type: 'date', picker: 'list' } },
  // @ts-expect-error time の picker は 'list' だけ
  { key: 'start', title: '始業', width: 90, editor: { type: 'time', picker: 'calendar' } },
  // @ts-expect-error timeInput は datetime だけ
  { key: 'start', title: '始業', width: 90, editor: { type: 'time', timeInput: true } },
  // @ts-expect-error step は分の数
  { key: 'at', title: '確認', width: 160, editor: { type: 'datetime', step: '15' } },
];
export const DateTimeGrid = createSpreadsheetGrid({ features: { dateTimeEditors: dateTimeEditorsFeature } });
export const dateTimeGrid = <DateTimeGrid rows={[] as Shift[]} columns={dateTimeColumns} />;

// 複数選択(1.11.0)
type Member = { id: number; skills: string[] | null };
const SKILLS = [
  { value: 'ts', label: 'TypeScript' },
  { value: 'go', label: 'Go', description: 'サーバー' },
];
export const multiColumns: GridColumn<Member>[] = [
  { key: 'skills', title: 'スキル', width: 200, editor: { type: 'select', multiple: true, options: SKILLS } },
  { key: 'skills', title: 'スキル', width: 200, editor: { type: 'select', multiple: true, search: true, options: [] } },
  // exactOptionalPropertyTypes でも undefined を渡せる
  { key: 'skills', title: 'スキル', width: 200, editor: { type: 'select', multiple: undefined, options: SKILLS } },
];
export const badMultiColumns: GridColumn<Member>[] = [
  // @ts-expect-error multiple は boolean
  { key: 'skills', title: 'スキル', width: 200, editor: { type: 'select', multiple: 'yes', options: SKILLS } },
  // @ts-expect-error multiple は select だけ
  { key: 'skills', title: 'スキル', width: 200, editor: { type: 'text', multiple: true } },
];
export const MultiGrid = createSpreadsheetGrid({ features: { multiSelect: multiSelectFeature } });
export const multiGrid = <MultiGrid rows={[] as Member[]} columns={multiColumns} localeText={{ multiSelectSeparator: ' / ' }} />;