import { useCallback, useMemo, useRef, useState } from 'react'
import {
  Alert,
  Badge,
  Button,
  Group,
  SegmentedControl,
  Text,
  Title,
  useComputedColorScheme,
  useMantineColorScheme,
  type MantineColorScheme,
} from '@mantine/core'
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
  type GridColumnGroup,
  type SpreadsheetGridHandle,
  type SpreadsheetGridProps,
  type FindChangeParams,
} from '@ishibashi0112/spreadsheet-grid'
import { REPS, STATUSES, createOrders, repLabel, type Order } from './data'
import { createFakeServer, type SavePayload } from './fakeServer'

const initialOrders = createOrders(2000)
const server = createFakeServer(initialOrders)

const yen = numberFormatter()

const columns: GridColumn<Order>[] = [
  { key: 'id', title: '受注番号', width: 130, pinned: 'left', editable: false, filterType: 'text' },
  {
    key: 'customer',
    title: '取引先',
    width: 200,
    filterType: 'text',
    aggFunc: 'count',
    validate: ({ value }) => String(value ?? '').trim() !== '' || '取引先は必須です',
    validationMode: 'reject',
  },
  {
    key: 'rep',
    title: '担当',
    width: 120,
    editor: { type: 'select', options: REPS, clipboard: 'label' },
    valueFormatter: ({ value }) => repLabel.get(String(value)) ?? String(value ?? ''),
    filterType: 'select',
    filterOptions: REPS,
  },
  { key: 'item', title: '品名', width: 220, filterType: 'text' },
  {
    key: 'qty',
    title: '数量',
    width: 90,
    align: 'right',
    editor: { type: 'number', min: 1, integer: true },
    filterType: 'number',
    aggFunc: 'sum',
  },
  {
    key: 'unitPrice',
    title: '単価',
    width: 110,
    align: 'right',
    editor: { type: 'number', min: 0 },
    valueFormatter: yen,
    filterType: 'number',
    aggFunc: 'avg',
  },
  {
    key: 'amount',
    title: '小計',
    width: 120,
    align: 'right',
    editable: false,
    getValue: (row) => (row.qty ?? 0) * (row.unitPrice ?? 0),
    valueFormatter: yen,
    aggFunc: 'sum',
  },
  {
    key: 'momRate',
    title: '前月比',
    width: 100,
    align: 'right',
    editor: { type: 'number' },
    valueFormatter: ({ value }) => (value == null || value === '' ? '' : `${Number(value) > 0 ? '+' : ''}${value}%`),
    conditionalFormat: { colorScale: { type: 'diverging', min: -30, mid: 0, max: 30 } },
    filterType: 'number',
  },
  {
    key: 'status',
    title: '状態',
    width: 120,
    editor: { type: 'select', options: STATUSES },
    conditionalFormat: {
      chips: { 受付: 'info', 手配中: 'warning', 出荷済: 'good', 保留: 'neutral', キャンセル: 'critical' },
    },
    filterType: 'select',
    filterOptions: STATUSES,
  },
  { key: 'dueDate', title: '納期', width: 130, editor: { type: 'date' }, filterType: 'date' },
  {
    key: 'note',
    title: '備考',
    width: 240,
    filterType: 'text',
    validate: ({ value }) => String(value ?? '').length <= 30 || '備考は 30 文字までです',
  },
]

const columnGroups: GridColumnGroup[] = [{ key: 'money', title: '金額', children: ['qty', 'unitPrice', 'amount', 'momRate'] }]

const rowKeyGetter = (row: Order) => row.id

// MantineProvider の内側で、実効のライト / ダークをグリッドへ渡す(ガイドの書き方)
function Grid(props: SpreadsheetGridProps<Order>) {
  const scheme = useComputedColorScheme('light')
  return <SpreadsheetGrid {...props} theme={scheme} />
}

type Message = { color: 'green' | 'red' | 'blue'; text: string }

