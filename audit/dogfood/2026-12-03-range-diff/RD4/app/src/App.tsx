// 契約書の条項の版の比較。前の版(第 1 版)と今の版(第 2 版)の差分を見せ、レビューの指摘を範囲の飾りで示す。
import { useEffect, useRef, useState } from 'react'
import type { GridRangeDecoration, SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'
import { ContractGrid } from './ContractGrid'
import { createCurrentVersion, createPreviousVersion, type Clause } from './data'
import { getDebug, saveClauses } from './fakeServer'

const previous = createPreviousVersion()
const current = createCurrentVersion(previous)

// レビューの指摘(サーバーから届く想定)
const REVIEWS: GridRangeDecoration[] = [
  { id: 'r-legal-1', rowKeys: ['cl-005', 'cl-006'], columnKeys: ['body'], label: '法務', color: '#7c3aed', fill: true },
  { id: 'r-sales-1', rowKeys: ['cl-020'], columnKeys: ['heading', 'body'], label: '営業', color: '#0891b2', lineStyle: 'dashed' },
  { id: 'r-acct-1', rowKeys: ['cl-050', 'cl-051', 'cl-052'], columnKeys: ['owner', 'due'], label: '経理', color: '#b45309' },
  { id: 'r-buy-1', rowKeys: ['cl-new-01'], columnKeys: ['body'], label: '購買', color: '#15803d' },
  { id: 'r-legal-2', rowKeys: ['cl-011'], columnKeys: ['body'], label: '法務(削除の条)', color: '#7c3aed' },
  { id: 'r-it-1', rowKeys: ['cl-001'], columnKeys: ['article', 'heading'], label: '情報システム', color: '#be123c' },
]

export function App() {
  const [rows, setRows] = useState<Clause[]>(current)
  const [baseline, setBaseline] = useState<Clause[]>(previous)
  const [showRemoved, setShowRemoved] = useState(true)
  const [changedOnly, setChangedOnly] = useState(false)
  const [showOriginal, setShowOriginal] = useState(false)
  const [readOnly, setReadOnly] = useState(false)
  const [motionOff, setMotionOff] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const gridRef = useRef<SpreadsheetGridHandle<Clause>>(null)
  const dialogGridRef = useRef<SpreadsheetGridHandle<Clause>>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)

  const params = new URLSearchParams(location.search)
  // 描くたびに配列を作る(ドキュメントでは useMemo は要らない)
  const decoMode = params.get('deco')
  const decorations: GridRangeDecoration[] =
    decoMode === 'none'
      ? []
      : [
          ...REVIEWS.map((review) => ({ ...review })),
          ...(decoMode === 'extra'
            ? [
                { id: 'x-1', rowKeys: ['cl-003'], columnKeys: ['heading', 'body'], label: '法務(論点)', color: '#7c3aed' },
                { id: 'x-2', rowKeys: ['cl-010'], columnKeys: ['due'], label: '経理', color: '#b45309', lineStyle: 'dashed' as const },
              ]
            : []),
        ]

  useEffect(() => {
    const debug = getDebug()
    debug.main = () => gridRef.current
    debug.dialog = () => dialogGridRef.current
    debug.rows = () => rows
    debug.baseline = () => baseline
    debug.setBaseline = setBaseline
    debug.setRows = setRows
  }, [rows, baseline])

  const handleRowsChange = (next: Clause[]) => {
    getDebug().rowsChangeLog.push({ at: Date.now(), source: 'grid', count: next.length })
    setRows(next)
  }

  // ガイド「差分の表示」の保存の流れ
  const save = async () => {
    const changes = gridRef.current?.getChanges()
    if (!changes) return
    setSaving(true)
    setMessage('保存しています…')
    try {
      await saveClauses({
        insert: changes.added?.map(({ row }) => row) ?? [],
        update: changes.rows.map(({ row }) => row),
        delete: changes.removed?.map(({ rowKey }) => String(rowKey)) ?? [],
      })
      setBaseline(rows) // 保存した行を新しい比べる相手に
      setMessage(`保存しました(追加 ${changes.addedCount ?? 0}・削除 ${changes.removedCount ?? 0}・変更 ${changes.cellCount} セル)`)
    } catch (error) {
      setMessage(`保存できませんでした: ${(error as Error).message}`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="app">
      <header className="toolbar">
        <h1>業務委託契約書 第1版 → 第2版の比較</h1>
        <div className="buttons" role="toolbar" aria-label="比較の操作">
          <button type="button" onClick={() => gridRef.current?.goToPrevChange()}>
            前の変更へ
          </button>
          <button type="button" onClick={() => gridRef.current?.goToNextChange()}>
            次の変更へ
          </button>
          <button type="button" onClick={save} disabled={saving}>
            保存
          </button>
          <button type="button" onClick={() => gridRef.current?.revertChanges()}>
            すべて第1版に戻す
          </button>
          <button type="button" onClick={() => dialogRef.current?.showModal()}>
            ダイアログで開く
          </button>
        </div>
        <div className="options">
          <label>
            <input type="checkbox" checked={showRemoved} onChange={(e) => setShowRemoved(e.target.checked)} /> 削除した条を出す
          </label>
          <label>
            <input type="checkbox" checked={changedOnly} onChange={(e) => setChangedOnly(e.target.checked)} /> 変更のある条だけ
          </label>
          <label>
            <input type="checkbox" checked={showOriginal} onChange={(e) => setShowOriginal(e.target.checked)} /> 前の文も並べる
          </label>
          <label>
            <input type="checkbox" checked={readOnly} onChange={(e) => setReadOnly(e.target.checked)} /> 読み取り専用
          </label>
          <label>
            <input type="checkbox" checked={motionOff} onChange={(e) => setMotionOff(e.target.checked)} /> 動きを止める
          </label>
        </div>
        <p role="status" className="status">
          {message}
        </p>
      </header>
      <ContractGrid
        ref={gridRef}
        ariaLabel="契約書の条項"
        rows={rows}
        baseline={baseline}
        onRowsChange={handleRowsChange}
        decorations={decorations}
        showRemoved={showRemoved}
        changedOnly={changedOnly}
        showOriginal={showOriginal}
        readOnly={readOnly}
        motion={motionOff ? 'off' : 'auto'}
        theme={(params.get('theme') as 'light' | 'dark' | null) ?? 'light'}
      />
      <p className="hint">Tab で表に入り、矢印で移動・Enter で編集・Esc で取り消し。▲ ▼ は表の下のバーにもあります。</p>

      <dialog ref={dialogRef} className="dialog" aria-labelledby="dialog-title">
        <h2 id="dialog-title">条項のレビュー(ダイアログ)</h2>
        <div className="buttons">
          <button type="button" onClick={() => dialogGridRef.current?.goToPrevChange()}>
            前の変更へ
          </button>
          <button type="button" onClick={() => dialogGridRef.current?.goToNextChange()}>
            次の変更へ
          </button>
        </div>
        <ContractGrid
          ref={dialogGridRef}
          ariaLabel="契約書の条項(ダイアログ)"
          rows={rows}
          baseline={baseline}
          onRowsChange={handleRowsChange}
          decorations={decorations}
          showRemoved={showRemoved}
          changedOnly={changedOnly}
          showOriginal={showOriginal}
          readOnly={readOnly}
          height={420}
        />
        <form method="dialog">
          <button type="submit">閉じる</button>
        </form>
      </dialog>
    </div>
  )
}
