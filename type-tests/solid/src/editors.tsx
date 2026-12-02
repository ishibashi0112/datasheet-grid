// 1.11.0 で足したエディタの Solid 版の型。React 版と同じ定義が通り、間違いが型エラーになることを確かめます。
//   行ごとのエディタ(列の editorForRow)・時刻 / 日時 / カレンダーの日付のエディタ・複数選択。
import { SpreadsheetGrid, createSpreadsheetGrid, dateTimeEditorsFeature, multiSelectFeature } from '@ishibashi0112/spreadsheet-grid-solid';
import type { GridColumn, GridColumnEditor } from '@ishibashi0112/spreadsheet-grid-solid';
import { assertType, type Equal } from './expect.js';

type Item = { id: number; kind: 'qty' | 'flag' | 'note'; value: unknown };

const EDITORS: Record<Item['kind'], GridColumnEditor<Item> | undefined> = {
  qty: { type: 'number', min: 0 },
  flag: { type: 'checkbox' },
  note: undefined,
};

export const columns: GridColumn<Item>[] = [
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
  { key: 'id', title: 'ID', width: 60, editorForRow: undefined },
];
// @ts-expect-error editorForRow はエディタを返す
export const bad: GridColumn<Item> = { key: 'value', title: '値', width: 120, editorForRow: () => 'number' };

export const grid = (rows: Item[]) => <SpreadsheetGrid<Item> rows={rows} columns={columns} />;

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
export const dateTimeGrid = (rows: Shift[]) => <DateTimeGrid rows={rows} columns={dateTimeColumns} />;

// 複数選択(1.11.0)
type Member = { id: number; skills: string[] | null };
const SKILLS = [
  { value: 'ts', label: 'TypeScript' },
  { value: 'go', label: 'Go', description: 'サーバー' },
];
export const multiColumns: GridColumn<Member>[] = [
  { key: 'skills', title: 'スキル', width: 200, editor: { type: 'select', multiple: true, options: SKILLS } },
  { key: 'skills', title: 'スキル', width: 200, editor: { type: 'select', multiple: undefined, search: true, options: SKILLS } },
];
// @ts-expect-error multiple は boolean
export const badMulti: GridColumn<Member> = { key: 'skills', title: 'スキル', width: 200, editor: { type: 'select', multiple: 'yes', options: SKILLS } };
export const MultiGrid = createSpreadsheetGrid({ features: { multiSelect: multiSelectFeature } });
export const multiGrid = (rows: Member[]) => <MultiGrid rows={rows} columns={multiColumns} localeText={{ multiSelectSeparator: ' / ' }} />;