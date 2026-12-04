import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { SpreadsheetGrid, type GridContextMenuItem, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'
import { registerGridAgentTools, useGridAgentTools, type GridAgentToolCall } from '@ishibashi0112/spreadsheet-grid/ai'
import {
  createDialogController,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@ui-sdk/react/dialog'
import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  createConfirm,
} from '@ui-sdk/react/alert-dialog'
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs'
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@ui-sdk/react/menu'
import { Field, FieldLabel } from '@ui-sdk/react/field'
import { Input } from '@ui-sdk/react/input'
import { Select, SelectContent, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@ui-sdk/react/select'
import { Button } from '@ui-sdk/react/button'
import { Checkbox, CheckboxIndicator } from '@ui-sdk/react/checkbox'
import { agent, agentTools } from './agent'
import { createAssistantTools, scripts, type ToolLogEntry } from './assistant'
import { customerColumns, inquiryColumns } from './columns'
import { createCustomers, createInquiries, REGIONS, type Customer, type Inquiry } from './data'
import { saveToServer, savedPayloads } from './server'

type ChatLine = { id: number; who: 'user' | 'ai'; text: string }

const regionItems = REGIONS.map((r) => ({ value: r, label: r }))

// 点検用: ?agentMark=secret|hidden でグリッドの箱に UI SDK の印を付ける
const agentMark = new URLSearchParams(location.search).get('agentMark')
const popupInBox = new URLSearchParams(location.search).get('popup') === 'box'
const keepMounted = new URLSearchParams(location.search).get('keep') === '1'
const sameName = new URLSearchParams(location.search).get('sameName') === '1'
const gridBoxMark = agentMark === 'secret' ? { 'data-agent-secret': '' } : agentMark === 'hidden' ? { 'data-agent-hidden': '' } : {}

export function App() {
  const [customers, setCustomers] = useState<Customer[]>(() => createCustomers(1000))
  const [inquiries, setInquiries] = useState<Inquiry[]>(() => createInquiries(20))
  const customerGrid = useRef<SpreadsheetGridHandle<Customer>>(null)
  const inquiryGrid = useRef<SpreadsheetGridHandle<Inquiry>>(null)
  const [confirm] = useState(() => createConfirm<{ summary: string }>())
  const [listDialog] = useState(() => createDialogController())
  const [askBeforeWrite, setAskBeforeWrite] = useState(true)
  const [chat, setChat] = useState<ChatLine[]>([])
  const [toolLog, setToolLog] = useState<ToolLogEntry[]>([])
  const [busy, setBusy] = useState(false)
  const [saveMessage, setSaveMessage] = useState('')
  const [newCompany, setNewCompany] = useState('')
  const [newRegion, setNewRegion] = useState<string | null>('関東')
  const toolCalls = useRef(0)

  const onToolCall = useCallback((call: GridAgentToolCall) => {
    toolCalls.current += 1
    ;(window as any).__gridToolCalls = ((window as any).__gridToolCalls ?? []).concat([{ name: call.name, input: call.input, output: call.output }])
  }, [])

  const customerTools = useGridAgentTools({
    grid: customerGrid,
    columns: customerColumns,
    name: 'customers',
    description: '顧客の一覧(1 行 = 1 社)',
    columnHints: { sales: '円・年間', creditNote: false },
    readRows: true,
    readSelection: true,
    editCells: true,
    confirm: askBeforeWrite ? ({ summary }) => confirm({ summary }) : undefined,
    onToolCall,
  })
  const inquiryTools = useGridAgentTools({
    grid: inquiryGrid,
    columns: inquiryColumns,
    name: sameName ? 'customers' : 'inquiries',
    description: '最近の問い合わせ',
    readRows: true,
    editCells: true,
    onToolCall,
  })

  // ブラウザのエージェント(WebMCP)へ登録(ガイドのとおり)
  useEffect(() => {
    const controller = new AbortController()
    void registerGridAgentTools(customerTools, { signal: controller.signal }).then((ok) => {
      ;(window as any).__registered = { ...(window as any).__registered, customers: ok }
    })
    return () => controller.abort()
  }, [customerTools])
  useEffect(() => {
    const controller = new AbortController()
    void registerGridAgentTools(inquiryTools, { signal: controller.signal }).then((ok) => {
      ;(window as any).__registered = { ...(window as any).__registered, inquiries: ok }
    })
    return () => controller.abort()
  }, [inquiryTools])

  // 自分のチャットの AI に渡す 1 つの道具の一覧
  const assistant = useMemo(() => createAssistantTools(agent, agentTools, [customerTools, inquiryTools]), [customerTools, inquiryTools])
  useEffect(() => {
    ;(window as any).__assistant = assistant
    ;(window as any).__toolsVersion = ((window as any).__toolsVersion ?? 0) + 1
  }, [assistant])
  useEffect(() => {
    ;(window as any).__app = {
      customerGrid,
      inquiryGrid,
      listDialog,
      getCustomers: () => customers,
      getInquiries: () => inquiries,
      saved: savedPayloads,
    }
  })

  const runScript = async (id: string) => {
    const script = scripts[id]
    if (!script || busy) return
    setBusy(true)
    let seq = 0
    const say = (text: string) => setChat((c) => [...c, { id: Date.now() + seq++, who: 'ai', text }])
    setChat((c) => [...c, { id: Date.now(), who: 'user', text: script.label }])
    const call = async (name: string, input: unknown) => {
      const started = performance.now()
      const output = await assistant.execute(name, input)
      const entry: ToolLogEntry = { id: Date.now() + seq++, name, input, output, ms: Math.round(performance.now() - started) }
      setToolLog((l) => [...l, entry])
      ;(window as any).__toolLog = ((window as any).__toolLog ?? []).concat([entry])
      return output as any
    }
    try {
      await script.run({ call, say })
    } catch (error) {
      say(`(台本が例外で止まりました: ${String(error)})`)
      ;(window as any).__scriptErrors = ((window as any).__scriptErrors ?? []).concat([String(error)])
    } finally {
      setBusy(false)
      ;(window as any).__scriptDone = ((window as any).__scriptDone ?? 0) + 1
    }
  }

  useEffect(() => {
    ;(window as any).__runScript = runScript
  })

  const save = async () => {
    const grid = customerGrid.current
    if (!grid) return
    const changes = grid.getChanges()
    if (changes.rowCount === 0) {
      setSaveMessage('保存する変更はありません')
      return
    }
    await saveToServer(changes.rows.map((c) => ({ id: c.rowKey, row: c.row, columns: c.columnKeys })))
    grid.markChangesSaved(changes)
    setSaveMessage(`${changes.rows.length} 社の変更を保存しました`)
  }

  const addCustomer = () => {
    if (!newCompany.trim()) return
    setCustomers((rows) => [
      {
        id: `C-${String(rows.length + 1).padStart(4, '0')}`,
        company: newCompany.trim(),
        contact: '',
        region: newRegion ?? '関東',
        rank: 'bronze',
        sales: 0,
        status: '見込み',
        lastContact: null,
        creditNote: '',
        note: '',
      },
      ...rows,
    ])
    setNewCompany('')
  }

  return (
    <div className="layout">
      <main className="main">
        <header className="topbar">
          <h1>顧客管理</h1>
          <Menu>
            <MenuTrigger className="btn">操作</MenuTrigger>
            <MenuContent className="menu">
              <MenuItem className="menu-item" onSelect={() => void listDialog.open()}>
                顧客の一覧を表示
              </MenuItem>
              <MenuItem className="menu-item" onSelect={() => customerGrid.current?.downloadCsv('customers.csv')}>
                CSV を書き出す
              </MenuItem>
            </MenuContent>
          </Menu>
          <Dialog controller={listDialog} persistentElements={['#assistant']}>
            <DialogTrigger className="btn btn-primary">顧客の一覧を開く</DialogTrigger>
            {/* 背景の幕は付けない(横のアシスタントを押せるように。persistentElements は重なりを変えないため) */}
            <DialogContent className="dialog" aria-label="顧客の一覧" keepMounted={keepMounted}>
              <div className="dialog-head">
                <div>
                  <DialogTitle>顧客の一覧</DialogTitle>
                  <DialogDescription>{customers.length.toLocaleString()} 社。ダブルクリックか文字の入力で編集できます。</DialogDescription>
                </div>
                <div className="row">
                  <span className="save-message" role="status">
                    {saveMessage}
                  </span>
                  <Button className="btn" onClick={() => void save()}>
                    変更を保存
                  </Button>
                  <DialogClose className="btn">閉じる</DialogClose>
                </div>
              </div>
              <div className="grid-box" {...gridBoxMark}>
                <SpreadsheetGrid
                  ref={customerGrid}
                  rows={customers}
                  columns={customerColumns}
                  onRowsChange={setCustomers}
                  rowKeyGetter={(row) => row.id}
                  trackChanges
                  find
                  enableContextMenu
                  getContextMenuItems={(params) => {
                    const items: GridContextMenuItem[] = [...(params.revertItems ?? [])]
                    const key = params.target.rowKey
                    if (items.length > 0) items.push({ kind: 'separator' })
                    items.push({ label: '顧客IDをコピー', onSelect: () => void navigator.clipboard?.writeText(String(key)) })
                    return items
                  }}
                  height="100%"
                  theme="auto"
                  popupContainer={popupInBox ? (el) => el.closest<HTMLElement>(".grid-box") : undefined}
                />
              </div>
              <AlertDialog controller={confirm.controller}>
                <AlertDialogBackdrop className="backdrop" />
                <AlertDialogContent<{ summary: string }> className="dialog dialog-small">
                  {(state) => (
                    <>
                      <AlertDialogTitle>AI が表に書き込みます</AlertDialogTitle>
                      <AlertDialogDescription>{state.payload?.summary}</AlertDialogDescription>
                      <div className="row">
                        <AlertDialogClose className="btn">やめる</AlertDialogClose>
                        <AlertDialogClose className="btn btn-primary" value="confirm">
                          書く
                        </AlertDialogClose>
                      </div>
                    </>
                  )}
                </AlertDialogContent>
              </AlertDialog>
            </DialogContent>
          </Dialog>
        </header>

        <Tabs defaultValue="dashboard">
          <TabsList aria-label="画面" className="tabs-list">
            <TabsTab value="dashboard" className="tab">
              ダッシュボード
            </TabsTab>
            <TabsTab value="register" className="tab">
              顧客を登録
            </TabsTab>
            <TabsTab value="settings" className="tab">
              設定
            </TabsTab>
          </TabsList>
          <TabsPanel value="dashboard" className="panel">
            <h2>最近の問い合わせ</h2>
            <div className="inquiry-box">
              <SpreadsheetGrid
                ref={inquiryGrid}
                rows={inquiries}
                columns={inquiryColumns}
                onRowsChange={setInquiries}
                rowKeyGetter={(row) => row.no}
                height={320}
                theme="auto"
              />
            </div>
          </TabsPanel>
          <TabsPanel value="register" className="panel">
            <form
              className="form"
              onSubmit={(event) => {
                event.preventDefault()
                addCustomer()
              }}
            >
              <Field>
                <FieldLabel>会社名</FieldLabel>
                <Input value={newCompany} onValueChange={(v) => setNewCompany(String(v ?? ''))} placeholder="例: 青葉商事" />
              </Field>
              <Select items={regionItems} value={newRegion} onValueChange={(v) => setNewRegion(v as string | null)}>
                <SelectLabel>地域</SelectLabel>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {regionItems.map((r) => (
                    <SelectItem key={r.value} value={r.value}>
                      {r.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button type="submit">登録</Button>
            </form>
          </TabsPanel>
          <TabsPanel value="settings" className="panel">
            <label className="check">
              <Checkbox checked={askBeforeWrite} onCheckedChange={(next) => setAskBeforeWrite(next === true)}>
                <CheckboxIndicator />
              </Checkbox>
              AI が表に書く前に確かめる
            </label>
          </TabsPanel>
        </Tabs>
      </main>

      <aside id="assistant" className="assistant" aria-label="アシスタント">
        <h2>アシスタント(台本)</h2>
        <p className="hint">
          道具 {assistant.definitions.length} 個(UI SDK {assistant.definitions.filter((d) => d.source === 'ui-sdk').length} / 表{' '}
          {assistant.definitions.filter((d) => d.source === 'grid').length})
          {assistant.collisions.length > 0 ? ` 名前の衝突: ${assistant.collisions.join(', ')}` : ' 名前の衝突なし'}
        </p>
        <div className="script-buttons">
          {Object.entries(scripts).map(([id, s]) => (
            <button key={id} type="button" className="btn" data-script={id} disabled={busy} onClick={() => void runScript(id)}>
              {s.label}
            </button>
          ))}
        </div>
        <ol className="chat">
          {chat.map((line) => (
            <li key={line.id} className={`chat-${line.who}`}>
              {line.who === 'user' ? 'あなた: ' : 'AI: '}
              {line.text}
            </li>
          ))}
        </ol>
        <details>
          <summary>道具の記録({toolLog.length})</summary>
          <ol className="tool-log">
            {toolLog.map((entry) => (
              <li key={entry.id}>
                <code>{entry.name}</code> {entry.ms}ms
                <pre>{JSON.stringify(entry.input)}</pre>
                <pre>{JSON.stringify(entry.output).slice(0, 2000)}</pre>
              </li>
            ))}
          </ol>
        </details>
      </aside>
    </div>
  )
}