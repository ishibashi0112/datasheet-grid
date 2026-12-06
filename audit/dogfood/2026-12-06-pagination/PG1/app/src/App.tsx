// 受注の一覧と取り込み。最初の取得と「再読み込み」の間は loading、1 ページ 50 行のページ送り。
// 今のページと表示件数は URL のクエリ(?page=3&size=100)に覚え、開き直し・ブラウザの戻るで戻す。
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Badge,
  Button,
  Group,
  Text,
  Title,
  useComputedColorScheme,
  useMantineColorScheme,
} from '@mantine/core';
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
  type GridPageInfo,
  type GridState,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import { STATUS_OPTIONS, type Order } from './data';
import { deleteOnServer, failNextSave, fetchOrders, saveOrders, serverLog, testKnobs, type SavePayload } from './fakeServer';

const PAGE_SIZES = [20, 50, 100];
const STATUS_LABEL = new Map<string, string>(STATUS_OPTIONS.map((o) => [o.value, o.label]));

const columns: GridColumn<Order>[] = [
  { key: 'id', title: '受注番号', width: 110, pinned: 'left', editable: false, filterType: 'text' },
  { key: 'customer', title: '顧客', width: 190, filterType: 'set' },
  { key: 'staff', title: '担当', width: 90, filterType: 'set' },
  { key: 'orderDate', title: '受注日', width: 120, editor: { type: 'date' }, filterType: 'dateSet' },
  {
    key: 'status',
    title: '状態',
    width: 110,
    editor: { type: 'select', options: STATUS_OPTIONS, clipboard: 'label' },
    valueFormatter: ({ value }) => STATUS_LABEL.get(value as string) ?? String(value ?? ''),
    filterType: 'set',
    filterOptions: STATUS_OPTIONS,
    conditionalFormat: { chips: { received: 'info', arranging: 'warning', shipped: 'good', canceled: 'critical' } },
  },
  {
    key: 'qty',
    title: '数量',
    width: 90,
    align: 'right',
    editor: { type: 'number', min: 0, integer: true },
    valueFormatter: numberFormatter(),
    filterType: 'number',
    aggFunc: 'sum',
  },
  {
    key: 'unitPrice',
    title: '単価',
    width: 100,
    align: 'right',
    editor: { type: 'number', min: 0 },
    valueFormatter: numberFormatter(),
    filterType: 'number',
    aggFunc: 'avg',
  },
  {
    key: 'amount',
    title: '金額',
    width: 120,
    align: 'right',
    editable: false,
    getValue: (row) => (row.qty ?? 0) * (row.unitPrice ?? 0),
    valueFormatter: numberFormatter(),
    filterType: 'number',
    aggFunc: 'sum',
  },
  { key: 'memo', title: 'メモ', width: 200, flex: 1, filterType: 'text' },
];

const rowKeyGetter = (row: Order) => row.id;

// URL の ?page=3&size=100 を読む(page は 1 から)
function readPageFromUrl(): { page?: number; pageSize?: number } {
  const params = new URLSearchParams(window.location.search);
  const page = Number(params.get('page'));
  const size = Number(params.get('size'));
  return {
    page: Number.isInteger(page) && page >= 1 ? page - 1 : undefined,
    pageSize: PAGE_SIZES.includes(size) ? size : undefined,
  };
}

function writePageToUrl(info: GridPageInfo) {
  const url = new URL(window.location.href);
  url.searchParams.set('page', String(info.page + 1));
  url.searchParams.set('size', String(info.pageSize));
  if (url.search !== window.location.search) window.history.pushState(null, '', url);
}

// 点検用の控え
type Pg1Log = {
  rowsChanges: { changedIds: string[]; at: number }[];
  pageChanges: GridPageInfo[];
  stateChanges: GridState[];
  saveErrors: string[];
};
const log: Pg1Log = { rowsChanges: [], pageChanges: [], stateChanges: [], saveErrors: [] };

