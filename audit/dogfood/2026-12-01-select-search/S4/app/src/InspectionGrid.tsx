import { forwardRef, useMemo } from 'react';
import {
  SpreadsheetGrid,
  type GridColumn,
  type SpreadsheetGridHandle,
  type GridSelectEditorOption,
} from '@ishibashi0112/spreadsheet-grid';
import {
  equipmentOptions,
  equipmentLabel,
  equipmentById,
  inspectorOptions,
  resultOptions,
  resultLabel,
  NEXT_DAYS,
  addDays,
  type Equipment,
  type Inspection,
  type Result,
} from './data';
import { searchParts } from './fakeServer';

export const columns: GridColumn<Inspection>[] = [
  {
    key: 'date',
    title: '点検日',
    width: 120,
    editable: true,
    editor: { type: 'date' },
  },
  {
    key: 'equipmentId',
    title: '設備',
    width: 200,
    editable: true,
    editor: {
      type: 'select',
      options: equipmentOptions,
      search: true,
      // 設備を選んだら設置場所も書く
      fillRow: (option) => ({ location: (option.data as Equipment).location }),
    },
    valueFormatter: ({ value }) => (value == null ? '' : (equipmentLabel.get(String(value)) ?? String(value))),
  },
  { key: 'location', title: '設置場所', width: 170, editable: false },
  {
    key: 'inspector',
    title: '点検者',
    width: 130,
    editable: true,
    editor: { type: 'select', options: inspectorOptions, allowFreeText: true },
  },
  {
    key: 'result',
    title: '結果',
    width: 100,
    editable: true,
    editor: {
      type: 'select',
      options: resultOptions,
      // 結果から次回点検日を決める
      fillRow: (option, { row }) => {
        const days = NEXT_DAYS[option.value as Result];
        return { nextDate: days === null || !row.date ? null : addDays(row.date, days) };
      },
    },
    valueFormatter: ({ value }) => (value == null ? '' : (resultLabel.get(String(value)) ?? String(value))),
  },
  { key: 'nextDate', title: '次回点検日', width: 120, editable: false },
  {
    key: 'partId',
    title: '交換部品',
    width: 190,
    editable: true,
    editor: {
      type: 'select',
      options: [],
      loadOptions: async ({ query, row, signal }) => {
        const items = await searchParts(query, row.equipmentId, signal);
        return items.map(
          (p): GridSelectEditorOption => ({ value: p.id, label: p.name, description: `在庫 ${p.stock}`, data: p }),
        );
      },
      fillRow: (option) => ({ partName: option.label }),
    },
    valueFormatter: ({ row }) => row?.partName ?? '',
  },
  { key: 'note', title: '備考', width: 220, editable: true },
];

type Props = {
  rows: Inspection[];
  onRowsChange: (rows: Inspection[]) => void;
  ariaLabel: string;
  height?: number | string;
};

// 点検記録の表(ハンドルを親へ渡すので forwardRef。React 18 のため)
export const InspectionGrid = forwardRef<SpreadsheetGridHandle<Inspection>, Props>(function InspectionGrid(
  { rows, onRowsChange, ariaLabel, height = 520 },
  ref,
) {
  const summary = useMemo<Inspection[]>(() => {
    const repair = rows.filter((r) => r.result === 'repair').length;
    const stop = rows.filter((r) => r.result === 'stop').length;
    const replaced = rows.filter((r) => r.partId).length;
    return [
      {
        id: 'pinned-summary',
        date: '',
        equipmentId: `集計 ${rows.length} 件`,
        location: '',
        inspector: null,
        result: null,
        nextDate: null,
        partId: null,
        partName: `交換 ${replaced} 件`,
        note: `要修理 ${repair} 件 / 使用停止 ${stop} 件`,
      },
    ];
  }, [rows]);

  return (
    <SpreadsheetGrid<Inspection>
      ref={ref}
      ariaLabel={ariaLabel}
      rows={rows}
      onRowsChange={onRowsChange}
      columns={columns}
      rowKeyGetter={(row) => row.id}
      height={height}
      imeDirectInput
      pinnedTopRows={summary}
      detailRow={{
        height: 150,
        render: ({ row, collapse }) => {
          const eq = row.equipmentId ? equipmentById.get(row.equipmentId) : undefined;
          return (
            <div className="detail-card">
              <div>
                <strong>{eq?.name ?? '(設備未選択)'}</strong>
                <div>設置場所: {eq?.location ?? '—'}</div>
                <div>旧コード: {eq?.oldCode ?? '—'}</div>
              </div>
              <label>
                点検メモ
                <textarea
                  defaultValue={row.note}
                  onBlur={(e) => {
                    const note = e.currentTarget.value;
                    onRowsChange(rows.map((r) => (r.id === row.id ? { ...r, note } : r)));
                  }}
                />
              </label>
              <button type="button" onClick={collapse}>
                閉じる
              </button>
            </div>
          );
        },
      }}
    />
  );
});
