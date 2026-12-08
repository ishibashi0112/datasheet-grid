import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppShell,
  Badge,
  Button,
  Group,
  Loader,
  Modal,
  SegmentedControl,
  Text,
  Title,
  useComputedColorScheme,
  useMantineColorScheme,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridCellNoteChange,
  type GridColumn,
  type GridContextMenuParams,
  type SpreadsheetGridHandle,
  type SpreadsheetGridProps,
} from '@ishibashi0112/spreadsheet-grid';
import { fetchParts, fetchSuppliers, purgeNotes, saveParts, serverLog, serverSettings, type FailMode, type Part, type Supplier } from './fakeServer';
import { useServerNotes } from './useServerNotes';
import { appLog } from './appLog';

// MantineProvider の内側で、実効のライト / ダークをグリッドへ渡す(ガイドのとおり)
function Grid<T extends object>(props: SpreadsheetGridProps<T>) {
  const scheme = useComputedColorScheme('light');
  return <SpreadsheetGrid {...props} theme={scheme} />;
}

const CATEGORY_OPTIONS = ['ボルト', 'ナット', 'ワッシャー', 'ベアリング', 'ばね', '電子部品', '樹脂部品'].map((v) => ({ value: v, label: v }));
const STATUS_OPTIONS = ['在庫あり', '発注中', '保留', '廃番'].map((v) => ({ value: v, label: v }));

const partKey = (row: Part) => row.id;
const supplierKey = (row: Supplier) => row.id;

let newSeq = 0;
const createPart = (): Part => ({
  id: `new-${++newSeq}`,
  partNo: '',
  name: '',
  category: '',
  unitPrice: null,
  stock: null,
  arrivalDate: '',
  status: '在庫あり',
  memo: '',
});
const createSupplier = (): Supplier => ({ id: `sup-new-${++newSeq}`, name: '', contact: '', phone: '', leadDays: null });

const yen = numberFormatter({ maximumFractionDigits: 1 });

const partColumns: GridColumn<Part>[] = [
  { key: 'partNo', title: '品番', width: 110, pinned: 'left', filterType: 'text' },
  { key: 'name', title: '品名', width: 220, filterType: 'text' },
  { key: 'category', title: '区分', width: 120, editor: { type: 'select', options: CATEGORY_OPTIONS }, filterType: 'set' },
  { key: 'unitPrice', title: '単価', width: 100, align: 'right', editor: { type: 'number', min: 0 }, filterType: 'number', valueFormatter: yen },
  {
    key: 'stock',
    title: '在庫',
    width: 90,
    align: 'right',
    editor: { type: 'number', min: 0, integer: true },
    filterType: 'number',
    cellNote: ({ value }) => (value === 0 ? '在庫切れ' : undefined),
  },
  { key: 'arrivalDate', title: '入荷日', width: 130, editor: { type: 'date' }, filterType: 'date' },
  { key: 'memo', title: '備考', width: 200, filterType: 'text' },
  { key: 'status', title: '状態', width: 110, pinned: 'right', editor: { type: 'select', options: STATUS_OPTIONS }, filterType: 'set' },
];

const supplierColumns: GridColumn<Supplier>[] = [
  { key: 'name', title: '発注先', width: 160, filterType: 'text' },
  { key: 'contact', title: '担当者', width: 120, filterType: 'text' },
  { key: 'phone', title: '電話', width: 130 },
  { key: 'leadDays', title: 'リードタイム(日)', width: 130, align: 'right', editor: { type: 'number', min: 0, integer: true }, filterType: 'number' },
];

const columnTitle = (key: string) => partColumns.find((c) => c.key === key)?.title ?? key;

