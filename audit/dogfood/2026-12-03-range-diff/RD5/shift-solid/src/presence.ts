// ほかの人の今いるセル(擬似の WebSocket)。1〜2 秒ごとに誰かが動く。
import { createSignal, onCleanup, untrack } from 'solid-js'

export type Presence = { id: string; name: string; color: string; rowKey: string; columnKey: string }

const PEOPLE = [
  { id: 'u-sato', name: '佐藤(店長)', color: '#2563eb' },
  { id: 'u-suzuki', name: '鈴木', color: '#db2777' },
  { id: 'u-takahashi', name: '高橋', color: '#059669' },
]
const COLUMNS = ['slot', 'staff', 'store', 'role', 'memo']

export function createPresence(getRowKeys: () => readonly string[], paused: () => boolean) {
  const keysAt = (i: number) => getRowKeys()[i] ?? getRowKeys()[0]
  const [people, setPeople] = createSignal<Presence[]>(
    untrack(() => PEOPLE.map((p, i) => ({ ...p, rowKey: keysAt(2 + i * 3), columnKey: COLUMNS[i] }))),
  )
  let timer: ReturnType<typeof setTimeout>
  const tick = () => {
    if (!paused()) {
      const who = Math.floor(Math.random() * PEOPLE.length)
      setPeople((list) =>
        list.map((p, i) => {
          if (i !== who) return p
          // 近くのセルへ動く(上下に 0〜2 行、列はときどき)
          const keys = getRowKeys()
          const at = Math.max(0, keys.indexOf(p.rowKey))
          const nextAt = Math.min(Math.max(0, at + Math.floor(Math.random() * 5) - 2), Math.min(keys.length - 1, 40))
          const col = Math.random() < 0.3 ? COLUMNS[Math.floor(Math.random() * COLUMNS.length)] : p.columnKey
          return { ...p, rowKey: keys[nextAt] ?? p.rowKey, columnKey: col }
        }),
      )
    }
    timer = setTimeout(tick, 1000 + Math.random() * 1000)
  }
  timer = setTimeout(tick, 1000)
  onCleanup(() => clearTimeout(timer))
  return { people, setPeople }
}
