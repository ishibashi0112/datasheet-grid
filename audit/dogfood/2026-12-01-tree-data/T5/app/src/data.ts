// 製品 → 組立品 → 中間組立 → 部品 → 加工部品 → 材料 の部品表(BOM)。乱数の種を固定して毎回同じデータにする。
export type Kind = '製品' | '組立品' | '中間組立' | '部品' | '加工部品' | '材料'

export type BomRow = {
  id: string // 行の ID(行のキー)。同じ品番が別の親の下に出ることがあるので品番とは別
  parentId: string | null
  code: string // 品番
  name: string // 品名
  kind: Kind
  qty: number | null // 親 1 つあたりの数量
  unit: string
  unitPrice: number | null // 単価(円)。子を持つ行は空
  supplier: string // 仕入先
}

export const SUPPLIERS = ['山田精工', '東和電子', '北斗金属', '丸紅樹脂', '大和ベアリング', '関東ゴム工業', '社内製作'] as const

const KINDS: Kind[] = ['製品', '組立品', '中間組立', '部品', '加工部品', '材料']
const PREFIX: Record<Kind, string> = { 製品: 'PRD', 組立品: 'ASM', 中間組立: 'SUB', 部品: 'PRT', 加工部品: 'CMP', 材料: 'MAT' }

const NAMES: Record<Kind, string[]> = {
  製品: ['電動アシスト自転車', '業務用エアコン室外機', '産業用ロボットアーム', '家庭用冷蔵庫', 'ドラム式洗濯機', '電動フォークリフト', '自動販売機', '空気清浄機'],
  組立品: ['フレーム組立', '駆動ユニット', '制御基板組立', '外装パネル組立', '配線ハーネス', '冷却ユニット', '操作パネル組立', 'バッテリーパック'],
  中間組立: ['モーター', 'ギアボックス', '電源基板', 'ファンユニット', 'センサー基板', 'ヒンジ部', 'コンプレッサー', 'ドア組立'],
  部品: ['六角ボルト M6×20', '六角ナット M6', '平ワッシャー M6', '深溝玉軸受 6202', '電解コンデンサ 470µF', 'チップ抵抗 10kΩ', 'ブラケット', 'Oリング P20', 'コネクタ 4P', 'ヒューズ 5A'],
  加工部品: ['シャフト φ12', '板金カバー', '樹脂ケース', 'アルミヒートシンク', 'ゴムパッキン', '銅バスバー'],
  材料: ['SPCC 鋼板 t1.6', 'ABS 樹脂ペレット', '銅線 φ0.5', 'アルミ A5052', '鉛フリーはんだ', 'ステンレス SUS304', 'EPDM ゴム', 'ガラス繊維'],
}
const UNITS: Record<Kind, string> = { 製品: '台', 組立品: '式', 中間組立: '個', 部品: '個', 加工部品: '個', 材料: 'kg' }

function createRandom(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const int = (random: () => number, min: number, max: number) => min + Math.floor(random() * (max - min + 1))
const pick = <T,>(random: () => number, values: readonly T[]): T => values[Math.floor(random() * values.length)]

// 深さごとの子の数と、子を持たない(末端になる)確率
const CHILDREN: [number, number][] = [[4, 7], [3, 6], [2, 5], [1, 4], [1, 3], [0, 0]]
const LEAF_P = [0, 0.05, 0.25, 0.45, 0.6, 1]

export function createBom(total = 20_000): BomRow[] {
  const random = createRandom(20261201)
  const rows: BomRow[] = []
  let seq = 0
  const codeSeq: Record<string, number> = {}

  const make = (level: number, parentId: string | null): void => {
    if (rows.length >= total) return
    const kind = KINDS[level]
    seq += 1
    const id = `L${String(seq).padStart(6, '0')}`
    codeSeq[kind] = (codeSeq[kind] ?? 0) + 1
    // 部品と材料は品番を使い回す(同じ部品が別の組立品にも入る)
    const codeNo = level >= 3 ? int(random, 1, 400) : codeSeq[kind]
    const leaf = level === 5 || random() < LEAF_P[level]
    const name = pick(random, NAMES[kind])
    const row: BomRow = {
      id,
      parentId,
      code: `${PREFIX[kind]}-${String(codeNo).padStart(level === 0 ? 3 : 5, '0')}`,
      name: level === 0 ? `${name} ${String.fromCharCode(65 + (seq % 26))}${int(random, 100, 999)}` : name,
      kind,
      qty: level === 0 ? 1 : kind === '材料' ? Math.round(random() * 500) / 100 + 0.05 : int(random, 1, 12),
      unit: UNITS[kind],
      unitPrice: leaf ? (kind === '材料' ? int(random, 80, 3000) : int(random, 5, 4000)) : null,
      supplier: leaf ? pick(random, SUPPLIERS.slice(0, 6)) : '社内製作',
    }
    rows.push(row)
    if (leaf) return
    const [min, max] = CHILDREN[level]
    const n = int(random, min, max)
    for (let i = 0; i < n; i++) make(level + 1, id)
  }

  while (rows.length < total) make(0, null)
  return rows
}

let added = 0
export function createChildPart(parent: BomRow): BomRow {
  added += 1
  const level = Math.min(5, KINDS.indexOf(parent.kind) + 1)
  const kind = KINDS[level]
  return {
    id: `N${String(added).padStart(5, '0')}`,
    parentId: parent.id,
    code: `${PREFIX[kind]}-NEW${added}`,
    name: `新しい${kind}`,
    kind,
    qty: 1,
    unit: UNITS[kind],
    unitPrice: 0,
    supplier: SUPPLIERS[0],
  }
}
