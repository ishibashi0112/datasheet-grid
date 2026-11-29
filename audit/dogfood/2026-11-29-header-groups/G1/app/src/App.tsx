import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Badge,
  Button,
  Group,
  SegmentedControl,
  Switch,
  Text,
  Title,
  useComputedColorScheme,
  useMantineColorScheme,
} from '@mantine/core'
import {
  SpreadsheetGrid,
  restoreColumnsFromState,
  type ColumnGroupOpenChangeParams,
  type GridCellRef,
  type GridState,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid'
import { createItems, type Item } from './data'
import { buildColumnGroups, columnGroups, columnGroupsNoQuarters, defaultColumns } from './columns'

const STORAGE_KEY = 'g1-stock-grid'
const NO_GROUPS = new URLSearchParams(location.search).has('nogroups')
const INLINE = new URLSearchParams(location.search).has('inline')

function loadSaved(): GridState | undefined {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as GridState) : undefined
  } catch {
    return undefined
  }
}

declare global {
  interface Window {
    __grid?: SpreadsheetGridHandle<Item> | null
    __events?: ColumnGroupOpenChangeParams[]
    __stateChanges?: number
    __rows?: Item[]
    __active?: GridCellRef<Item> | null
  }
}

export function App() {
  const [rows, setRows] = useState(() => createItems(3000))
  const [initialState] = useState(loadSaved)
  const [columns, setColumns] = useState(() => restoreColumnsFromState(defaultColumns, initialState))
  const [groupRowHeight, setGroupRowHeight] = useState('26')
  const [quarters, setQuarters] = useState(true)
  const [events, setEvents] = useState<string[]>([])
  const [active, setActive] = useState<GridCellRef<Item> | null>(null)
  const [closed, setClosed] = useState<readonly string[]>(initialState?.closedColumnGroups ?? [])
  const gridRef = useRef<SpreadsheetGridHandle<Item>>(null)
  const { setColorScheme, colorScheme } = useMantineColorScheme()
  const scheme = useComputedColorScheme('light')

  useEffect(() => {
    window.__rows = rows
  }, [rows])

  const setGridRef = useCallback((h: SpreadsheetGridHandle<Item> | null) => {
    gridRef.current = h
    window.__grid = h
  }, [])

  const onGroupOpenChange = useCallback((p: ColumnGroupOpenChangeParams) => {
    ;(window.__events ??= []).push(p)
    setClosed(p.closedGroups)
    setEvents((prev) => [`${p.groupKey} → ${p.open ? '開' : '閉'}(閉じている: ${p.closedGroups.join(', ') || 'なし'})`, ...prev].slice(0, 5))
  }, [])

  const onStateChange = useCallback((state: GridState) => {
    window.__stateChanges = (window.__stateChanges ?? 0) + 1
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  }, [])

  const tokyoClosed = closed.includes('tokyo')
  const activeText = useMemo(() => {
    if (!active) return '—'
    return `${active.row.code} / ${active.column.title ?? active.columnKey} = ${String(active.value ?? '')}`
  }, [active])

  return (
    <div className="app">
      <Group p="sm" justify="space-between" wrap="wrap" gap="xs">
        <Group gap="xs">
          <Title order={4}>倉庫別の月次在庫(2026 年度)</Title>
          <Badge variant="light">{rows.length.toLocaleString()} 品目</Badge>
        </Group>
        <Group gap="xs">
          <Button size="xs" variant="default" data-testid="toggle-tokyo" onClick={() => gridRef.current?.setColumnGroupOpen('tokyo', tokyoClosed)}>
            東京倉庫を{tokyoClosed ? '開く' : '閉じる'}
          </Button>
          <Button
            size="xs"
            variant="default"
            data-testid="close-quarters"
            onClick={() => {
              for (const w of ['tokyo', 'osaka', 'fukuoka', 'sapporo']) for (const q of ['q1', 'q2', 'q3']) gridRef.current?.setColumnGroupOpen(`${w}_${q}`, false)
            }}
          >
            第1〜3四半期を閉じる
          </Button>
          <Button size="xs" variant="default" data-testid="open-all" onClick={() => gridRef.current?.applyState({ closedColumnGroups: [] })}>
            すべて開く
          </Button>
          <Button
            size="xs"
            variant="default"
            data-testid="restore"
            onClick={() => {
              const saved = loadSaved()
              if (saved) gridRef.current?.applyState(saved)
            }}
          >
            保存した表示に戻す
          </Button>
          <Button
            size="xs"
            variant="subtle"
            color="red"
            data-testid="reset"
            onClick={() => {
              localStorage.removeItem(STORAGE_KEY)
              location.reload()
            }}
          >
            表示をリセット
          </Button>
          <Button size="xs" data-testid="csv" onClick={() => gridRef.current?.downloadCsv('stock.csv', { includeColumnGroups: true })}>
            CSV
          </Button>
        </Group>
        <Group gap="xs">
          <Switch size="xs" data-testid="quarters" label="四半期の段" checked={quarters} onChange={(e) => setQuarters(e.currentTarget.checked)} />
          <Text size="xs">段の高さ</Text>
          <SegmentedControl size="xs" data-testid="group-height" value={groupRowHeight} onChange={setGroupRowHeight} data={['22', '26', '34']} />
          <SegmentedControl
            size="xs"
            data-testid="scheme"
            value={colorScheme}
            onChange={(v) => setColorScheme(v as 'light' | 'dark' | 'auto')}
            data={[
              { value: 'light', label: 'ライト' },
              { value: 'dark', label: 'ダーク' },
              { value: 'auto', label: '自動' },
            ]}
          />
        </Group>
      </Group>
      <Group px="sm" pb={4} gap="lg">
        <Text size="xs" data-testid="active">
          アクティブ: {activeText}
        </Text>
        <div className="log" data-testid="log">
          {events.map((e, i) => (
            <div key={i}>{e}</div>
          ))}
        </div>
      </Group>
      <div className="grid-area">
        <SpreadsheetGrid
          ref={setGridRef}
          rows={rows}
          columns={columns}
          onRowsChange={setRows}
          onColumnsChange={setColumns}
          rowKeyGetter={(row) => row.id}
          columnGroups={NO_GROUPS ? undefined : INLINE ? buildColumnGroups(quarters) : quarters ? columnGroups : columnGroupsNoQuarters}
          columnGroupHeaderHeight={Number(groupRowHeight)}
          headerHeight={34}
          onColumnGroupOpenChange={onGroupOpenChange}
          initialState={initialState}
          onStateChange={onStateChange}
          onActiveCellChange={(c) => {
            window.__active = c
            setActive(c)
          }}
          height="100%"
          theme={scheme}
          totalRow={{ label: '合計' }}
          fillHandle
          find
        />
      </div>
    </div>
  )
}
