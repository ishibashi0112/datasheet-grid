import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActionIcon,
  Badge,
  Button,
  Group,
  Loader,
  Select,
  Stack,
  Text,
  TextInput,
  Title,
  useComputedColorScheme,
  useMantineColorScheme,
} from '@mantine/core';
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
  type GridColumnGroup,
  type GridFilterState,
  type GridState,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import { SUPPLIERS, type Part } from './data';
import { fetchParts, saveParts } from './fakeServer';

const VIEWS_KEY = 'parts-inventory-views';
const params = new URLSearchParams(location.search);
const ANIMATE = params.get('animate') !== '0';
const MOTION = (params.get('motion') as 'on' | 'off' | null) ?? 'auto';

type SavedViews = Record<string, GridState>;

function readViews(): SavedViews {
  try {
    const raw = localStorage.getItem(VIEWS_KEY);
    return raw ? (JSON.parse(raw) as SavedViews) : {};
  } catch {
    return {};
  }
}

const yen = numberFormatter();

const defaultColumns: GridColumn<Part>[] = [
  { key: 'code', title: '品番', width: 110, pinned: 'left', filterType: 'textSet', editable: false },
  {
    key: 'name',
    title: '品名',
    width: 200,
    filterType: 'text',
    headerFilter: { operators: false },
  },
  { key: 'category', title: '区分', width: 110, filterType: 'set' },
  {
    key: 'price',
    title: '単価',
    width: 120,
    align: 'right',
    filterType: 'numberSet',
    editor: { type: 'number', min: 0 },
    valueFormatter: yen,
  },
  {
    key: 'stock',
    title: '在庫',
    width: 100,
    align: 'right',
    filterType: 'number',
    editor: { type: 'number', min: 0, integer: true },
  },
  { key: 'arrival', title: '入荷日', width: 130, filterType: 'dateSet', editor: { type: 'date' } },
  {
    key: 'supplier',
    title: '仕入先',
    width: 150,
    filterType: 'custom',
    // 仕入先は名前・よみがな・仕入先コードのどれでも探せる
    filterFn: (row, filter) => {
      const f = filter as { kind: 'custom'; value?: unknown };
      const q = String(f.value ?? '').trim().toLowerCase();
      if (!q) return true;
      const s = SUPPLIERS.find((x) => x.name === row.supplier);
      return [row.supplier, s?.kana ?? '', s?.code ?? ''].some((t) => t.toLowerCase().includes(q));
    },
    editor: { type: 'select', options: SUPPLIERS.map((s) => ({ value: s.name, label: s.name })) },
  },
  { key: 'memo', title: 'メモ', width: 160, filterType: 'text', headerFilter: false },
  {
    key: 'status',
    title: '状態',
    width: 100,
    pinned: 'right',
    filterType: 'select',
    editor: {
      type: 'select',
      options: [
        { value: '在庫あり', label: '在庫あり' },
        { value: '残少', label: '残少' },
        { value: '欠品', label: '欠品' },
        { value: '廃番', label: '廃番' },
      ],
    },
  },
];

const columnGroups: GridColumnGroup[] = [
  { key: 'item', title: '品目', children: ['name', 'category'] },
  { key: 'priceStock', title: '価格・在庫', children: ['price', 'stock'] },
  { key: 'arrival', title: '入荷', children: ['arrival', 'supplier'] },
];

declare global {
  interface Window {
    __grid?: SpreadsheetGridHandle<Part> | null;
    __filterLog?: GridFilterState[];
    __rows?: Part[];
  }
}

