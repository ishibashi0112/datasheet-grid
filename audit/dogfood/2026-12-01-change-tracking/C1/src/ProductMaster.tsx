import { useMemo, useState, type Dispatch, type RefObject, type SetStateAction } from 'react';
import { Badge, Button, Group, SegmentedControl, Text, useComputedColorScheme } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
  type GridContextMenuItem,
  type GridContextMenuParams,
  type GridSelectEditorOption,
  type SpreadsheetGridHandle,
  type UndoRedoState,
} from '@ishibashi0112/spreadsheet-grid';
import { categories, supplierById, suppliers, type Product, type Supplier } from './data';
import { fetchProducts, getServerMode, saveProducts, setServerMode, type ServerMode } from './fakeServer';

type Props = {
  gridRef: RefObject<SpreadsheetGridHandle<Product> | null>;
  rows: Product[];
  setRows: Dispatch<SetStateAction<Product[]>>;
  onUnsavedRowsChange: (count: number) => void;
};

// 候補は列定義の外で 1 回だけ作る
const categoryOptions: GridSelectEditorOption[] = categories.map((c) => ({ value: c.value, label: c.label }));
const supplierOptions: GridSelectEditorOption[] = suppliers.map((s) => ({
  value: s.id,
  label: s.name,
  description: s.code,
  searchText: s.kana,
  data: s,
}));
const categoryLabel = new Map(categories.map((c) => [c.value as string, c.label as string]));
const yen = numberFormatter();
// 点検用の切り替え(URL の ?merge=safe&partial=changes&apply=applyRows)
const query = new URLSearchParams(location.search);
const opts = { merge: query.get('merge') ?? 'naive', partial: query.get('partial') ?? 'keys', apply: query.get('apply') ?? 'setRows' };

const columns: GridColumn<Product>[] = [
  { key: 'id', title: '品番', width: 100, editable: false, pinned: 'left' },
  {
    key: 'name',
    title: '品名',
    width: 200,
    editable: true,
    validate: ({ value }) => (String(value ?? '').trim() !== '' ? true : '品名は必須です'),
    // メモの列に書いた内容を品名のセルのメモとして出す
    cellNote: ({ row }) => (row?.memo ? row.memo : undefined),
  },
  {
    key: 'category',
    title: '分類',
    width: 110,
    editable: true,
    editor: { type: 'select', options: categoryOptions },
    valueFormatter: ({ value }) => categoryLabel.get(String(value)) ?? String(value ?? ''),
    filterType: 'select',
    filterOptions: categoryOptions,
  },
  {
    key: 'supplierId',
    title: '仕入先',
    width: 210,
    editable: true,
    editor: {
      type: 'select',
      options: supplierOptions,
      search: true,
      fillRow: (option) => {
        const supplier = option.data as Supplier;
        return { supplierCode: supplier.code, currency: supplier.currency };
      },
    },
    valueFormatter: ({ value }) => supplierById.get(String(value))?.name ?? String(value ?? ''),
    groupLabel: 'formatted',
  },
  { key: 'supplierCode', title: '仕入先コード', width: 110, editable: false },
  { key: 'currency', title: '通貨', width: 70, editable: false, align: 'center' },
  {
    key: 'price',
    title: '単価',
    width: 110,
    align: 'right',
    editable: true,
    editor: { type: 'number', min: 0 },
    validationMode: 'reject',
    valueFormatter: yen,
    filterType: 'number',
  },
  {
    key: 'stock',
    title: '在庫',
    width: 90,
    align: 'right',
    editable: true,
    editor: { type: 'number', integer: true },
    valueFormatter: yen,
    filterType: 'number',
  },
  { key: 'active', title: '販売中', width: 80, align: 'center', editable: true, editor: { type: 'checkbox' } },
  {
    key: 'stockValue',
    title: '在庫金額',
    width: 130,
    align: 'right',
    editable: false,
    getValue: (row) => (row.price ?? 0) * (row.stock ?? 0),
    valueFormatter: yen,
  },
  { key: 'memo', title: 'メモ', width: 220, editable: true },
];