export function App() {
  const gridRef = useRef<SpreadsheetGridHandle<Order>>(null)
  const [rows, setRows] = useState<Order[]>(initialOrders)
  const [unsaved, setUnsaved] = useState({ rowCount: 0, cellCount: 0 })
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<Message | null>(null)
  const [findLabel, setFindLabel] = useState('')
  const { colorScheme, setColorScheme } = useMantineColorScheme()

  const handleRowsChange = useCallback((next: Order[]) => {
    setRows(next)
    ;(window as unknown as { __rc1RowsChanges: number }).__rc1RowsChanges =
      ((window as unknown as { __rc1RowsChanges?: number }).__rc1RowsChanges ?? 0) + 1
  }, [])

  const save = async () => {
    const grid = gridRef.current
    if (!grid) return
    const changes = grid.getChanges()
    if (changes.rowCount === 0) return
    const changed = new Set(changes.rows.flatMap((c) => c.columnKeys.map((k) => `${String(c.rowKey)}:${k}`)))
    const invalid = grid.getInvalidCells().filter((cell) => changed.has(`${String(cell.rowKey)}:${cell.columnKey}`))
    if (invalid.length > 0) {
      setMessage({ color: 'red', text: `入力に誤りのあるセルが ${invalid.length} 個あります` })
      return
    }
    const payload: SavePayload[] = changes.rows.map(({ rowKey, columnKeys, row }) => ({
      id: String(rowKey),
      columnKeys,
      row,
    }))
    setSaving(true)
    try {
      const result = await server.saveOrders(payload)
      const saved = new Set(result.savedIds)
      grid.markChangesSaved({ rows: changes.rows.filter((c) => saved.has(String(c.rowKey))) })
      setMessage({ color: 'green', text: `${result.savedIds.length} 件の受注を保存しました` })
    } catch (e) {
      setMessage({ color: 'red', text: e instanceof Error ? e.message : String(e) })
    } finally {
      setSaving(false)
    }
  }

  const fixCompanyNames = async () => {
    const grid = gridRef.current
    if (!grid) return
    grid.openFind({ query: '(株)', replace: true })
    const { replaced, skipped } = (await grid.replaceAll('株式会社')) ?? { replaced: 0, skipped: 0 }
    setMessage({ color: 'blue', text: `${replaced} 件を置換、${skipped} 件は飛ばしました` })
  }

  const onFindChange = useCallback(({ matchCount, currentIndex, truncated, open }: FindChangeParams) => {
    setFindLabel(open ? `${currentIndex == null ? 0 : currentIndex + 1} / ${matchCount}${truncated ? '+' : ''}` : '')
  }, [])

  // 動作確認用(Playwright から読む)
  ;(window as unknown as Record<string, unknown>).__rc1 = useMemo(
    () => ({ server, grid: () => gridRef.current }),
    [],
  )
  ;(window as unknown as Record<string, unknown>).__rc1Rows = rows

  return (
    <div className="app">
      <div className="app-header">
        <Group justify="space-between" wrap="nowrap">
          <Group gap="sm">
            <Title order={3}>受注一覧</Title>
            <Badge color={unsaved.rowCount > 0 ? 'orange' : 'gray'} variant="light" data-testid="unsaved-badge">
              未保存 {unsaved.rowCount} 行・{unsaved.cellCount} セル
            </Badge>
            {findLabel && <Text size="sm" c="dimmed" data-testid="find-label">検索 {findLabel}</Text>}
          </Group>
          <Group gap="xs">
            <Button variant="default" onClick={() => gridRef.current?.openFind({ replace: true })}>
              置換
            </Button>
            <Button variant="default" onClick={() => void fixCompanyNames()} data-testid="fix-company">
              社名を一括で直す
            </Button>
            <SegmentedControl
              size="xs"
              value={colorScheme}
              onChange={(v) => setColorScheme(v as MantineColorScheme)}
              data={[
                { label: 'ライト', value: 'light' },
                { label: 'ダーク', value: 'dark' },
                { label: '自動', value: 'auto' },
              ]}
            />
            <Button onClick={() => void save()} loading={saving} disabled={unsaved.rowCount === 0} data-testid="save">
              保存
            </Button>
          </Group>
        </Group>
        {message && (
          <Alert color={message.color} mt="xs" p="xs" withCloseButton onClose={() => setMessage(null)} data-testid="message">
            {message.text}
          </Alert>
        )}
      </div>
      <div className="grid-wrap">
        <Grid
          ref={gridRef}
          rows={rows}
          onRowsChange={handleRowsChange}
          columns={columns}
          columnGroups={columnGroups}
          rowKeyGetter={rowKeyGetter}
          height="100%"
          find={{ replace: true }}
          onFindChange={onFindChange}
          copyFormat="rich"
          copyHeaders
          trackChanges
          onChangesChange={setUnsaved}
          totalRow
          ariaLabel="受注一覧"
        />
      </div>
    </div>
  )
}