function SupplierDialog({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  const [rows, setRows] = useState<Supplier[] | null>(null);
  const label = useCallback((change: GridCellNoteChange) => `発注先 ${String(change.rowKey)} の ${change.columnKey}`, []);
  const { notes, onCellNotesChange } = useServerNotes('suppliers', label);
  useEffect(() => {
    if (!opened || rows) return;
    let alive = true;
    void fetchSuppliers().then((loaded) => alive && setRows(loaded));
    return () => {
      alive = false;
    };
  }, [opened, rows]);
  return (
    <Modal opened={opened} onClose={onClose} title="発注先の連絡メモ" size="lg">
      {rows ? (
        <Grid<Supplier>
          ariaLabel="発注先"
          rows={rows}
          onRowsChange={(next) => {
            appLog.push({ kind: 'rows:suppliers', length: next.length, ids: next.map((r) => r.id) });
            setRows(next);
          }}
          columns={supplierColumns}
          rowKeyGetter={supplierKey}
          createRow={createSupplier}
          enableContextMenu="standard"
          cellNotes={notes}
          onCellNotesChange={onCellNotesChange}
          height={300}
        />
      ) : (
        <Loader />
      )}
    </Modal>
  );
}

export function App() {
  const { setColorScheme } = useMantineColorScheme();
  const scheme = useComputedColorScheme('light');
  const gridRef = useRef<SpreadsheetGridHandle<Part>>(null);
  const [rows, setRows] = useState<Part[]>([]);
  const [loadingRows, setLoadingRows] = useState(true);
  const [unsaved, setUnsaved] = useState({ rowCount: 0, cellCount: 0, addedCount: 0, removedCount: 0 });
  const [saving, setSaving] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [failMode, setFailMode] = useState<FailMode>(serverSettings.failMode);
  const label = useCallback((change: GridCellNoteChange) => {
    const part = rowsRef.current.find((r) => r.id === change.rowKey);
    return `${part?.partNo ?? String(change.rowKey)} の「${columnTitle(change.columnKey)}」`;
  }, []);
  const rowsRef = useRef<Part[]>([]);
  const { notes, setNotes, loading: loadingNotes, pending, onCellNotesChange } = useServerNotes('parts', label);

  useEffect(() => {
    rowsRef.current = rows;
  }, [rows]);

  useEffect(() => {
    let alive = true;
    fetchParts()
      .then((loaded) => alive && setRows(loaded))
      .catch((error: unknown) => notifications.show({ color: 'red', title: '部品を読み込めませんでした', message: String(error) }))
      .finally(() => alive && setLoadingRows(false));
    return () => {
      alive = false;
    };
  }, []);

  // 点検用
  useEffect(() => {
    Object.assign(window, {
      __mn1: {
        log: appLog,
        serverLog,
        grid: () => gridRef.current,
        rows: () => rowsRef.current,
        notes: () => notesRef.current,
        setFailMode: (mode: FailMode) => {
          serverSettings.failMode = mode;
          setFailMode(mode);
        },
        serverSettings,
      },
    });
  }, []);
  const notesRef = useRef(notes);
  useEffect(() => {
    notesRef.current = notes;
  }, [notes]);

  const handleRowsChange = useCallback((next: Part[]) => {
    appLog.push({ kind: 'rows:parts', length: next.length, ids: next.map((r) => r.id) });
    setRows(next);
  }, []);

  const save = async () => {
    const grid = gridRef.current;
    if (!grid) return;
    if (grid.getInvalidCells().length > 0) {
      notifications.show({ color: 'yellow', title: '入力に誤りがあります', message: '赤い印のセルを直してから保存してください' });
      return;
    }
    const changes = grid.getChanges();
    const removed = changes.removed?.map(({ rowKey }) => String(rowKey)) ?? [];
    setSaving(true);
    try {
      await saveParts({
        upserts: [...(changes.added?.map(({ row }) => row) ?? []), ...changes.rows.map(({ row }) => row)],
        deletes: removed,
      });
      grid.markChangesSaved(changes);
      if (removed.length > 0) {
        // 消した行のメモはサーバーからも消す
        await purgeNotes('parts', removed);
        setNotes((current) => current.filter((n) => !removed.includes(String(n.rowKey))));
      }
      notifications.show({ color: 'teal', title: '保存しました', message: `更新 ${changes.rowCount} 行・追加 ${changes.addedCount ?? 0} 行・削除 ${changes.removedCount ?? 0} 行` });
    } catch (error) {
      notifications.show({ color: 'red', title: '保存できませんでした', message: error instanceof Error ? error.message : String(error) });
    } finally {
      setSaving(false);
    }
  };

  const reload = async () => {
    setLoadingRows(true);
    try {
      const fresh = await fetchParts();
      gridRef.current?.applyRows(fresh, { asSaved: true, undoable: false });
    } catch (error) {
      notifications.show({ color: 'red', title: '再読み込みできませんでした', message: String(error) });
    } finally {
      setLoadingRows(false);
    }
  };

  const exportNotes = () => {
    const data = gridRef.current?.getExportData({ includeNotes: true });
    appLog.push({ kind: 'export', notes: data?.notes, rowCount: data?.rows.length, columns: data?.columns.map((c) => c.title) });
    notifications.show({ title: '書き出し', message: `${data?.rows.length ?? 0} 行・メモ ${data?.notes?.length ?? 0} 件` });
  };

  const getContextMenuItems = useCallback((params: GridContextMenuParams<Part>) => {
    const row = params.target.row;
    return [
      ...(params.defaultItems ?? []),
      'separator' as const,
      {
        id: 'order',
        label: '発注先を開く',
        shortcut: 'Ctrl+O',
        onSelect: () => {
          appLog.push({ kind: 'menu:order', partNo: row?.partNo });
          setDialogOpen(true);
        },
      },
    ];
  }, []);

  const totalUnsaved = unsaved.rowCount + unsaved.addedCount + unsaved.removedCount;
  const stockOut = useMemo(() => rows.filter((r) => r.stock === 0).length, [rows]);

  return (
    <AppShell header={{ height: 56 }} padding="md">
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between">
          <Group gap="sm">
            <Title order={4}>部品の在庫表</Title>
            <Badge variant="light">{rows.length.toLocaleString()} 品目</Badge>
            <Badge variant="light" color="orange">
              在庫切れ {stockOut}
            </Badge>
            {pending > 0 && (
              <Badge variant="dot" color="gray">
                メモを保存中 {pending}
              </Badge>
            )}
          </Group>
          <Group gap="sm">
            <SegmentedControl
              size="xs"
              value={failMode}
              onChange={(v) => {
                serverSettings.failMode = v as FailMode;
                setFailMode(v as FailMode);
              }}
              data={[
                { value: 'random', label: '擬似サーバー: 10% 失敗' },
                { value: 'always', label: '常に失敗' },
                { value: 'never', label: '常に成功' },
              ]}
            />
            <Button size="xs" variant="default" onClick={() => setColorScheme(scheme === 'dark' ? 'light' : 'dark')}>
              {scheme === 'dark' ? 'ライト' : 'ダーク'}
            </Button>
            <Button size="xs" variant="default" onClick={() => setDialogOpen(true)}>
              発注先
            </Button>
            <Button size="xs" variant="default" onClick={() => void reload()}>
              再読み込み
            </Button>
            <Button size="xs" variant="default" onClick={exportNotes}>
              書き出し
            </Button>
            <Button size="xs" loading={saving} disabled={totalUnsaved === 0} onClick={() => void save()} data-testid="save">
              保存{totalUnsaved > 0 ? `(${totalUnsaved})` : ''}
            </Button>
          </Group>
        </Group>
      </AppShell.Header>
      <AppShell.Main>
        {loadingRows || loadingNotes ? (
          <Group>
            <Loader size="sm" />
            <Text size="sm">読み込み中…</Text>
          </Group>
        ) : null}
        <Grid<Part>
          ref={gridRef}
          ariaLabel="部品の在庫"
          rows={rows}
          loading={loadingRows}
          onRowsChange={handleRowsChange}
          columns={partColumns}
          rowKeyGetter={partKey}
          createRow={createPart}
          enableContextMenu="standard"
          getContextMenuItems={getContextMenuItems}
          enableColumnFilter
          enableSorting
          trackChanges={{ rows: true }}
          onChangesChange={(summary) =>
            setUnsaved({ rowCount: summary.rowCount, cellCount: summary.cellCount, addedCount: summary.addedCount ?? 0, removedCount: summary.removedCount ?? 0 })
          }
          cellNotes={notes}
          onCellNotesChange={onCellNotesChange}
          height={560}
        />
      </AppShell.Main>
      <SupplierDialog opened={dialogOpen} onClose={() => setDialogOpen(false)} />
    </AppShell>
  );
}
