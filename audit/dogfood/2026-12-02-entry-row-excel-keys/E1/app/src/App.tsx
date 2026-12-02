import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Code,
  Group,
  Paper,
  ScrollArea,
  Stack,
  Text,
  Title,
  useComputedColorScheme,
  useMantineColorScheme,
} from '@mantine/core';
import {
  SpreadsheetGrid,
  type GridChanges,
  type GridChangesSummary,
  type GridColumn,
  type RowSelectionModel,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import {
  customerName,
  customers,
  formatOrderNo,
  makeInitialOrders,
  statusOptions,
  type Order,
} from './data';
import { loadOrders, saveOrders, seedServer } from './fakeServer';

const INITIAL = makeInitialOrders(300);
seedServer(INITIAL);

const yen = ({ value }: { value: unknown }) =>
  typeof value === 'number' ? `¥${value.toLocaleString('ja-JP')}` : '';

const columns: GridColumn<Order>[] = [
  { key: 'orderNo', title: '受注番号', width: 110, pinned: 'left', readOnly: true },
  {
    key: 'customer',
    title: '得意先',
    width: 150,
    editor: {
      type: 'select',
      options: customers,
      search: true,
      clipboard: 'label',
      fillRow: (option) => ({ staff: (option.data as { staff: string }).staff }),
    },
    valueFormatter: ({ value }) => customerName(value),
    filterType: 'set',
    filterOptions: customers,
  },
  { key: 'staff', title: '担当', width: 80, readOnly: true },
  { key: 'productCode', title: '品番', width: 100 },
  { key: 'productName', title: '品名', width: 200, filterType: 'text' },
  {
    key: 'qty',
    title: '数量',
    width: 80,
    align: 'right',
    editor: { type: 'number', min: 1, max: 9999, integer: true },
    validate: ({ value }) => (value == null || value === '' ? '数量を入力してください' : true),
    aggFunc: 'sum',
    filterType: 'number',
  },
  {
    key: 'unitPrice',
    title: '単価',
    width: 100,
    align: 'right',
    editor: { type: 'number', min: 0 },
    valueFormatter: yen,
  },
  {
    key: 'amount',
    title: '金額',
    width: 140,
    align: 'right',
    editable: false,
    getValue: (row) => (row.qty != null && row.unitPrice != null ? row.qty * row.unitPrice : null),
    valueFormatter: yen,
    aggFunc: 'sum',
  },
  { key: 'dueDate', title: '納期', width: 120, editor: { type: 'date' }, filterType: 'date' },
  {
    key: 'status',
    title: '状態',
    width: 100,
    editor: { type: 'select', options: statusOptions },
    filterType: 'set',
    filterOptions: statusOptions,
  },
  { key: 'note', title: '備考', width: 200 },
];

// 新しい受注の仮の番号(保存するとサーバーが正式な番号を振り直す)
let nextOrderSeq = INITIAL.length;
const createRowCalls: string[] = [];

const createRow = (): Order => {
  nextOrderSeq += 1;
  const orderNo = formatOrderNo(nextOrderSeq);
  createRowCalls.push(orderNo);
  return {
    id: crypto.randomUUID(),
    orderNo,
    customer: null,
    staff: '',
    productCode: '',
    productName: '',
    qty: null,
    unitPrice: null,
    dueDate: null,
    status: '受付',
    note: '',
  };
};

const rowKeyGetter = (row: Order) => row.id;

type LogEntry = { at: string; text: string; tone: 'ok' | 'error' | 'info' };

declare global {
  interface Window {
    __app?: {
      grid: () => SpreadsheetGridHandle<Order> | null;
      rows: () => Order[];
      createRowCalls: string[];
      log: () => LogEntry[];
      lastSent: () => GridChanges<Order> | null;
      summary: () => GridChangesSummary;
    };
  }
}

export function App() {
  const gridRef = useRef<SpreadsheetGridHandle<Order>>(null);
  const [rows, setRows] = useState<Order[]>(INITIAL);
  const [summary, setSummary] = useState<GridChangesSummary>({ rowCount: 0, cellCount: 0, addedCount: 0, removedCount: 0 });
  const [selection, setSelection] = useState<RowSelectionModel>({ type: 'include', rowKeys: [] });
  const [saving, setSaving] = useState(false);
  const [log, setLog] = useState<LogEntry[]>([]);
  const lastSentRef = useRef<GridChanges<Order> | null>(null);
  const rowsRef = useRef(rows);
  rowsRef.current = rows;
  const summaryRef = useRef(summary);
  summaryRef.current = summary;
  const logRef = useRef(log);
  logRef.current = log;

  const { setColorScheme } = useMantineColorScheme();
  const scheme = useComputedColorScheme('light');

  window.__app = {
    grid: () => gridRef.current,
    rows: () => rowsRef.current,
    createRowCalls,
    log: () => logRef.current,
    lastSent: () => lastSentRef.current,
    summary: () => summaryRef.current,
  };

  const addLog = useCallback((text: string, tone: LogEntry['tone'] = 'info') => {
    setLog((prev) => [{ at: new Date().toLocaleTimeString('ja-JP'), text, tone }, ...prev].slice(0, 30));
  }, []);

  const unsavedTotal = summary.rowCount + (summary.addedCount ?? 0) + (summary.removedCount ?? 0);
  const selectedCount = selection.type === 'include' ? selection.rowKeys.length : rows.length - selection.rowKeys.length;

  const save = async () => {
    const grid = gridRef.current;
    if (!grid) return;
    const changes = grid.getChanges();
    if (changes.rowCount === 0 && !changes.addedCount && !changes.removedCount) return;
    // 送る行の入力エラーだけを見る
    const sending = new Set<string>([
      ...changes.rows.map((c) => String(c.rowKey)),
      ...(changes.added ?? []).map((a) => String(a.rowKey)),
    ]);
    const invalid = grid.getInvalidCells().filter((cell) => sending.has(String(cell.rowKey)));
    if (invalid.length > 0) {
      addLog(`入力エラーが ${invalid.length} か所あります(${invalid.map((c) => c.message).slice(0, 3).join(' / ')})`, 'error');
      return;
    }
    setSaving(true);
    lastSentRef.current = changes;
    addLog(
      `保存を送信: 追加 ${changes.addedCount ?? 0} 行・更新 ${changes.rowCount} 行・削除 ${changes.removedCount ?? 0} 行`,
    );
    try {
      const result = await saveOrders({
        insert: changes.added?.map(({ row }) => row) ?? [],
        update: changes.rows.map(({ rowKey, row, columnKeys }) => ({ id: String(rowKey), columnKeys, row })),
        delete: changes.removed?.map(({ rowKey }) => String(rowKey)) ?? [],
      });
      // 送った内容を保存済みにしてから、サーバーが直した値(正式な受注番号・空白を詰めた文字)を取り込む
      grid.markChangesSaved(changes);
      const byId = new Map(result.saved.map((r) => [r.id, r]));
      grid.applyRows((prev) => prev.map((r) => byId.get(r.id) ?? r), { asSaved: true });
      addLog(`保存しました(${result.saved.length} 行・削除 ${result.deletedIds.length} 行)`, 'ok');
    } catch (error) {
      addLog(`保存に失敗しました: ${(error as Error).message}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  const removeSelected = () => {
    const grid = gridRef.current;
    if (!grid) return;
    const keys = new Set(grid.getSelectedRowKeys().map(String));
    if (keys.size === 0) return;
    grid.applyRows((prev) => prev.filter((r) => !keys.has(r.id)));
    grid.clearRowSelection();
    addLog(`${keys.size} 行を消しました(未保存)`);
  };

  const reload = async () => {
    const serverRows = await loadOrders();
    gridRef.current?.applyRows(serverRows, { asSaved: true });
    addLog(`サーバーから ${serverRows.length} 行を読み直しました`);
  };

  const summaryText = useMemo(() => {
    const parts: string[] = [];
    if (summary.addedCount) parts.push(`追加 ${summary.addedCount}`);
    if (summary.rowCount) parts.push(`更新 ${summary.rowCount}`);
    if (summary.removedCount) parts.push(`削除 ${summary.removedCount}`);
    return parts.length ? parts.join(' / ') : '未保存の変更はありません';
  }, [summary]);

  return (
    <Box p="md">
      <Stack gap="sm">
        <Group justify="space-between">
          <Title order={3}>受注の入力</Title>
          <Group gap="xs">
            <Badge data-testid="unsaved-badge" color={unsavedTotal ? 'orange' : 'gray'} variant="light">
              {summaryText}
            </Badge>
            <ActionIcon
              variant="default"
              aria-label="配色を切り替える"
              data-testid="toggle-scheme"
              onClick={() => setColorScheme(scheme === 'dark' ? 'light' : 'dark')}
            >
              {scheme === 'dark' ? '☀' : '☾'}
            </ActionIcon>
          </Group>
        </Group>
        <Group gap="xs">
          <Button data-testid="save" loading={saving} disabled={unsavedTotal === 0} onClick={() => void save()}>
            保存
          </Button>
          <Button data-testid="add" variant="light" onClick={() => gridRef.current?.focusNewRow()}>
            行を追加
          </Button>
          <Button data-testid="remove" variant="light" color="red" disabled={selectedCount === 0} onClick={removeSelected}>
            選んだ行を消す{selectedCount ? `(${selectedCount})` : ''}
          </Button>
          <Button
            data-testid="revert"
            variant="subtle"
            color="gray"
            disabled={unsavedTotal === 0}
            onClick={() => gridRef.current?.revertChanges()}
          >
            すべて取り消す
          </Button>
          <Button data-testid="reload" variant="subtle" onClick={() => void reload()}>
            サーバーから読み直す
          </Button>
        </Group>
        <Paper withBorder radius="sm">
          <SpreadsheetGrid
            ref={gridRef}
            ariaLabel="受注明細"
            theme={scheme}
            rows={rows}
            onRowsChange={setRows}
            columns={columns}
            rowKeyGetter={rowKeyGetter}
            createRow={createRow}
            newRow={{ placeholder: '得意先を入力して受注を追加' }}
            trackChanges={{ rows: true }}
            onChangesChange={setSummary}
            excelShortcuts
            totalRow
            height={520}
            enableRowSelection
            onRowSelectionChange={setSelection}
            enableContextMenu
            getContextMenuItems={(params) => [...(params.revertItems ?? [])]}
          />
        </Paper>
        <Paper withBorder p="xs" radius="sm">
          <Text size="sm" fw={600}>
            保存の記録
          </Text>
          <ScrollArea h={110}>
            <Stack gap={2} data-testid="log">
              {log.map((entry, i) => (
                <Code key={i} c={entry.tone === 'error' ? 'red' : entry.tone === 'ok' ? 'teal' : 'dimmed'}>
                  {entry.at} {entry.text}
                </Code>
              ))}
            </Stack>
          </ScrollArea>
        </Paper>
      </Stack>
    </Box>
  );
}
