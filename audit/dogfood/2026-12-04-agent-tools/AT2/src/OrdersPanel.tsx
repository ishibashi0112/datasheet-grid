import { useCallback, useEffect, useRef, useState } from 'react'
import { Badge, Button, Code, Group, Modal, Paper, ScrollArea, Stack, Text, useComputedColorScheme } from '@mantine/core'
import type { GridColumn, ServerSideDataSource, SpreadsheetGridHandle, SpreadsheetGridProps } from '@ishibashi0112/spreadsheet-grid/lite'
import {
  GridAskBar,
  registerGridAgentTools,
  useGridAgentTools,
  type GridAgentConfirmRequest,
  type GridAgentToolCall,
  type GridAsk,
} from '@ishibashi0112/spreadsheet-grid/ai'
import { gridAskLocaleTextEn, localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en'
import { OrdersGrid, OrdersGridNoExport } from './grids'
import { initialColumns } from './columns'
import { TOTAL_ORDERS, fetchOrders, saveOrders, type Order } from './fakeServer'

const params = new URLSearchParams(window.location.search)
const variant = params.get('features')
const askBeforeWriting = params.get('confirm') !== '0'
const BaseGrid = variant === 'noexport' ? OrdersGridNoExport : OrdersGrid

// ?wrap=1: the wrapper from the "design systems" guide (Mantine), without forwardRef
function MantineGrid(props: SpreadsheetGridProps<Order>) {
  const scheme = useComputedColorScheme('light')
  return <BaseGrid {...props} theme={scheme} />
}
const Grid = params.get('wrap') === '1' ? MantineGrid : BaseGrid

// Created once (re-creating it reloads everything)
const dataSource: ServerSideDataSource<Order> = {
  getRows: ({ startIndex, endIndex, query, signal }) => fetchOrders({ startIndex, endIndex, query, signal }),
  updateRows: async ({ updates }) => {
    ;(window as unknown as { __updates: unknown[] }).__updates.push(updates)
    await saveOrders(updates.map((update) => update.row))
  },
  initialRowCount: TOTAL_ORDERS,
}
;(window as unknown as { __updates: unknown[] }).__updates = []

// Stand-in for "my server → AI". Answers a couple of canned requests.
const ask: GridAsk = async (request, { signal }) => {
  ;(window as unknown as { __askRequests: unknown[] }).__askRequests.push(request)
  await new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, 400)
    signal.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(signal.reason)
    })
  })
  const text = request.text.toLowerCase()
  if (text.includes('shipped')) {
    return {
      mode: 'replace',
      filters: [{ column: 'status', op: 'in', value: null, values: ['Shipped'], to: null }],
      sort: [{ column: 'amount', direction: 'desc' }],
      search: null,
      hide: [],
      show: [],
      unsupported: null,
    }
  }
  return { mode: 'replace', filters: [], sort: [], search: request.text, hide: [], show: [], unsupported: null }
}
;(window as unknown as { __askRequests: unknown[] }).__askRequests = []

type PendingConfirm = { summary: string; count: number; resolve: (ok: boolean) => void }

