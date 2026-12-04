import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActionIcon,
  Badge,
  Button,
  Group,
  SegmentedControl,
  Stack,
  Switch,
  Text,
  Title,
  Tooltip,
  useComputedColorScheme,
  useMantineColorScheme,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
  type GridColumnGroup,
  type GridRangeDecoration,
  type SpreadsheetGridHandle,
  type SpreadsheetGridProps,
} from '@ishibashi0112/spreadsheet-grid';
import { createBudgetRows, STATUSES, type BudgetRow } from './data';
import { getServerRow, saveBudget, saveLog, seedServer, setForceFail } from './fakeServer';
import { usePresence } from './presence';

// renderCell が呼ばれた回数(飾りを変えたときにセルを描き直していないかを見る)
export const renderCounter = { memo: 0 };

const yen = numberFormatter();

const quarterColumn = (key: 'q1' | 'q2' | 'q3' | 'q4', title: string): GridColumn<BudgetRow> => ({
  key,
  title,
  width: 110,
  align: 'right',
  editor: { type: 'number', min: 0 },
  valueFormatter: yen,
  aggFunc: 'sum',
  filterType: 'number',
});

const initialColumns: GridColumn<BudgetRow>[] = [
  { key: 'code', title: '科目コード', width: 120, pinned: 'left', readOnly: true, filterType: 'text' },
  { key: 'dept', title: '部門', width: 140, filterType: 'set', aggFunc: 'count' },
  { key: 'account', title: '科目', width: 160, filterType: 'text' },
  quarterColumn('q1', '1Q'),
  quarterColumn('q2', '2Q'),
  quarterColumn('q3', '3Q'),
  quarterColumn('q4', '4Q'),
  {
    key: 'total',
    title: '年計',
    width: 130,
    align: 'right',
    editable: false,
    getValue: (row) => {
      const values = [row.q1, row.q2, row.q3, row.q4].filter((v): v is number => typeof v === 'number');
      return values.length === 0 ? null : values.reduce((a, b) => a + b, 0);
    },
    valueFormatter: yen,
    aggFunc: 'sum',
    filterType: 'number',
  },
  {
    key: 'status',
    title: '状態',
    width: 120,
    pinned: 'right',
    editor: { type: 'select', options: STATUSES.map((s) => ({ value: s, label: s })) },
    filterType: 'set',
    conditionalFormat: {
      chips: { 下書き: 'neutral', 確認中: 'info', 要承認: 'warning', 承認済: 'good', 差戻し: 'critical' },
    },
  },
  {
    key: 'memo',
    title: 'メモ',
    width: 220,
    filterType: 'text',
    renderCell: (ctx) => {
      renderCounter.memo += 1;
      return <span>{String(ctx.value ?? '')}</span>;
    },
  },
];

const columnGroups: GridColumnGroup[] = [
  { key: 'h1', title: '上期', collapsible: true, children: ['q1', 'q2'] },
  { key: 'h2', title: '下期', collapsible: true, children: ['q3', 'q4'] },
];

const rowKeyGetter = (row: BudgetRow) => row.code;

// Mantine のライト / ダークをグリッドへ渡す(ドキュメントの書き方)
function Grid(props: SpreadsheetGridProps<BudgetRow>) {
  const scheme = useComputedColorScheme('light');
  return <SpreadsheetGrid {...props} theme={scheme} />;
}

const initialRows = createBudgetRows();
seedServer(initialRows);
const initialKeys = initialRows.map(rowKeyGetter);

// 「確認中」: 営業部の 4〜9 行目の 2Q〜3Q
const REVIEW_KEYS = initialKeys.slice(3, 9);