export default function App() {
  const gridRef = useRef<SpreadsheetGridHandle<Part>>(null);
  const [rows, setRows] = useState<Part[]>([]);
  const [loading, setLoading] = useState(true);
  const [columns, setColumns] = useState(defaultColumns);
  const [views, setViews] = useState<SavedViews>(readViews);
  const [viewName, setViewName] = useState('');
  const [selectedView, setSelectedView] = useState<string | null>(null);
  const [lastFilters, setLastFilters] = useState<GridFilterState | null>(null);
  const [unsaved, setUnsaved] = useState(0);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const { setColorScheme } = useMantineColorScheme();
  const scheme = useComputedColorScheme('light');

  useEffect(() => {
    let alive = true;
    fetchParts().then((data) => {
      if (!alive) return;
      setRows(data);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    window.__rows = rows;
  }, [rows]);

  const handleRef = useCallback((handle: SpreadsheetGridHandle<Part> | null) => {
    gridRef.current = handle;
    window.__grid = handle;
  }, []);

  const saveView = () => {
    const state = gridRef.current?.getState();
    if (!state || !viewName.trim()) return;
    const next = { ...views, [viewName.trim()]: state };
    localStorage.setItem(VIEWS_KEY, JSON.stringify(next));
    setViews(next);
    setSelectedView(viewName.trim());
    setMessage(`表示「${viewName.trim()}」を保存しました`);
    setViewName('');
  };

  const applyView = (name: string | null) => {
    setSelectedView(name);
    if (!name) return;
    const state = views[name];
    if (state) {
      gridRef.current?.applyState(state);
      setMessage(`表示「${name}」を呼び出しました`);
    }
  };

  const save = async () => {
    const grid = gridRef.current;
    if (!grid || grid.getInvalidCells().length > 0) {
      setMessage('入力に誤りのあるセルがあります');
      return;
    }
    const changes = grid.getChanges();
    if (changes.rowCount === 0) return;
    setSaving(true);
    try {
      await saveParts(changes.rows.map(({ row }) => row));
      grid.markChangesSaved(changes);
      setMessage(`${changes.rowCount} 行を保存しました`);
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const filterSummary = useMemo(() => JSON.stringify(lastFilters?.columnFilters ?? {}, null, 1), [lastFilters]);

  return (
    <Stack p="md" gap="sm" h="100vh">
      <Group justify="space-between">
        <Title order={3}>部品の在庫表</Title>
        <Group gap="xs">
          <Badge color={unsaved > 0 ? 'orange' : 'gray'} data-testid="unsaved">
            未保存 {unsaved} 行
          </Badge>
          <Button size="xs" onClick={() => void save()} disabled={unsaved === 0 || saving} loading={saving}>
            保存
          </Button>
          <ActionIcon
            variant="default"
            aria-label="配色を切り替える"
            onClick={() => setColorScheme(scheme === 'dark' ? 'light' : 'dark')}
          >
            {scheme === 'dark' ? '☀' : '☾'}
          </ActionIcon>
        </Group>
      </Group>
      <Group gap="xs" align="end">
        <TextInput
          size="xs"
          label="表示の名前"
          placeholder="例: 欠品の電装"
          value={viewName}
          onChange={(e) => setViewName(e.currentTarget.value)}
          data-testid="view-name"
        />
        <Button size="xs" variant="light" onClick={saveView} disabled={!viewName.trim()}>
          表示を保存
        </Button>
        <Select
          size="xs"
          label="表示を呼び出す"
          placeholder="保存した表示"
          data={Object.keys(views)}
          value={selectedView}
          onChange={setSelectedView}
          onOptionSubmit={applyView}
          allowDeselect={false}
          data-testid="view-select"
          w={200}
        />
        <Button size="xs" variant="subtle" onClick={() => gridRef.current?.applyState({ filters: { globalText: '', columnFilters: {} } })}>
          条件をすべて外す
        </Button>
        <Button size="xs" variant="subtle" onClick={() => gridRef.current?.openFilterManager()}>
          フィルター管理
        </Button>
        {loading && <Loader size="xs" />}
        {message && (
          <Text size="xs" c="dimmed" data-testid="message">
            {message}
          </Text>
        )}
      </Group>
      <div style={{ flex: 1, minHeight: 0 }}>
        <SpreadsheetGrid
          ref={handleRef}
          className="parts-grid"
          theme={scheme}
          rows={rows}
          onRowsChange={setRows}
          rowKeyGetter={rowKey}
          columns={columns}
          onColumnsChange={setColumns}
          columnGroups={columnGroups}
          headerFilters={{ operators: true }}
          showFilterChipBar
          filterConditions={2}
          trackChanges
          onChangesChange={({ rowCount }) => setUnsaved(rowCount)}
          find
          excelShortcuts
          enableRowSelection
          loading={loading}
          animateRows={ANIMATE}
          motion={MOTION}
          height="100%"
          ariaLabel="部品の在庫"
          onFiltersChange={(filters) => {
            (window.__filterLog ??= []).push(filters);
            setLastFilters(filters);
          }}
        />
      </div>
      <Group gap="xs" align="start">
        <TextInput size="xs" label="作業メモ(グリッドの外の入力欄)" data-testid="outside-input" w={300} />
        <Text component="pre" size="xs" style={{ maxHeight: 90, overflow: 'auto', margin: 0, flex: 1 }} data-testid="filter-json">
          {filterSummary}
        </Text>
      </Group>
    </Stack>
  );
}

function rowKey(row: Part) {
  return row.id;
}
