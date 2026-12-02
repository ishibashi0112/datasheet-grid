// 生成データ(毎回同じになるように種つきの乱数)
export const seeded = (seed: number) => {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}

const pick = <T,>(rand: () => number, list: readonly T[]): T => list[Math.floor(rand() * list.length)]!

export const CUSTOMERS = ['山田商事', '佐藤工業', '鈴木電機', '高橋物産', '田中製作所', '伊藤建設', '渡辺食品', '中村薬品'] as const
export const PRODUCTS = ['ボルト M6', 'ナット M6', 'ワッシャー', 'ベアリング 608', '六角レンチ', 'ドライバーセット', '結束バンド', '配線カバー', 'LED 電球', '延長コード']
export const STATUSES = ['受付', '手配中', '出荷済み', '保留'] as const

// ---------- 受注明細 ----------
export type Order = {
  id: string
  orderNo: string // サーバーが採番(新しい行は空)
  customer: string
  product: string
  qty: number | null
  price: number | null
  dueDate: string | null
  status: string
  note: string
}

let tmpSeq = 0
/** 末尾の空の入力欄の行(1.9.0 までのやり方)。id は仮の番号。 */
export const createBlankOrder = (): Order => ({
  id: `tmp-${++tmpSeq}`,
  orderNo: '',
  customer: '',
  product: '',
  qty: null,
  price: null,
  dueDate: null,
  status: '',
  note: '',
})

export const isBlankOrder = (row: Order) =>
  row.orderNo === '' &&
  row.customer === '' &&
  row.product === '' &&
  row.qty === null &&
  row.price === null &&
  row.dueDate === null &&
  row.status === '' &&
  row.note === ''

export const createOrders = (count: number): Order[] => {
  const rand = seeded(42)
  return Array.from({ length: count }, (_, i) => {
    const day = 1 + Math.floor(rand() * 28)
    return {
      id: `o-${i + 1}`,
      orderNo: `J${String(2026000 + i + 1)}`,
      customer: pick(rand, CUSTOMERS),
      product: pick(rand, PRODUCTS),
      qty: 1 + Math.floor(rand() * 50),
      price: 100 * (1 + Math.floor(rand() * 40)),
      dueDate: `2026-12-${String(day).padStart(2, '0')}`,
      status: pick(rand, STATUSES),
      note: i % 7 === 0 ? '午前着指定' : '',
    }
  })
}

// ---------- 部署(ツリー) ----------
export type Dept = { id: string; parentId: string | null; name: string; manager: string; headcount: number | null; budget: number | null }

export const createDepts = (): Dept[] => {
  const rand = seeded(7)
  const rows: Dept[] = [{ id: 'hq', parentId: null, name: '本社', manager: '社長 山本', headcount: null, budget: null }]
  const divisions = [
    ['sales', '営業本部', ['東京営業部', '大阪営業部', '名古屋営業部']],
    ['dev', '開発本部', ['基盤開発部', 'アプリ開発部']],
    ['admin', '管理本部', ['総務部', '経理部', '人事部']],
  ] as const
  for (const [divId, divName, depts] of divisions) {
    rows.push({ id: divId, parentId: 'hq', name: divName, manager: `本部長 ${pick(rand, ['加藤', '吉田', '山口'])}`, headcount: null, budget: null })
    depts.forEach((deptName, di) => {
      const deptId = `${divId}-${di + 1}`
      rows.push({ id: deptId, parentId: divId, name: deptName, manager: `部長 ${pick(rand, ['松本', '井上', '木村', '林'])}`, headcount: null, budget: null })
      for (let k = 1; k <= 3; k += 1) {
        rows.push({
          id: `${deptId}-${k}`,
          parentId: deptId,
          name: `第${k}課`,
          manager: `課長 ${pick(rand, ['清水', '山崎', '森', '池田', '橋本'])}`,
          headcount: 3 + Math.floor(rand() * 12),
          budget: 100 * (5 + Math.floor(rand() * 30)),
        })
      }
    })
  }
  return rows
}

// ---------- 売上(行のグループ化) ----------
export type Sale = { id: string; region: string; rep: string; product: string; qty: number | null; amount: number | null }
export const createSales = (count: number): Sale[] => {
  const rand = seeded(11)
  const regions = ['関東', '関西', '中部', '九州']
  const reps = ['佐藤', '鈴木', '高橋', '田中', '伊藤']
  return Array.from({ length: count }, (_, i) => {
    const qty = 1 + Math.floor(rand() * 20)
    return { id: `s-${i + 1}`, region: pick(rand, regions), rep: pick(rand, reps), product: pick(rand, PRODUCTS), qty, amount: qty * 100 * (1 + Math.floor(rand() * 30)) }
  })
}

// ---------- 見積(ラベル行) ----------
export type QuoteLine = { id: string; kind?: 'label'; code: string; name: string; qty: number | null; unitPrice: number | null }
export const createQuoteLines = (): QuoteLine[] => {
  const rand = seeded(5)
  const sections = ['仮設工事', '基礎工事', '躯体工事', '仕上工事', '設備工事']
  const rows: QuoteLine[] = []
  sections.forEach((section, si) => {
    rows.push({ id: `label-${si + 1}`, kind: 'label', code: '', name: section, qty: null, unitPrice: null })
    for (let k = 1; k <= 12; k += 1) {
      rows.push({ id: `q-${si + 1}-${k}`, code: `${String.fromCharCode(65 + si)}-${String(k).padStart(3, '0')}`, name: `${section} 項目${k}`, qty: 1 + Math.floor(rand() * 30), unitPrice: 500 * (1 + Math.floor(rand() * 40)) })
    }
  })
  return rows
}

// ---------- SSRM の在庫 ----------
export type Stock = { id: number; code: string; name: string; warehouse: string; qty: number; status: string }
export const createStocks = (count: number): Stock[] => {
  const rand = seeded(99)
  return Array.from({ length: count }, (_, i) => ({
    id: i + 1,
    code: `P-${String(i + 1).padStart(5, '0')}`,
    name: pick(rand, PRODUCTS),
    warehouse: pick(rand, ['東京倉庫', '大阪倉庫', '福岡倉庫']),
    qty: Math.floor(rand() * 500),
    status: pick(rand, ['在庫あり', '残りわずか', '欠品']),
  }))
}
