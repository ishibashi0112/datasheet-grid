import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActionIcon,
  Alert,
  Autocomplete,
  Badge,
  Button,
  Group,
  Loader,
  Modal,
  Stack,
  Switch,
  Text,
  Textarea,
  Title,
  useComputedColorScheme,
  useMantineColorScheme,
} from '@mantine/core';
import {
  SpreadsheetGrid,
  numberFormatter,
  numberParser,
  type CellValueFormatter,
  type GridColumn,
  type GridState,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import type { Dept, DeptStatus } from './data';
import { fetchDepts, saveDepts, serverOptions } from './fakeServer';

const STATE_KEY = 'dept-budget-grid';
const params = new URLSearchParams(location.search);

const STATUS_OPTIONS: { value: DeptStatus; label: DeptStatus }[] = [
  { value: '計画中', label: '計画中' },
  { value: '承認待ち', label: '承認待ち' },
  { value: '承認済み', label: '承認済み' },
  { value: '凍結', label: '凍結' },
];

const intFmt = numberFormatter({ maximumFractionDigits: 0 });
const yen: CellValueFormatter<Dept> = (params) => {
  const text = intFmt(params);
  return text === '' ? '' : `¥${text}`;
};
const yenParser = numberParser({ strip: ['¥', '￥', '円'] });

const rateOf = (actual: number | null, budget: number | null) =>
  budget != null && budget !== 0 && actual != null ? actual / budget : null;

const percent: CellValueFormatter<Dept> = ({ value }) =>
  typeof value === 'number' ? `${(value * 100).toFixed(1)}%` : '';

// rowKeyGetter はコンポーネントの外で定義(ドキュメントのすすめ)
const rowKeyGetter = (row: Dept) => row.id;
const getParentKey = (row: Dept) => row.parentId;

const columns: GridColumn<Dept>[] = [
  { key: 'name', title: '部署名', width: 260, filterType: 'text' },
  { key: 'manager', title: '責任者', width: 120, filterType: 'text' },
  {
    key: 'headcount',
    title: '人数',
    width: 80,
    align: 'right',
    aggFunc: 'sum',
    editor: { type: 'number', min: 0, integer: true },
    filterType: 'number',
  },
  {
    key: 'budget',
    title: '予算',
    width: 150,
    align: 'right',
    aggFunc: 'sum',
    valueFormatter: yen,
    editor: { type: 'number', min: 0 },
    parseClipboardValue: yenParser,
    filterType: 'number',
  },
  {
    key: 'actual',
    title: '実績',
    width: 150,
    align: 'right',
    aggFunc: 'sum',
    valueFormatter: yen,
    editor: { type: 'number', min: 0 },
    parseClipboardValue: yenParser,
    filterType: 'number',
  },
  {
    key: 'rate',
    title: '消化率',
    width: 90,
    align: 'right',
    editable: false,
    getValue: (row) => rateOf(row.actual, row.budget),
    valueFormatter: percent,
    ...(params.get('rateAgg') === '1'
      ? {
          aggFunc: ({ rows }: { rows: readonly Dept[] }) => {
            let a = 0;
            let b = 0;
            for (const row of rows) {
              a += row.actual ?? 0;
              b += row.budget ?? 0;
            }
            return b === 0 ? null : a / b;
          },
        }
      : {}),
  },
  {
    key: 'status',
    title: '状態',
    width: 110,
    editor: { type: 'select', options: STATUS_OPTIONS },
    filterType: 'select',
    filterOptions: STATUS_OPTIONS,
  },
  { key: 'memo', title: 'メモ', width: 220 },
];

function loadSavedState(): GridState | null {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    return raw ? (JSON.parse(raw) as GridState) : null;
  } catch {
    return null;
  }
}

