// Solid 版の 1.14.0 の AI エージェントの道具の型。grid はハンドルを返す関数(signal の getter をそのまま渡せる)。
import { createSignal } from 'solid-js';
import { SpreadsheetGrid } from '@ishibashi0112/spreadsheet-grid-solid';
import type { GridColumn, GridRowCounts, GridSetCellValuesResult, SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid-solid';
import { createGridAgentTools, registerGridAgentTools } from '@ishibashi0112/spreadsheet-grid-solid/ai';
import type { GridAgentConfirmRequest, GridAgentTools } from '@ishibashi0112/spreadsheet-grid-solid/ai';
import { assertType, type Equal } from './expect.js';

type Row = { id: string; name: string; qty: number };
const columns: GridColumn<Row>[] = [
  { key: 'name', title: '品名', width: 160, filterType: 'text' },
  { key: 'qty', title: '数量', width: 100, filterType: 'number' },
];

export function AgentGrid(props: { rows: Row[] }) {
  const [handle, setHandle] = createSignal<SpreadsheetGridHandle<Row>>();
  const agent = createGridAgentTools({
    grid: handle,
    columns,
    name: 'parts',
    readRows: true,
    editCells: true,
    confirm: (request) => {
      assertType<Equal<typeof request, GridAgentConfirmRequest>>();
      return true;
    },
  });
  assertType<Equal<typeof agent, GridAgentTools>>();
  void registerGridAgentTools(agent, { signal: new AbortController().signal });
  // @ts-expect-error 列定義は必須
  createGridAgentTools({ grid: handle });
  return <SpreadsheetGrid ref={setHandle} rows={props.rows} columns={columns} rowKeyGetter={(row) => row.id} />;
}

export const handleMethods = (handle: SpreadsheetGridHandle<Row>) => {
  const counts = handle.getRowCounts();
  assertType<Equal<typeof counts, GridRowCounts>>();
  const result = handle.setCellValues([{ rowKey: 'A-1', columnKey: 'qty', value: 3 }]);
  assertType<Equal<typeof result, GridSetCellValuesResult>>();
  const preview = handle.setCellValues([{ rowKey: 'A-1', columnKey: 'qty', value: 3 }], { dryRun: true });
  const loading: boolean = counts.loading;
  return [handle.getRowKey(0), preview.marked, result.saved, loading];
};