// シフト表のデータ。公開した版(baseline)と今の下書きを、サーバーから別々に届いた JSON のつもりで作る。
export type Shift = {
  id: string
  date: string // 'YYYY-MM-DD'
  slot: string // 時間帯
  staff: string // 担当
  store: string // 店舗
  role: string // 役割
  memo: string
}

export const SLOTS = ['早番 7:00-15:00', '中番 11:00-19:00', '遅番 15:00-23:00', '夜勤 22:00-7:00'] as const
export const STORES = ['渋谷店', '新宿店', '池袋店', '横浜店', '大宮店'] as const
export const ROLES = ['レジ', '品出し', '調理', '接客', '責任者'] as const
const FAMILY = ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本', '中村', '小林', '加藤', '吉田', '山田', '佐々木', '松本', '井上']
const GIVEN = ['陽菜', '蓮', '結衣', '湊', '美咲', '大翔', '葵', '悠真', 'さくら', '翔太', '真央', '健']
const MEMOS = ['', '', '', '', '研修中', '早退予定', '鍵当番', '棚卸し', '新人のフォロー', '15時から']

function createRandom(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const pick = <T,>(r: () => number, values: readonly T[]): T => values[Math.floor(r() * values.length)]

function makeShift(index: number, r: () => number): Shift {
  const day = 1 + (index % 31)
  return {
    id: `S-${String(index + 1).padStart(5, '0')}`,
    date: `2026-12-${String(day).padStart(2, '0')}`,
    slot: pick(r, SLOTS),
    staff: `${pick(r, FAMILY)} ${pick(r, GIVEN)}`,
    store: pick(r, STORES),
    role: pick(r, ROLES),
    memo: pick(r, MEMOS),
  }
}

/** 公開した版(サーバーの値) */
export function createPublished(count = 3000): Shift[] {
  const r = createRandom(20261204)
  return Array.from({ length: count }, (_, i) => makeShift(i, r))
}

export type DraftInfo = { changedCells: number; removed: string[]; added: string[] }

/** 今の下書き。公開した版を JSON で写してから、セルを直し・行を消し・行を足す */
export function createDraft(published: readonly Shift[]): { rows: Shift[]; info: DraftInfo } {
  const r = createRandom(777)
  const rows: Shift[] = JSON.parse(JSON.stringify(published))
  let changedCells = 0
  // 60 か所のセルを直す
  for (let n = 0; n < 60; n++) {
    const i = Math.floor(r() * rows.length)
    const row = rows[i]
    const kind = n % 4
    if (kind === 0) row.staff = `${pick(r, FAMILY)} ${pick(r, GIVEN)}`
    else if (kind === 1) row.store = STORES[(STORES.indexOf(row.store as (typeof STORES)[number]) + 1) % STORES.length]
    else if (kind === 2) row.slot = SLOTS[(SLOTS.indexOf(row.slot as (typeof SLOTS)[number]) + 1) % SLOTS.length]
    else row.memo = row.memo ? '' : '代わりに入る'
    changedCells++
  }
  // 15 行を消す(後ろから)
  const removed: string[] = []
  for (let n = 0; n < 15; n++) {
    const i = 20 + Math.floor(r() * (rows.length - 40))
    removed.push(rows[i].id)
    rows.splice(i, 1)
  }
  // 15 行を足す(途中に挟む)
  const added: string[] = []
  for (let n = 0; n < 15; n++) {
    const i = 5 + Math.floor(r() * (rows.length - 10))
    const id = `N-${String(n + 1).padStart(4, '0')}`
    added.push(id)
    rows.splice(i, 0, { ...makeShift(n, r), id, memo: '追加の募集' })
  }
  return { rows, info: { changedCells, removed, added } }
}
