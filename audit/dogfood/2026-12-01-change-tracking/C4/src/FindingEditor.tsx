// 「所見」の custom エディタ。入力欄 + 定型文の候補(ダイアログの中ならダイアログへポータル)。
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { CellEditorContext } from '@ishibashi0112/spreadsheet-grid'
import type { Row } from './data'

const TEMPLATES = ['異常なし', 'フィルター汚れあり。次回交換', 'ベルトの張りを調整した', '軸受けから微小な異音', '配管の保温材に破れ', '要部品手配']

export function FindingEditor({ ctx }: { ctx: CellEditorContext<Row> }) {
  const [text, setText] = useState(ctx.initialText)
  const [open, setOpen] = useState(false)
  const [rect, setRect] = useState<DOMRect | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const done = useRef(false)

  useLayoutEffect(() => {
    const input = inputRef.current
    if (!input) return
    input.focus()
    input.setSelectionRange(input.value.length, input.value.length)
  }, [])

  useEffect(() => {
    if (!open) return
    const onScroll = (event: Event) => {
      if (event.target === document || (event.target instanceof Node && rootRef.current && event.target.contains(rootRef.current))) setOpen(false)
    }
    window.addEventListener('scroll', onScroll, true)
    return () => window.removeEventListener('scroll', onScroll, true)
  }, [open])

  const commit = (value: string, direction?: 'down') => {
    if (done.current) return
    done.current = true
    ctx.commit(value, direction)
  }

  const toggle = () => {
    if (rootRef.current) setRect(rootRef.current.getBoundingClientRect())
    setOpen((v) => !v)
  }

  const anchor = rootRef.current
  const portalTarget = (anchor?.closest('dialog') as HTMLElement | null) ?? document.body

  return (
    <div
      ref={rootRef}
      style={{ width: '100%', height: '100%', boxSizing: 'border-box', display: 'flex', background: 'var(--ssg-cell-bg)', border: '2px solid var(--ssg-accent)' }}
    >
      <input
        ref={inputRef}
        aria-label={`${ctx.column.title ?? '所見'} を編集`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => commit(text)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.preventDefault()
            commit(text, 'down')
          } else if (e.key === 'Escape') {
            e.preventDefault()
            done.current = true
            ctx.cancel()
          } else if (e.key === 'ArrowDown' && e.altKey) {
            e.preventDefault()
            toggle()
          }
        }}
        style={{ flex: 1, minWidth: 0, border: 0, outline: 'none', padding: '0 6px', font: 'inherit', background: 'transparent', color: 'inherit' }}
      />
      <button
        type="button"
        aria-label="定型文を選ぶ"
        onMouseDown={(e) => e.preventDefault()}
        onClick={toggle}
        style={{ border: 0, background: 'transparent', cursor: 'pointer', color: 'inherit' }}
      >
        ▾
      </button>
      {open && rect &&
        createPortal(
          <ul
            role="listbox"
            aria-label="定型文"
            className="finding-templates"
            onMouseDown={(e) => e.preventDefault()}
            style={{ position: 'fixed', left: rect.left, top: rect.bottom, width: Math.max(rect.width, 220), zIndex: 1000 }}
          >
            {TEMPLATES.map((t) => (
              <li key={t} role="option" aria-selected={t === text} onClick={() => commit(t, 'down')}>
                {t}
              </li>
            ))}
          </ul>,
          portalTarget,
        )}
    </div>
  )
}
