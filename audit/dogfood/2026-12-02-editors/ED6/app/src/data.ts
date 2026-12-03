// 設備保守の作業台帳のデータ(種を決めた乱数で毎回同じ)
export type RecordKind = 'measure' | 'level' | 'check' | 'memo' | 'none'

export type WorkOrder = {
  id: number
  code: string
  title: string
  site: string
  assignee: string
  category: string
  workDate: string | null // 'YYYY-MM-DD'
  startTime: string | null // 'HH:mm'(1.10 までは文字の列 + validate)
  tags: string // 「,」でつないだ文字(1.10 までのやり方)
  recordKind: RecordKind
  record: string | number | boolean | null // 種類ごとに違う値
  hours: number
  cost: number
}

export const SITES = ['東京本社', '大阪支店', '名古屋工場', '福岡倉庫', '札幌営業所']
export const CATEGORIES = ['点検', '修理', '交換', '清掃']
export const ASSIGNEES = ['佐藤 一郎', '鈴木 花子', '高橋 健太', '田中 美咲', '伊藤 翔', '渡辺 さくら', '山本 大輔', '中村 結衣']
export const TAGS = ['緊急', '屋外', '高所', '夜間', '要立会い', '部品待ち']
export const LEVELS = ['正常', '注意', '異常']
const TITLES = ['空調機の定期点検', '照明の交換', '受水槽の清掃', '非常用発電機の試運転', '消火器の点検', 'エレベーターの点検', '排水ポンプの修理', '屋上防水の補修', '自動ドアの調整', '分電盤の点検']
const KINDS: RecordKind[] = ['measure', 'level', 'check', 'memo', 'none']

export function createRandom(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const pad = (n: number) => String(n).padStart(2, '0')

export function createOrders(count: number, seed = 20261202): WorkOrder[] {
  const random = createRandom(seed)
  const pick = <T,>(values: readonly T[]): T => values[Math.floor(random() * values.length)]
  return Array.from({ length: count }, (_, index) => {
    const kind = KINDS[index % KINDS.length]
    const tagCount = Math.floor(random() * 3)
    const tags = Array.from(new Set(Array.from({ length: tagCount }, () => pick(TAGS))))
    const record =
      kind === 'measure'
        ? Math.round(random() * 1000) / 10
        : kind === 'level'
          ? pick(LEVELS)
          : kind === 'check'
            ? random() < 0.5
            : kind === 'memo'
              ? pick(['異常なし', '次回交換', '部品を手配', ''])
              : null
    return {
      id: index + 1,
      code: `WO-${String(index + 1).padStart(5, '0')}`,
      title: pick(TITLES),
      site: pick(SITES),
      assignee: pick(ASSIGNEES),
      category: pick(CATEGORIES),
      workDate: random() < 0.05 ? null : `2026-${pad(1 + Math.floor(random() * 12))}-${pad(1 + Math.floor(random() * 28))}`,
      startTime: random() < 0.1 ? null : `${pad(7 + Math.floor(random() * 12))}:${pad(Math.floor(random() * 4) * 15)}`,
      tags: tags.join(','),
      recordKind: kind,
      record,
      hours: 1 + Math.floor(random() * 8),
      cost: (1 + Math.floor(random() * 200)) * 500,
    }
  })
}

// ツリー: 拠点 > 建屋 > 設備
export type Asset = {
  id: string
  parentId: string | null
  name: string
  inspectedOn: string | null
  startTime: string | null
  tags: string
  hours: number
}

export function createAssets(): Asset[] {
  const random = createRandom(777)
  const pick = <T,>(values: readonly T[]): T => values[Math.floor(random() * values.length)]
  const rows: Asset[] = []
  SITES.forEach((site, s) => {
    const siteId = `site-${s}`
    rows.push({ id: siteId, parentId: null, name: site, inspectedOn: null, startTime: null, tags: '', hours: 0 })
    for (let b = 0; b < 3; b++) {
      const bId = `${siteId}-b${b}`
      rows.push({ id: bId, parentId: siteId, name: `${String.fromCharCode(65 + b)}棟`, inspectedOn: null, startTime: null, tags: '', hours: 0 })
      for (let e = 0; e < 4; e++) {
        rows.push({
          id: `${bId}-e${e}`,
          parentId: bId,
          name: pick(['空調機', '受変電設備', 'ポンプ', '昇降機', '防災盤']) + ` ${e + 1} 号`,
          inspectedOn: `2026-${pad(1 + Math.floor(random() * 12))}-${pad(1 + Math.floor(random() * 28))}`,
          startTime: `${pad(8 + Math.floor(random() * 9))}:${pad(Math.floor(random() * 2) * 30)}`,
          tags: random() < 0.5 ? pick(TAGS) : '',
          hours: 1 + Math.floor(random() * 5),
        })
      }
    }
  })
  return rows
}

// ラベル行の表: 工程ごとの見出し
export type Step = {
  id: string
  kind?: 'label'
  name: string
  workDate: string | null
  startTime: string | null
  tags: string
  hours: number
}

export function createSteps(): Step[] {
  const random = createRandom(4242)
  const rows: Step[] = []
  ;['準備工', '本体工事', '試運転', '片付け'].forEach((section, s) => {
    rows.push({ id: `label-${s}`, kind: 'label', name: section, workDate: null, startTime: null, tags: '', hours: 0 })
    for (let i = 0; i < 6; i++) {
      rows.push({
        id: `step-${s}-${i}`,
        name: `${section}の作業 ${i + 1}`,
        workDate: `2026-12-${pad(1 + Math.floor(random() * 28))}`,
        startTime: `${pad(8 + Math.floor(random() * 9))}:00`,
        tags: random() < 0.4 ? TAGS[Math.floor(random() * TAGS.length)] : '',
        hours: 1 + Math.floor(random() * 6),
      })
    }
  })
  return rows
}