export function App() {
  const gridRef = useRef<SpreadsheetGridHandle<Order>>(null);
  const [rows, setRows] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [unsaved, setUnsaved] = useState(0);
  const [message, setMessage] = useState('');
  const [initialState] = useState(() => readPageFromUrl());
  const { toggleColorScheme } = useMantineColorScheme();
  const scheme = useComputedColorScheme('light');
  const rowsRef = useRef(rows);
  useEffect(() => {
    rowsRef.current = rows;
  }, [rows]);

  // 最初の取得
  useEffect(() => {
    let canceled = false;
    fetchOrders().then((data) => {
      if (canceled) return;
      setRows(data);
      setLoading(false);
    });
    return () => {
      canceled = true;
    };
  }, []);

  // ブラウザの戻る / 進むでページも戻す
  useEffect(() => {
    const onPop = () => {
      const { page, pageSize } = readPageFromUrl();
      gridRef.current?.applyState({ page: page ?? 0, pageSize: pageSize ?? 50 });
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const handleRowsChange = useCallback((next: Order[]) => {
    const prev = rowsRef.current;
    const prevById = new Map(prev.map((row) => [row.id, row]));
    const changedIds = next.filter((row) => prevById.get(row.id) !== row).map((row) => row.id);
    log.rowsChanges.push({ changedIds, at: Date.now() });
    setRows(next);
  }, []);

  // 再読み込み(行は残したまま loading)
  const reload = async () => {
    setLoading(true);
    const data = await fetchOrders();
    // 届いた値を保存済みに(ガイド「外から rows を差し替えたとき」のおすすめ)
    if (testKnobs.useSetRows) setRows(data);
    else gridRef.current?.applyRows(data, { asSaved: true });
    setLoading(false);
  };

  const save = async () => {
    const grid = gridRef.current;
    if (!grid) return;
    const changes = grid.getChanges();
    if (changes.rowCount === 0) return;
    const payload: SavePayload = changes.rows.map(({ rowKey, columnKeys, row }) => ({
      id: String(rowKey),
      changes: Object.fromEntries(columnKeys.map((key) => [key, row[key as keyof Order]])) as Partial<Order>,
    }));
    setSaving(true);
    setMessage('');
    try {
      await saveOrders(payload);
      grid.markChangesSaved(changes);
      setMessage(`${payload.length} 件を保存しました`);
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error);
      log.saveErrors.push(text);
      setMessage(text);
    } finally {
      setSaving(false);
    }
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    Object.assign(window, { __pg1: { grid: gridRef, log, serverLog, getRows: () => rowsRef.current, failNextSave, deleteOnServer, testKnobs, reload } });
  }, []);

  return (
    <div className="app">
      <Group gap="sm" className="toolbar">
        <Title order={3}>受注一覧</Title>
        <Button size="xs" variant="default" onClick={() => void reload()} loading={loading && rows.length > 0}>
          再読み込み
        </Button>
        <Button size="xs" onClick={() => void save()} disabled={unsaved === 0} loading={saving}>
          保存{unsaved > 0 ? `(${unsaved} 行)` : ''}
        </Button>
        <Button size="xs" variant="light" onClick={() => gridRef.current?.downloadCsv('orders-all.csv')}>
          CSV(全部)
        </Button>
        <Button
          size="xs"
          variant="light"
          onClick={() => gridRef.current?.downloadCsv('orders-page.csv', { scope: 'page' })}
        >
          CSV(今のページ)
        </Button>
        <Button size="xs" variant="subtle" onClick={() => toggleColorScheme()}>
          {scheme === 'dark' ? 'ライト' : 'ダーク'}
        </Button>
        {unsaved > 0 && <Badge color="orange">未保存 {unsaved} 行</Badge>}
        {message && (
          <Text size="sm" c={message.includes('失敗') ? 'red' : 'teal'} data-testid="message">
            {message}
          </Text>
        )}
      </Group>
      <div className="grid-area">
        <SpreadsheetGrid
          ref={gridRef}
          rows={rows}
          onRowsChange={handleRowsChange}
          columns={columns}
          rowKeyGetter={rowKeyGetter}
          height="100%"
          theme={scheme}
          loading={loading}
          pagination={{ pageSize: 50, pageSizeOptions: PAGE_SIZES }}
          initialState={initialState}
          onPageChange={(info) => {
            log.pageChanges.push(info);
            writePageToUrl(info);
          }}
          onStateChange={(state) => log.stateChanges.push(state)}
          trackChanges
          onChangesChange={({ rowCount }) => setUnsaved(rowCount)}
          totalRow
          fillHandle
          find={{ replace: true }}
        />
      </div>
    </div>
  );
}