export function App() {
  const gridRef = useRef<SpreadsheetGridHandle<Dept>>(null);
  const [rows, setRows] = useState<Dept[] | null>(null);
  const [unsaved, setUnsaved] = useState({ rowCount: 0, cellCount: 0 });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ color: string; text: string } | null>(null);
  const [failSave, setFailSave] = useState(false);
  const [search, setSearch] = useState('');
  const [csv, setCsv] = useState<string | null>(null);
  const [saved] = useState(loadSavedState);
  const scheme = useComputedColorScheme('light');
  const { setColorScheme } = useMantineColorScheme();

  useEffect(() => {
    let alive = true;
    void fetchDepts().then((data) => {
      if (alive) setRows(data);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    serverOptions.failSave = failSave;
  }, [failSave]);

  // テスト用に外から覗けるようにしておく
  useEffect(() => {
    (window as unknown as { __app: unknown }).__app = {
      grid: () => gridRef.current,
      rows: () => rows,
    };
  }, [rows]);

  // 部署の道筋(Autocomplete の候補)
  const pathIndex = useMemo(() => {
    const byId = new Map((rows ?? []).map((row) => [row.id, row]));
    const pathOf = (row: Dept) => {
      const names: string[] = [];
      let cur: Dept | undefined = row;
      let guard = 0;
      while (cur && guard < 10) {
        names.unshift(cur.name);
        cur = cur.parentId ? byId.get(cur.parentId) : undefined;
        guard += 1;
      }
      return names.slice(1).join(' › ') || names.join('');
    };
    const map = new Map<string, string>();
    for (const row of rows ?? []) map.set(pathOf(row), row.id);
    return map;
  }, [rows]);
  const pathOptions = useMemo(() => [...pathIndex.keys()], [pathIndex]);

  const reveal = useCallback(
    (path: string) => {
      const id = pathIndex.get(path);
      const grid = gridRef.current;
      if (!id || !grid) return;
      grid.revealRow(id);
      // 見せた行のセルを選ぶ
      const selectIt = () => {
        const viewRow = grid.getViewRowIndex(id);
        const col = grid.getColIndex('name');
        (window as unknown as { __revealLog: unknown[] }).__revealLog ??= [];
        (window as unknown as { __revealLog: unknown[] }).__revealLog.push({ id, viewRow, col });
        if (viewRow >= 0 && col >= 0) {
          grid.selectCell(viewRow, col);
          grid.focus();
        }
      };
      if (params.get('revealFix') === '1') requestAnimationFrame(selectIt);
      else selectIt();
    },
    [pathIndex],
  );

  const save = async () => {
    const grid = gridRef.current;
    if (!grid) return;
    if (grid.getInvalidCells().length > 0) {
      setMessage({ color: 'red', text: '入力に誤りがあるセルがあります' });
      return;
    }
    const changes = grid.getChanges();
    if (changes.rowCount === 0) return;
    setSaving(true);
    setMessage(null);
    try {
      await saveDepts(changes.rows.map(({ rowKey, columnKeys, row }) => ({ id: String(rowKey), columnKeys, row })));
      grid.markChangesSaved(changes);
      setMessage({ color: 'teal', text: `${changes.rowCount} 部署(${changes.cellCount} セル)を保存しました` });
    } catch (error) {
      setMessage({ color: 'red', text: error instanceof Error ? error.message : '保存に失敗しました' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Stack gap="xs" p="md" h="100vh">
      <Group justify="space-between">
        <Title order={3}>部署別の予算表(2027 年度)</Title>
        <Group gap="xs">
          <Switch label="保存を失敗させる" checked={failSave} onChange={(e) => setFailSave(e.currentTarget.checked)} data-testid="fail-switch" />
          <ActionIcon
            variant="default"
            aria-label="ダークモード切り替え"
            data-testid="scheme-toggle"
            onClick={() => setColorScheme(scheme === 'dark' ? 'light' : 'dark')}
          >
            {scheme === 'dark' ? '☀' : '☾'}
          </ActionIcon>
        </Group>
      </Group>
      <Group gap="xs">
        <Button variant="default" size="xs" onClick={() => gridRef.current?.expandAllTreeRows()} data-testid="expand-all">
          全部開く
        </Button>
        <Button variant="default" size="xs" onClick={() => gridRef.current?.collapseAllTreeRows()} data-testid="collapse-all">
          全部閉じる
        </Button>
        <Autocomplete
          size="xs"
          w={360}
          placeholder="部署を探す(例: 第一営業部)"
          data={pathOptions}
          limit={30}
          value={search}
          onChange={setSearch}
          onOptionSubmit={(value) => {
            reveal(value);
          }}
          data-testid="dept-search"
        />
        <Button
          size="xs"
          onClick={() => void save()}
          loading={saving}
          disabled={unsaved.rowCount === 0}
          data-testid="save"
        >
          保存
          {unsaved.rowCount > 0 && (
            <Badge ml={6} size="xs" color="yellow" variant="filled">
              {unsaved.rowCount}
            </Badge>
          )}
        </Button>
        <Button
          size="xs"
          variant="light"
          onClick={() => setCsv(gridRef.current?.exportCsv({ treeIndent: true }) ?? '')}
          data-testid="csv"
        >
          CSV を見る
        </Button>
        <Button
          size="xs"
          variant="light"
          onClick={() => gridRef.current?.downloadCsv('部署予算.csv', { treeIndent: true, includeTotalRow: true })}
          data-testid="csv-download"
        >
          CSV を保存
        </Button>
        {message && (
          <Text size="sm" c={message.color} data-testid="message">
            {message.text}
          </Text>
        )}
      </Group>
      {unsaved.rowCount > 0 && (
        <Alert color="yellow" p={6} data-testid="unsaved-alert">
          未保存の変更が {unsaved.rowCount} 部署・{unsaved.cellCount} セルあります
        </Alert>
      )}
      <div style={{ flex: 1, minHeight: 0 }}>
        {rows === null && params.get('mountEarly') !== '1' ? (
          <Group justify="center" p="xl">
            <Loader />
            <Text>部署を読み込んでいます…</Text>
          </Group>
        ) : (
          <SpreadsheetGrid
            ref={gridRef}
            rows={rows ?? []}
            onRowsChange={setRows}
            columns={columns}
            rowKeyGetter={rowKeyGetter}
            treeData={params.get('flat') === '1' ? undefined : { getParentKey, column: 'name', defaultOpenDepth: 3 }}
            totalRow={{ label: '全社合計' }}
            trackChanges
            onChangesChange={setUnsaved}
            find
            fillHandle
            enableContextMenu
            getContextMenuItems={(p) => [
              ...(p.revertItems ?? []),
              ...(p.revertItems?.length ? [{ kind: 'separator' as const, id: 'sep' }] : []),
              { id: 'csv', label: 'CSV を見る', onSelect: () => setCsv(gridRef.current?.exportCsv({ treeIndent: true }) ?? '') },
            ]}
            initialState={saved ?? undefined}
            onStateChange={(state) => localStorage.setItem(STATE_KEY, JSON.stringify(state))}
            theme={scheme}
            height="100%"
            ariaLabel="部署別の予算"
            onActiveCellChange={(cell) => {
              (window as unknown as { __ac: unknown }).__ac = cell && { rowKey: cell.rowKey, columnKey: cell.columnKey, value: cell.value };
            }}
            onTreeRowOpenChange={(p) => {
              const w = window as unknown as { __open: unknown[] };
              (w.__open ??= []).push(p);
            }}
          />
        )}
      </div>
      <Modal opened={csv !== null} onClose={() => setCsv(null)} title="CSV(字下げつき)" size="xl">
        <Textarea value={csv ?? ''} readOnly autosize minRows={10} maxRows={24} styles={{ input: { fontFamily: 'monospace' } }} data-testid="csv-text" />
      </Modal>
    </Stack>
  );
}