export function OrdersPanel() {
  const gridRef = useRef<SpreadsheetGridHandle<Order>>(null)
  const scheme = useComputedColorScheme('light')
  const [columns, setColumns] = useState<GridColumn<Order>[]>(initialColumns)
  const [showGrid, setShowGrid] = useState(true)
  const [pending, setPending] = useState<PendingConfirm | null>(null)
  const [log, setLog] = useState<(GridAgentToolCall & { at: number })[]>([])
  const [registered, setRegistered] = useState<boolean | null>(null)

  const confirm = useCallback(
    (request: GridAgentConfirmRequest) =>
      new Promise<boolean>((resolve) => {
        setPending({ summary: request.summary, count: request.edits.length, resolve })
      }),
    [],
  )

  const agentTools = useGridAgentTools({
    grid: gridRef,
    columns,
    name: 'orders',
    description: 'Sales orders. Rows are loaded from the server in blocks of 100.',
    columnHints: { amount: 'JPY, tax excluded' },
    allowColumnVisibility: true,
    readRows: true,
    readSelection: true,
    editCells: true,
    localeText: gridAskLocaleTextEn,
    confirm: askBeforeWriting ? confirm : undefined,
    onToolCall: (call) => {
      ;(window as unknown as { __toolCalls: unknown[] }).__toolCalls.push(call)
      setLog((prev) => [{ ...call, at: Date.now() }, ...prev].slice(0, 30))
    },
  })

  // expose for the test harness
  useEffect(() => {
    const w = window as unknown as { __app: unknown; __agentToolsVersions: unknown[] }
    w.__agentToolsVersions ??= []
    w.__agentToolsVersions.push(agentTools)
    w.__app = { grid: () => gridRef.current, agentTools }
  }, [agentTools])

  // Register with the browser's agent (WebMCP)
  useEffect(() => {
    const controller = new AbortController()
    void registerGridAgentTools(agentTools, { signal: controller.signal }).then((ok) => {
      if (!controller.signal.aborted) setRegistered(ok)
    })
    return () => controller.abort()
  }, [agentTools])

  const closeConfirm = (ok: boolean) => {
    pending?.resolve(ok)
    setPending(null)
  }

  return (
    <Stack gap="sm">
      <Group gap="xs">
        <Badge color={registered ? 'teal' : 'gray'} variant="light" data-testid="webmcp-status">
          WebMCP: {registered === null ? '…' : registered ? 'registered' : 'not available'}
        </Badge>
        <Badge variant="outline">features: {variant ?? 'standard + serverSide'}</Badge>
        <Button size="xs" variant="default" onClick={() => setShowGrid((v) => !v)} data-testid="toggle-grid">
          {showGrid ? 'Hide grid' : 'Show grid'}
        </Button>
      </Group>
      <GridAskBar
        grid={gridRef}
        columns={columns}
        ask={ask}
        localeText={gridAskLocaleTextEn}
        examples={['Shipped orders, largest first', 'Kobe']}
        theme={scheme}
        allowColumnVisibility
      />
      <Group align="stretch" wrap="nowrap" gap="sm">
        <div style={{ flex: 1, minWidth: 0, height: 520 }}>
          {showGrid ? (
            <Grid
              ref={gridRef}
              columns={columns}
              onColumnsChange={setColumns}
              dataSource={dataSource}
              rowKeyGetter={(row) => row.id}
              canEditCell={(_rowIndex, _colIndex, row) => row?.status !== 'shipped'}
              localeText={localeTextEn}
              theme={scheme}
              height="100%"
            />
          ) : (
            <Paper withBorder p="md" h="100%">
              <Text c="dimmed">Grid hidden</Text>
            </Paper>
          )}
        </div>
        <Paper withBorder p="xs" w={340} style={{ flexShrink: 0 }}>
          <Text fw={600} size="sm" mb={4}>
            Agent activity
          </Text>
          <ScrollArea h={480} data-testid="tool-log">
            <Stack gap={6}>
              {log.map((entry) => (
                <div key={entry.at + entry.name}>
                  <Text size="xs" fw={600}>
                    {entry.name}
                  </Text>
                  <Code block fz={10}>
                    {JSON.stringify(entry.output).slice(0, 400)}
                  </Code>
                </div>
              ))}
            </Stack>
          </ScrollArea>
        </Paper>
      </Group>
      <Modal opened={pending !== null} onClose={() => closeConfirm(false)} title="Let the assistant edit orders?" centered>
        <Text size="sm" mb="md" data-testid="confirm-summary">
          {pending?.summary}
        </Text>
        <Group justify="flex-end">
          <Button variant="default" onClick={() => closeConfirm(false)} data-testid="confirm-cancel">
            Cancel
          </Button>
          <Button onClick={() => closeConfirm(true)} data-testid="confirm-ok">
            Apply {pending?.count} change{pending?.count === 1 ? '' : 's'}
          </Button>
        </Group>
      </Modal>
    </Stack>
  )
}
;(window as unknown as { __toolCalls: unknown[] }).__toolCalls = []
