// 備考の custom エディタ。ドキュメント(列の API の「custom の枠」)のとおり、
// 根に width / height 100% と背景色、onBlur で commit、Enter で下へ、Escape で取り消し。
import { useEffect, useRef, useState } from 'react'
import type { CellEditorContext } from '@ishibashi0112/spreadsheet-grid'
import type { Account } from './data'

export function MemoEditor({ ctx }: { ctx: CellEditorContext<Account> }) {
  const [text, setText] = useState(ctx.initialText)
  const inputRef = useRef<HTMLInputElement>(null)
  const doneRef = useRef(false)

  useEffect(() => {
    const input = inputRef.current
    if (!input) return
    input.focus()
    // 打ち始めたときは末尾に、それ以外は全体を選ぶ
    if (ctx.initialText !== String(ctx.value ?? '')) {
      input.setSelectionRange(input.value.length, input.value.length)
    } else {
      input.select()
    }
  }, [ctx])

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        boxSizing: 'border-box',
        background: 'var(--ssg-cell-bg)',
        display: 'flex',
        alignItems: 'center',
        gap: 4,
        padding: '0 4px',
        border: '2px solid var(--ssg-accent, #2563eb)',
      }}
    >
      <input
        ref={inputRef}
        aria-label={`${ctx.row.name} の備考`}
        value={text}
        maxLength={60}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return
          if (event.key === 'Enter') {
            event.preventDefault()
            doneRef.current = true
            ctx.commit(text, 'down')
          } else if (event.key === 'Escape') {
            event.preventDefault()
            doneRef.current = true
            ctx.cancel()
          } else if (event.key === 'Tab') {
            event.preventDefault()
            doneRef.current = true
            ctx.commit(text, event.shiftKey ? 'left' : 'right')
          }
        }}
        onBlur={() => {
          if (doneRef.current) return
          doneRef.current = true
          ctx.commit(text)
        }}
        style={{ flex: 1, minWidth: 0, height: '100%', border: 'none', outline: 'none', background: 'transparent', font: 'inherit', color: 'inherit' }}
      />
      <span aria-hidden="true" style={{ fontSize: 10, opacity: 0.6 }}>
        {text.length}/60
      </span>
    </div>
  )
}