export default function App() {
  const gridRef = useRef<SpreadsheetGridHandle<BudgetRow>>(null);
  const [rows, setRows] = useState<BudgetRow[]>(initialRows);
  const [cols, setCols] = useState(initialColumns);
  const [unsaved, setUnsaved] = useState({ rowCount: 0, cellCount: 0 });
  const [saving, setSaving] = useState(false);
  const [aiCells, setAiCells] = useState<Map<string, string[]>>(new Map());
  const [motion, setMotion] = useState<'auto' | 'on' | 'off'>('auto');
  const [presenceOn, setPresenceOn] = useState(true);
  const [presenceFrozen, setPresenceFrozen] = useState(false);
  const [noMemo, setNoMemo] = useState(false);
  const [decorationsOn, setDecorationsOn] = useState(true);
  const [extra, setExtra] = useState<GridRangeDecoration[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const [lastSyncedAt, setLastSyncedAt] = useState(() => Date.now());
  const { setColorScheme } = useMantineColorScheme();
  const scheme = useComputedColorScheme('light');
  const presence = usePresence(initialKeys, presenceOn, presenceFrozen);

  // 「最終同期 n 秒前」の表示のため 1 秒ごとに描き直す
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const needsApproval = useMemo(() => rows.filter((row) => row.status === '要承認').map(rowKeyGetter), [rows]);

  const buildDecorations = (): GridRangeDecoration[] => {
    if (!decorationsOn) return [];
    const list: GridRangeDecoration[] = [
      { id: 'review', rowKeys: REVIEW_KEYS, columnKeys: ['q2', 'q3'], label: '確認中', color: '#d97706', fill: true },
      { id: 'approval', rowKeys: needsApproval, columnKeys: ['total', 'status'], label: '要承認', color: '#dc2626', lineStyle: 'dashed' },
    ];
    let first = true;
    for (const [columnKey, rowKeys] of aiCells) {
      list.push({ id: `ai-${columnKey}`, rowKeys, columnKeys: [columnKey], color: '#7c3aed', fill: true, ...(first ? { label: 'AI が修正' } : {}) });
      first = false;
    }
    for (const p of presence.list) {
      list.push({ id: `user-${p.userId}`, rowKeys: [p.rowKey], columnKeys: [p.columnKey], label: p.name, color: p.color });
    }
    return [...list, ...extra];
  };

  // eslint 的には毎回作るのと同じだが、useMemo で包む普通の書き方
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const memoDecorations = useMemo(buildDecorations, [decorationsOn, needsApproval, aiCells, presence.list, extra]);
  const rangeDecorations = noMemo ? buildDecorations() : memoDecorations;

  const save = useCallback(async () => {
    const grid = gridRef.current;
    if (!grid) return;
    if (grid.getInvalidCells().length > 0) {
      notifications.show({ color: 'red', title: '保存できません', message: '入力エラーのセルがあります' });
      return;
    }
    const changes = grid.getChanges();
    if (changes.rowCount === 0) return;
    setSaving(true);
    try {
      await saveBudget(changes.rows.map(({ rowKey, columnKeys, row }) => ({ code: String(rowKey), columnKeys: [...columnKeys], row })));
      grid.markChangesSaved(changes);
      setLastSyncedAt(Date.now());
      notifications.show({ color: 'teal', title: '保存しました', message: `${changes.rowCount} 行・${changes.cellCount} セル` });
    } catch (error) {
      notifications.show({ color: 'red', title: '保存に失敗しました', message: error instanceof Error ? error.message : String(error) });
    } finally {
      setSaving(false);
    }
  }, []);

  // AI(取り込み)で数十のセルを直し、直した所に飾りを付ける
  const importAi = useCallback(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const touched = new Map<string, string[]>();
    let seed = 7;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    grid.applyRows((prev) =>
      prev.map((row, index) => {
        if (index > 120 || row.status === '承認済' || rand() > 0.3) return row;
        const key = (['q1', 'q2', 'q3', 'q4'] as const)[Math.floor(rand() * 4)] ?? 'q1';
        const value = row[key];
        if (value == null) return row;
        const next = Math.round((value * (0.85 + rand() * 0.3)) / 10) * 10;
        touched.set(key, [...(touched.get(key) ?? []), row.code]);
        return { ...row, [key]: next };
      }),
    );
    setAiCells(touched);
    const total = [...touched.values()].reduce((a, b) => a + b.length, 0);
    notifications.show({ color: 'violet', title: 'AI の提案を取り込みました', message: `${total} セルを直しました` });
  }, []);

  // 自動テストから触るための入口
  useEffect(() => {
    (window as unknown as Record<string, unknown>).__app = {
      grid: () => gridRef.current,
      rows: () => rows,
      cols: () => cols,
      setCols,
      saveLog,
      getServerRow,
      setForceFail,
      placePresence: presence.place,
      setPresenceFrozen,
      setPresenceOn,
      setNoMemo,
      setDecorationsOn,
      setExtra,
      setMotion,
      renderCounter,
      decorations: () => rangeDecorations,
      aiCells: () => aiCells,
      importAi,
      save,
    };
  });

  const secondsAgo = Math.max(0, Math.round((now - lastSyncedAt) / 1000));

  return (
    <Stack gap="xs" p="md" h="100vh">
      <Group justify="space-between" wrap="nowrap">
        <Group gap="sm">
          <Title order={3}>2027 年度 部門予算の確認と承認</Title>
          <Badge variant="light" color={unsaved.rowCount ? 'orange' : 'gray'}>
            未保存 {unsaved.rowCount} 行・{unsaved.cellCount} セル
          </Badge>
          <Text size="xs" c="dimmed">
            最終同期 {secondsAgo} 秒前
          </Text>
        </Group>
        <Group gap="xs">
          {presence.list.map((p) => (
            <Tooltip key={p.userId} label={`${p.name} が編集中`}>
              <Badge color={p.color} variant="filled" size="sm">
                {p.name}
              </Badge>
            </Tooltip>
          ))}
        </Group>
      </Group>
      <Group gap="xs">
        <Button size="xs" loading={saving} disabled={unsaved.rowCount === 0} onClick={() => void save()} data-testid="save">
          保存
        </Button>
        <Button size="xs" variant="light" color="violet" onClick={importAi} data-testid="import-ai">
          AI の提案を取り込む
        </Button>
        <Button size="xs" variant="default" onClick={() => setAiCells(new Map())}>
          AI の印を消す
        </Button>
        <Button size="xs" variant="default" onClick={() => gridRef.current?.openFind()}>
          検索
        </Button>
        <Button size="xs" variant="default" onClick={() => gridRef.current?.revertChanges()}>
          変更をすべて取り消す
        </Button>
        <SegmentedControl size="xs" value={motion} onChange={(v) => setMotion(v as typeof motion)} data={['auto', 'on', 'off']} />
        <Switch size="xs" label="ほかの人" checked={presenceOn} onChange={(e) => setPresenceOn(e.currentTarget.checked)} />
        <Switch size="xs" label="飾り" checked={decorationsOn} onChange={(e) => setDecorationsOn(e.currentTarget.checked)} />
        <Switch size="xs" label="useMemo しない" checked={noMemo} onChange={(e) => setNoMemo(e.currentTarget.checked)} />
        <ActionIcon variant="default" aria-label="ダーク切り替え" onClick={() => setColorScheme(scheme === 'dark' ? 'light' : 'dark')} data-testid="toggle-dark">
          {scheme === 'dark' ? '☀' : '☾'}
        </ActionIcon>
      </Group>
      <div style={{ flex: 1, minHeight: 0 }}>
        <Grid
          ref={gridRef}
          rows={rows}
          onRowsChange={setRows}
          columns={cols}
          onColumnsChange={setCols}
          columnGroups={columnGroups}
          rowKeyGetter={rowKeyGetter}
          height="100%"
          totalRow
          trackChanges
          onChangesChange={({ rowCount, cellCount }) => setUnsaved({ rowCount, cellCount })}
          rangeDecorations={rangeDecorations}
          find
          motion={motion}
          enableContextMenu
          getContextMenuItems={(params) => [...(params.revertItems ?? [])]}
          ariaLabel="部門予算"
        />
      </div>
    </Stack>
  );
}
