import { useCallback, useMemo, useRef, useState } from 'react';
import {
  SpreadsheetGrid,
  type GridColumn,
  type GridColumnEditor,
  type SpreadsheetGridHandle,
  type GridChangesSummary,
} from '@ishibashi0112/spreadsheet-grid';
import {
  ActionIcon,
  AppShell,
  Badge,
  Button,
  Group,
  Text,
  Title,
  useComputedColorScheme,
  useMantineColorScheme,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import {
  KIND_LABEL,
  KIND_OPTIONS,
  LEAVE_REASON_OPTIONS,
  STAFF,
  STAFF_LABEL,
  formatMinutes,
  makeShifts,
  workMinutes,
  type Shift,
} from './data';
import { saveShifts, seedServer, getServerLog, getServerRow } from './fakeServer';

const initialRows = makeShifts();
seedServer(initialRows);

const OFF_KINDS = new Set(['holiday', 'paid_leave']);
const TIME_KEYS = new Set(['start', 'end', 'rest']);

// 備考: 有休の行は休暇の種類を選ぶ。それ以外は文字。
const NOTE_EDITORS: Record<Shift['kind'], GridColumnEditor<Shift> | undefined> = {
  work: undefined,
  remote: undefined,
  holiday: undefined,
  paid_leave: { type: 'select', options: LEAVE_REASON_OPTIONS },
};

const columns: GridColumn<Shift>[] = [
  {
    key: 'day',
    title: '勤務日',
    width: 130,
    pinned: 'left',
    editable: true,
    filterType: 'dateSet',
    editor: { type: 'date', picker: 'calendar', strict: true },
  },
  {
    key: 'staffId',
    title: '社員',
    width: 150,
    pinned: 'left',
    editable: true,
    filterType: 'set',
    aggFunc: 'count',
    editor: { type: 'select', options: STAFF, search: true, clipboard: 'label' },
    valueFormatter: ({ value }) => STAFF_LABEL.get(String(value)) ?? String(value ?? ''),
  },
  {
    key: 'kind',
    title: '区分',
    width: 90,
    editable: true,
    filterType: 'set',
    editor: { type: 'select', options: KIND_OPTIONS, clipboard: 'label' },
    valueFormatter: ({ value }) => KIND_LABEL.get(String(value)) ?? String(value ?? ''),
  },
  {
    key: 'start',
    title: '始業',
    width: 90,
    align: 'center',
    editable: true,
    filterType: 'auto',
    editor: { type: 'time', step: 15, strict: true },
  },
  {
    key: 'end',
    title: '終業',
    width: 90,
    align: 'center',
    editable: true,
    filterType: 'auto',
    editor: { type: 'time', step: 15, strict: true },
  },
  {
    key: 'rest',
    title: '休憩',
    width: 90,
    align: 'center',
    editable: true,
    editor: { type: 'time', picker: 'list', step: 30 },
  },
  {
    key: 'work',
    title: '実働',
    width: 90,
    align: 'right',
    editable: false,
    aggFunc: 'sum',
    getValue: (row) => workMinutes(row),
    valueFormatter: ({ value }) => formatMinutes(value),
  },
  {
    key: 'approvedAt',
    title: '承認日時',
    width: 170,
    editable: true,
    filterType: 'auto',
    editor: { type: 'datetime', timeInput: true, defaultTime: '09:00' },
  },
  {
    key: 'note',
    title: '備考',
    width: 200,
    editable: true,
    editor: { type: 'text' },
    editorForRow: (row) => NOTE_EDITORS[row.kind],
  },
];

let newSeq = 1;

declare global {
  interface Window {
    __app?: {
      grid: () => SpreadsheetGridHandle<Shift> | null;
      rows: () => Shift[];
      rowsChangeLog: Shift[][];
      serverLog: typeof getServerLog;
      serverRow: typeof getServerRow;
      summary: () => GridChangesSummary | null;
    };
  }
}

export function App() {
  const [rows, setRows] = useState<Shift[]>(initialRows);
  const [saving, setSaving] = useState(false);
  const [summary, setSummary] = useState<GridChangesSummary | null>(null);
  const [hasDraft, setHasDraft] = useState(false);
  const gridRef = useRef<SpreadsheetGridHandle<Shift>>(null);
  const rowsRef = useRef(rows);
  rowsRef.current = rows;
  const logRef = useRef<Shift[][]>([]);
  const summaryRef = useRef<GridChangesSummary | null>(null);

  const { setColorScheme } = useMantineColorScheme();
  const scheme = useComputedColorScheme('light');

  if (typeof window !== 'undefined' && !window.__app) {
    window.__app = {
      grid: () => gridRef.current,
      rows: () => rowsRef.current,
      rowsChangeLog: logRef.current,
      serverLog: getServerLog,
      serverRow: getServerRow,
      summary: () => summaryRef.current,
    };
  }

  const onRowsChange = useCallback((next: Shift[]) => {
    logRef.current.push(next);
    setRows(next);
  }, []);

  const rowKeyGetter = useCallback((row: Shift) => row.id, []);

  const createRow = useCallback(
    (): Shift => ({
      id: `new-${Date.now()}-${newSeq++}`,
      day: null,
      staffId: null,
      kind: 'work',
      start: null,
      end: null,
      rest: '01:00',
      approvedAt: null,
      note: '',
    }),
    [],
  );

  const canEditCell = useCallback(
    (_rowIndex: number, _colIndex: number, row: Shift, column: GridColumn<Shift>) =>
      !(OFF_KINDS.has(row.kind) && TIME_KEYS.has(column.key)),
    [],
  );

  const onChangesChange = useCallback((s: GridChangesSummary) => {
    summaryRef.current = s;
    setSummary(s);
  }, []);

  const save = async () => {
    const grid = gridRef.current;
    if (!grid) return;
    grid.commitNewRow();
    const invalid = grid.getInvalidCells();
    if (invalid.length > 0) {
      notifications.show({ color: 'yellow', title: '入力を確かめてください', message: `${invalid.length} か所に読めない値があります` });
      return;
    }
    const changes = grid.getChanges();
    setSaving(true);
    try {
      await saveShifts({
        insert: changes.added?.map(({ row }) => row) ?? [],
        update: changes.rows.map(({ rowKey, row, columnKeys }) => ({ id: String(rowKey), columnKeys, row })),
        delete: changes.removed?.map(({ rowKey }) => String(rowKey)) ?? [],
      });
      grid.markChangesSaved(changes);
      notifications.show({ color: 'green', title: '保存しました', message: `${changes.rowCount + (changes.addedCount ?? 0) + (changes.removedCount ?? 0)} 行` });
    } catch (e) {
      notifications.show({ color: 'red', title: '保存に失敗しました', message: e instanceof Error ? e.message : String(e) });
    } finally {
      setSaving(false);
    }
  };

  const unsavedTotal = (summary?.rowCount ?? 0) + (summary?.addedCount ?? 0) + (summary?.removedCount ?? 0);
  const newRow = useMemo(() => ({ onDraftChange: (d: Shift | null) => setHasDraft(d !== null) }), []);

  return (
    <AppShell header={{ height: 60 }} padding="md">
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between">
          <Group>
            <Title order={3}>シフトと勤怠(2026年11月)</Title>
            {unsavedTotal > 0 && (
              <Badge color="orange" data-testid="unsaved-badge">
                未保存 {unsavedTotal} 行
              </Badge>
            )}
          </Group>
          <Group>
            <Text size="sm" c="dimmed">
              {rows.length.toLocaleString()} 件
            </Text>
            <ActionIcon
              variant="default"
              size="lg"
              aria-label="ダークモード切り替え"
              data-testid="toggle-dark"
              onClick={() => setColorScheme(scheme === 'dark' ? 'light' : 'dark')}
            >
              {scheme === 'dark' ? '☀' : '☾'}
            </ActionIcon>
            <Button data-testid="save" loading={saving} disabled={unsavedTotal === 0 && !hasDraft} onClick={save}>
              保存
            </Button>
          </Group>
        </Group>
      </AppShell.Header>
      <AppShell.Main>
        <div style={{ height: 'calc(100vh - 60px - 32px)' }}>
          <SpreadsheetGrid
            ref={gridRef}
            rows={rows}
            onRowsChange={onRowsChange}
            columns={columns}
            rowKeyGetter={rowKeyGetter}
            createRow={createRow}
            newRow={newRow}
            canEditCell={canEditCell}
            trackChanges={{ rows: true }}
            onChangesChange={onChangesChange}
            excelShortcuts
            totalRow={{ label: '合計' }}
            theme={scheme}
            height="100%"
            ariaLabel="シフト表"
          />
        </div>
      </AppShell.Main>
    </AppShell>
  );
}