export function ProductMaster({ gridRef, rows, setRows, onUnsavedRowsChange }: Props) {
  const scheme = useComputedColorScheme('light');
  const [unsaved, setUnsaved] = useState({ rowCount: 0, cellCount: 0 });
  const [undoState, setUndoState] = useState<UndoRedoState>({ canUndo: false, canRedo: false });
  const [saving, setSaving] = useState(false);
  const [mode, setMode] = useState<ServerMode>(getServerMode());
  const [gridColumns, setGridColumns] = useState(columns);
  (window as unknown as Record<string, unknown>).__cols = { set: setGridColumns, base: columns };

  const save = async () => {
    const grid = gridRef.current;
    if (!grid) return;
    // 先に入力の検査。NG なら最初のセルへ移る
    const invalid = grid.getInvalidCells();
    if (invalid.length > 0) {
      notifications.show({
        color: 'red',
        title: '入力エラーがあります',
        message: [...new Set(invalid.map((c) => c.message))].join(' / '),
      });
      const first = invalid.find((cell) => grid.getViewRowIndex(cell.rowKey) >= 0);
      if (first) {
        const viewRow = grid.getViewRowIndex(first.rowKey);
        const col = grid.getColIndex(first.columnKey);
        if (col >= 0) {
          grid.scrollToCell(viewRow, col);
          grid.selectCell(viewRow, col);
          grid.focus();
        }
      }
      return;
    }
    const changes = grid.getChanges();
    if (changes.rowCount === 0) return;
    setSaving(true);
    try {
      const result = await saveProducts(
        changes.rows.map(({ rowKey, columnKeys, row, original }) => ({ id: String(rowKey), columnKeys, row, original })),
      );
      const okIds = new Set(result.saved.map((r) => r.id));
      if (result.failed.length === 0) {
        // 送った内容だけを保存済みにする
        grid.markChangesSaved(changes);
      } else if (opts.partial === 'changes') {
        // 一部の行だけ失敗: 送った内容のうち成功した行だけを保存済みにする
        const ok = changes.rows.filter((r) => okIds.has(String(r.rowKey)));
        grid.markChangesSaved({ rows: ok, rowCount: ok.length, cellCount: ok.reduce((n, r) => n + r.columnKeys.length, 0) });
      } else {
        // 一部の行だけ失敗: 成功した行だけ保存済みにする
        grid.markChangesSaved(result.saved.map((r) => r.id));
      }
      // サーバーが整えた値(品名の空白を詰める・更新日)で差し替える
      const savedById = new Map(result.saved.map((r) => [r.id, r]));
      let merge = (prev: Product[]) => prev.map((r) => savedById.get(r.id) ?? r);
      if (opts.merge === 'safe') {
        // 保存を待つ間に直した列(まだ未保存の列)は今の値を残す
        const still = new Map(grid.getChanges().rows.map((r) => [String(r.rowKey), r.columnKeys]));
        merge = (prev) =>
          prev.map((r) => {
            const fromServer = savedById.get(r.id);
            if (!fromServer) return r;
            const keep = still.get(r.id) ?? [];
            const next = { ...fromServer } as Record<string, unknown>;
            for (const key of keep) next[key] = (r as Record<string, unknown>)[key];
            return next as Product;
          });
      }
      if (opts.apply === 'applyRows') grid.applyRows(merge, { undoable: false });
      else setRows(merge);
      if (result.failed.length === 0) {
        notifications.show({ color: 'teal', title: '保存しました', message: `${result.saved.length} 行を保存しました` });
      } else {
        notifications.show({
          color: 'orange',
          title: `${result.failed.length} 行を保存できませんでした`,
          message: result.failed
            .slice(0, 3)
            .map((f) => `${f.id}: ${f.message}`)
            .join('\n'),
        });
      }
    } catch (error) {
      notifications.show({ color: 'red', title: '保存に失敗しました', message: (error as Error).message });
    } finally {
      setSaving(false);
    }
  };

  // 最新を取得: サーバーの値で差し替える。未保存の列は自分の値を残す(ガイドの「外から rows を差し替えたとき」)
  const reload = async () => {
    const grid = gridRef.current;
    if (!grid) return;
    const fresh = await fetchProducts();
    const unsavedCols = new Map(grid.getChanges().rows.map((r) => [String(r.rowKey), r]));
    const next = fresh.map((serverRow) => {
      const mine = unsavedCols.get(serverRow.id);
      if (!mine) return serverRow;
      const merged = { ...serverRow } as Record<string, unknown>;
      for (const key of mine.columnKeys) merged[key] = (mine.row as Record<string, unknown>)[key];
      return merged as Product;
    });
    if (opts.apply === 'applyRows') grid.applyRows(next, { undoable: false });
    else setRows(next);
    notifications.show({ color: 'blue', title: '最新を取得しました', message: `${fresh.length} 件` });
  };

  const contextMenu = (params: GridContextMenuParams<Product>) => {
    const items: GridContextMenuItem[] = [...(params.revertItems ?? [])];
    if (items.length > 0) items.push({ kind: 'separator', id: 'sep-revert' });
    const rowKey = params.target.rowKey;
    items.push({
      id: 'copy-code',
      label: '品番をコピー',
      onSelect: () => void navigator.clipboard?.writeText(String(rowKey)),
    });
    items.push({
      id: 'stock-zero',
      label: 'この商品の在庫を 0 にする',
      onSelect: () => gridRef.current?.applyRows((prev) => prev.map((r) => (r.id === rowKey ? { ...r, stock: 0 } : r))),
    });
    items.push({
      id: 'stop-selling',
      label: '販売を止める',
      danger: true,
      onSelect: () => gridRef.current?.applyRows((prev) => prev.map((r) => (r.id === rowKey ? { ...r, active: false } : r))),
    });
    return items;
  };

  const handleUnsaved = useMemo(
    () => (summary: { rowCount: number; cellCount: number }) => {
      setUnsaved(summary);
      onUnsavedRowsChange(summary.rowCount);
    },
    [onUnsavedRowsChange],
  );

  return (
    <>
      <Group mb="xs" gap="xs">
        <Button onClick={() => void save()} disabled={unsaved.rowCount === 0} loading={saving} data-testid="save">
          保存{unsaved.rowCount > 0 ? `(${unsaved.rowCount} 行)` : ''}
        </Button>
        <Button
          variant="default"
          onClick={() => gridRef.current?.revertChanges()}
          disabled={unsaved.rowCount === 0}
          data-testid="revert-all"
        >
          すべて取り消す
        </Button>
        <Button.Group>
          <Button variant="default" onClick={() => gridRef.current?.undo()} disabled={!undoState.canUndo} data-testid="undo">
            元に戻す
          </Button>
          <Button variant="default" onClick={() => gridRef.current?.redo()} disabled={!undoState.canRedo} data-testid="redo">
            やり直す
          </Button>
        </Button.Group>
        <Button variant="default" onClick={() => void reload()} data-testid="reload">
          最新を取得
        </Button>
        {unsaved.cellCount > 0 && (
          <Badge variant="light" color="orange" data-testid="unsaved-badge">
            未保存 {unsaved.rowCount} 行 / {unsaved.cellCount} セル
          </Badge>
        )}
        <Group gap={6} ml="auto">
          <Text size="xs" c="dimmed">
            擬似サーバー
          </Text>
          <SegmentedControl
            size="xs"
            value={mode}
            onChange={(value) => {
              setMode(value as ServerMode);
              setServerMode(value as ServerMode);
            }}
            data={[
              { value: 'random', label: 'ランダム' },
              { value: 'ok', label: '成功' },
              { value: 'fail', label: '失敗' },
              { value: 'partial', label: '一部失敗' },
            ]}
            data-testid="server-mode"
          />
        </Group>
      </Group>
      <SpreadsheetGrid
        ref={gridRef}
        rows={rows}
        onRowsChange={setRows}
        rowKeyGetter={(row) => row.id}
        columns={gridColumns}
        onColumnsChange={setGridColumns}
        theme={scheme}
        height={560}
        ariaLabel="商品マスタ"
        trackChanges={query.get('track') !== '0'}
        onChangesChange={handleUnsaved}
        onUndoRedoStateChange={setUndoState}
        enableContextMenu
        getContextMenuItems={contextMenu}
        fillHandle
        showFilterChipBar
      />
    </>
  );
}
