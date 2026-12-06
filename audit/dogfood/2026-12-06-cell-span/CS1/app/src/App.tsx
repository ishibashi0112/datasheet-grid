import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppShell,
  Badge,
  Button,
  Group,
  SegmentedControl,
  Text,
  Title,
  useComputedColorScheme,
  useMantineColorScheme,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import {
  SpreadsheetGrid,
  type GridColumn,
  type GridPasteSkippedParams,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import type { Employee } from './types';
import { ROLES, fetchEmployees, saveEmployees, type SaveItem } from './fakeServer';

// 退職者の行は直せない
const canEditCell = (_rowIndex: number, _colIndex: number, row: Employee) => row.active;

const rowKeyGetter = (row: Employee) => row.id;

const baseColumns: GridColumn<Employee>[] = [
  {
    key: 'dept',
    title: '部署',
    width: 120,
    pinned: 'left',
    editable: true,
    spanRows: true,
    filterType: 'set',
    // 部署は必須
    validate: ({ value }) => String(value ?? '').trim() !== '' || '部署は必須です',
    validationMode: 'reject',
  },
  {
    key: 'team',
    title: 'チーム',
    width: 120,
    editable: true,
    // 部署が同じときだけチームを結ぶ(別の部署の同じ名前のチームはつなげない)
    spanRows: ({ rowA, rowB }) => rowA.dept === rowB.dept && rowA.team === rowB.team,
    filterType: 'set',
    // 部長のほかはチームが必須
    validate: ({ value, row }) => String(value ?? '').trim() !== '' || row.role === '部長' || 'チームは必須です(部長を除く)',
    validationMode: 'reject',
  },
  {
    key: 'role',
    title: '役職',
    width: 110,
    editable: true,
    editor: { type: 'select', options: ROLES.map((r) => ({ value: r, label: r })) },
    filterType: 'select',
  },
  { key: 'name', title: '氏名', width: 140, editable: true, filterType: 'text' },
  { key: 'joinedAt', title: '入社日', width: 130, editable: true, editor: { type: 'date' }, filterType: 'date' },
  { key: 'active', title: '在籍', width: 70, editable: true, editor: { type: 'checkbox' }, spanRows: true },
  {
    key: 'ext',
    title: '内線',
    width: 90,
    editable: true,
    validate: ({ value }) => /^\d{4}$/.test(String(value ?? '')) || '内線は 4 桁の数字で入力してください',
    validationMode: 'reject',
    filterType: 'text',
  },
  { key: 'memo', title: 'メモ', width: 220, editable: true, filterType: 'text' },
];

// 比べるとき用: ?nospan=1 で結合を外す
const NO_SPAN = new URLSearchParams(location.search).has('nospan');
const initialColumns: GridColumn<Employee>[] = NO_SPAN
  ? baseColumns.map(({ spanRows: _s, colSpan: _c, ...rest }) => rest)
  : baseColumns;

type RowsChangeLogEntry = { at: number; changed: { id: number; fields: Record<string, [unknown, unknown]> }[]; lengthBefore: number; lengthAfter: number };

declare global {
  interface Window {
    __grid?: SpreadsheetGridHandle<Employee> | null;
    __rowsChangeLog: RowsChangeLogEntry[];
    __pasteSkipped: GridPasteSkippedParams<Employee>[];
    __saveLog: SaveItem[][];
    __rows: () => Employee[];
  }
}
window.__rowsChangeLog = [];
window.__pasteSkipped = [];
window.__saveLog = [];

function diffRows(prev: Employee[], next: Employee[]) {
  const byId = new Map(prev.map((r) => [r.id, r]));
  const changed: RowsChangeLogEntry['changed'] = [];
  for (const row of next) {
    const before = byId.get(row.id);
    if (!before || before === row) continue;
    const fields: Record<string, [unknown, unknown]> = {};
    for (const key of Object.keys(row) as (keyof Employee)[]) {
      if (!Object.is(before[key], row[key])) fields[key] = [before[key], row[key]];
    }
    changed.push({ id: row.id, fields });
  }
  return changed;
}

export function App() {
  const [rows, setRows] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [unsaved, setUnsaved] = useState({ rowCount: 0, cellCount: 0 });
  const [columns, setColumns] = useState(initialColumns);
  const gridRef = useRef<SpreadsheetGridHandle<Employee>>(null);
  const rowsRef = useRef(rows);
  rowsRef.current = rows;

  const { setColorScheme } = useMantineColorScheme();
  const scheme = useComputedColorScheme('light');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchEmployees();
      setRows(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    window.__grid = gridRef.current;
    window.__rows = () => rowsRef.current;
  });

  const handleRowsChange = useCallback((next: Employee[]) => {
    const prev = rowsRef.current;
    window.__rowsChangeLog.push({ at: Date.now(), changed: diffRows(prev, next), lengthBefore: prev.length, lengthAfter: next.length });
    setRows(next);
  }, []);

  const handlePasteSkipped = useCallback((params: GridPasteSkippedParams<Employee>) => {
    window.__pasteSkipped.push(params);
    const readOnly = params.cells.filter((c) => c.reason === 'readOnly').length;
    const invalid = params.cells.filter((c) => c.reason === 'invalid').length;
    notifications.show({
      color: 'yellow',
      title: '貼り付けられなかったセルがあります',
      message: `編集できないセル ${readOnly} 件・入力の検査で断ったセル ${invalid} 件`,
    });
  }, []);

  const save = async () => {
    const grid = gridRef.current;
    if (!grid) return;
    const changes = grid.getChanges();
    if (changes.rowCount === 0) return;
    const payload: SaveItem[] = changes.rows.map(({ rowKey, columnKeys, row }) => ({
      id: Number(rowKey),
      changes: Object.fromEntries(columnKeys.map((key) => [key, row[key as keyof Employee]])) as Partial<Employee>,
    }));
    window.__saveLog.push(payload);
    setSaving(true);
    try {
      await saveEmployees(payload);
      grid.markChangesSaved(changes);
      notifications.show({ color: 'teal', title: '保存しました', message: `${changes.rowCount} 人・${changes.cellCount} セル` });
    } catch (error) {
      notifications.show({ color: 'red', title: '保存に失敗しました', message: String((error as Error).message) });
    } finally {
      setSaving(false);
    }
  };

  const activeCount = useMemo(() => rows.filter((r) => r.active).length, [rows]);

  return (
    <AppShell header={{ height: 56 }} padding="sm">
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between">
          <Group gap="sm">
            <Title order={4}>社員名簿</Title>
            <Badge variant="light">{rows.length} 人(在籍 {activeCount})</Badge>
          </Group>
          <Group gap="sm">
            <Text size="sm" c="dimmed" data-testid="unsaved">
              未保存 {unsaved.rowCount} 人・{unsaved.cellCount} セル
            </Text>
            <Button variant="default" onClick={() => void load()} disabled={loading}>
              再読み込み
            </Button>
            <Button onClick={() => void save()} loading={saving} disabled={unsaved.rowCount === 0} data-testid="save">
              保存
            </Button>
            <SegmentedControl
              size="xs"
              value={scheme}
              onChange={(v) => setColorScheme(v as 'light' | 'dark')}
              data={[
                { value: 'light', label: 'ライト' },
                { value: 'dark', label: 'ダーク' },
              ]}
            />
          </Group>
        </Group>
      </AppShell.Header>
      <AppShell.Main style={{ height: '100dvh', display: 'flex', flexDirection: 'column' }}>
        <div style={{ flex: 1, minHeight: 0 }}>
          <SpreadsheetGrid
            ref={gridRef}
            rows={rows}
            onRowsChange={handleRowsChange}
            columns={columns}
            onColumnsChange={setColumns}
            rowKeyGetter={rowKeyGetter}
            loading={loading}
            height="100%"
            theme={scheme}
            canEditCell={canEditCell}
            onPasteSkipped={handlePasteSkipped}
            trackChanges
            onChangesChange={(summary) => setUnsaved({ rowCount: summary.rowCount, cellCount: summary.cellCount })}
            find={{ replace: true }}
            fillHandle
            excelShortcuts
            enableRowSelection
            enableContextMenu
            getContextMenuItems={(params) => {
              (window as unknown as { __ctx: unknown[] }).__ctx = [...((window as unknown as { __ctx?: unknown[] }).__ctx ?? []), { target: params.target.type === 'cell' ? { rowIndex: params.target.rowIndex, colIndex: params.target.colIndex, rowKey: params.target.rowKey, value: params.target.value } : params.target.type, isTargetSelected: params.isTargetSelected, revert: params.revertItems?.map((i) => ('label' in i ? i.label : i.id)) }];
              return [...(params.revertItems ?? [])];
            }}
          />
        </div>
      </AppShell.Main>
    </AppShell>
  );
}
