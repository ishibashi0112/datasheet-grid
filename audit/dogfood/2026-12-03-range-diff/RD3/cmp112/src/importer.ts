// 取り込みファイル(CSV)の生成と読み込み。
// 取り込みのファイルは仕入先から届く想定で、全角の数字や前後の空白が混ざる。読み込むときに直した所を「自動補正」として控える。
import { createProduct, dateOf, formatCode, mulberry32, STATUSES, type Product } from './data'

export const HEADERS = ['品番', '品名', 'カテゴリ', 'メーカー', '規格', '単位', '単価', '原価', '在庫数', '仕入先', '更新日', '状態'] as const
const KEYS: (keyof Product)[] = ['code', 'name', 'category', 'maker', 'spec', 'unit', 'price', 'cost', 'stock', 'supplier', 'updatedAt', 'status']

export type Correction = { code: string; columnKey: keyof Product; reason: string }

const toFullWidthNumber = (n: number) =>
  n
    .toLocaleString('ja-JP')
    .replace(/[0-9]/g, (d) => String.fromCharCode(d.charCodeAt(0) + 0xfee0))
    .replace(/,/g, '，')

const toCsvLine = (row: Record<string, string>) => KEYS.map((key) => row[key] ?? '').join(',')

const toRecord = (row: Product): Record<string, string> => ({
  code: row.code,
  name: row.name,
  category: row.category,
  maker: row.maker,
  spec: row.spec,
  unit: row.unit,
  price: row.price == null ? '' : String(row.price),
  cost: row.cost == null ? '' : String(row.cost),
  stock: row.stock == null ? '' : String(row.stock),
  supplier: row.supplier,
  updatedAt: row.updatedAt,
  status: row.status,
})

/** 今のマスタから、仕入先から届いた体の取り込みファイルを作る(数千のセルの変更・数百の削除・数百の追加)。 */
export const buildImportCsv = (current: readonly Product[], seed = 7): string => {
  const rnd = mulberry32(seed)
  const lines: string[] = [HEADERS.join(',')]
  let inserted = 0
  for (const row of current) {
    const r = rnd()
    if (r < 0.003) continue // 削除
    const rec = toRecord(row)
    if (rnd() < 0.02 && row.price != null) {
      const next = Math.max(10, Math.round((row.price * (0.75 + rnd() * 0.7)) / 10) * 10)
      rec.price = rnd() < 0.4 ? toFullWidthNumber(next) : String(next)
      rec.updatedAt = '2026-12-01'
    } else if (rnd() < 0.004 && row.price != null) {
      rec.price = toFullWidthNumber(row.price) // 値は同じで書き方だけ違う
    }
    if (rnd() < 0.012) rec.stock = String(Math.floor(rnd() * 3_000))
    if (rnd() < 0.003) rec.name = `${row.name}(新パッケージ)`
    else if (rnd() < 0.003) rec.name = ` ${row.name}  ` // 前後の空白(読み込みで詰める)
    if (rnd() < 0.002) rec.status = STATUSES[(STATUSES.indexOf(row.status as (typeof STATUSES)[number]) + 1) % STATUSES.length]!
    lines.push(toCsvLine(rec))
    if (rnd() < 0.002) {
      inserted += 1
      const added = createProduct(0, rnd)
      lines.push(toCsvLine({ ...toRecord(added), code: `${row.code}-N${inserted}`, updatedAt: dateOf(rnd) }))
    }
  }
  const last = current.reduce((max, row) => Math.max(max, Number(row.code.slice(1, 7)) || 0), 0)
  for (let i = 1; i <= 200; i += 1) {
    const added = createProduct(last + i, rnd)
    lines.push(toCsvLine({ ...toRecord(added), code: formatCode(last + i), name: `新規 ${added.name}` }))
  }
  return lines.join('\r\n')
}

const normalizeNumber = (text: string) =>
  text
    .replace(/[０-９]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0xfee0))
    .replace(/[，,]/g, '')
    .trim()

/** 取り込みファイルを読む。全角の数字と前後の空白を直し、直した所を控える。 */
export const parseImportCsv = (text: string): { rows: Product[]; corrections: Correction[] } => {
  const lines = text.split(/\r?\n/)
  const rows: Product[] = []
  const corrections: Correction[] = []
  for (let i = 1; i < lines.length; i += 1) {
    const line = lines[i]
    if (!line) continue
    const cells = line.split(',')
    const get = (key: keyof Product) => cells[KEYS.indexOf(key)] ?? ''
    const code = get('code')
    const num = (key: 'price' | 'cost' | 'stock') => {
      const raw = get(key)
      if (raw === '') return null
      const fixed = normalizeNumber(raw)
      if (fixed !== raw) corrections.push({ code, columnKey: key, reason: '全角の数字' })
      return Number(fixed)
    }
    const rawName = get('name')
    const name = rawName.trim()
    if (name !== rawName) corrections.push({ code, columnKey: 'name', reason: '前後の空白' })
    rows.push({
      code,
      name,
      category: get('category'),
      maker: get('maker'),
      spec: get('spec'),
      unit: get('unit'),
      price: num('price'),
      cost: num('cost'),
      stock: num('stock'),
      supplier: get('supplier'),
      updatedAt: get('updatedAt'),
      status: get('status'),
    })
  }
  return { rows, corrections }
}
