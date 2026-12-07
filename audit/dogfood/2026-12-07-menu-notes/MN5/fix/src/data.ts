// 当番の申し送りのサンプルデータ。乱数の種を固定して、開くたびに同じデータになるようにする。
export type Handover = {
  id: string
  date: string // YYYY-MM-DD
  store: string // 店舗
  staff: string // 担当
  category: string // 区分
  count: number | null // 件数
  content: string // 内容
  shift: string // 時間帯
  checker: string // 確認者
  status: string // 対応状況
  due: string // 期限
  customers: number | null // 来客数
  sales: number | null // 売上
  register: number | null // レジ差異
  waste: number | null // 廃棄
  orders: number | null // 発注
  cleaning: string // 清掃
  equipment: string // 設備
  contact: string // 連絡先
  next: string // 次の担当
  remarks: string // 備考
}

export const STORES = ['渋谷店', '新宿店', '池袋店', '横浜店', '大宮店', '千葉店', '立川店', '町田店'] as const
export const CATEGORIES = ['連絡', '設備', '売場', '発注', 'クレーム', '人員', '清掃'] as const
export const SHIFTS = ['早番', '中番', '遅番', '夜勤'] as const
export const STATUSES = ['未対応', '対応中', '完了', '保留'] as const
const FAMILY = ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本', '中村', '小林', '加藤', '吉田', '山田', '佐々木', '松本', '井上']
const GIVEN = ['美咲', '大翔', '陽菜', '蓮', '結衣', '湊', 'さくら', '悠真', '葵', '樹', '凛', '颯太']
const CONTENTS: Record<(typeof CATEGORIES)[number], string[]> = {
  連絡: ['本部から販促物が届いています', '明日の朝礼は 9:00 から', '店長会議の資料を事務所に置きました', '健康診断の案内を配布'],
  設備: ['冷蔵ケース 2 番の温度が高め', 'レジ 3 番のレシートが詰まりやすい', '自動ドアの開きが遅い', '照明が 1 本切れています'],
  売場: ['特売の POP を差し替え済み', 'お菓子の棚が欠品気味', '季節の棚替えを途中まで', '値札の付け忘れあり'],
  発注: ['牛乳を 2 ケース追加発注', '袋の在庫が少ないので発注済み', 'パンの発注を減らした', '新商品の初回発注を確認'],
  クレーム: ['お釣りの間違いのご指摘あり', '駐車場の混雑についてご意見', '商品の破損で返品対応', '接客の言葉遣いのご意見'],
  人員: ['明日の遅番が 1 名欠員', 'アルバイトの面接を 15 時に', '新人の研修を担当してください', 'シフトの交代希望あり'],
  清掃: ['トイレの清掃を 2 回実施', '床のワックスがけ予定', '入口のマットを交換', 'バックヤードの片付け'],
}
const CLEANING = ['済', '一部', '未']
const EQUIPMENT = ['異常なし', '要点検', '修理依頼済み']

function createRandom(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const pick = <T,>(random: () => number, values: readonly T[]): T => values[Math.floor(random() * values.length)]
const person = (random: () => number) => `${pick(random, FAMILY)} ${pick(random, GIVEN)}`

function dateOf(offset: number) {
  const d = new Date(Date.UTC(2026, 0, 1) + offset * 86400000)
  return d.toISOString().slice(0, 10)
}

export function createHandover(index: number): Handover {
  const random = createRandom(index + 1)
  const category = pick(random, CATEGORIES)
  const day = Math.floor(index / 60)
  return {
    id: `H-${String(index + 1).padStart(6, '0')}`,
    date: dateOf(day % 340),
    store: pick(random, STORES),
    staff: person(random),
    category,
    count: random() < 0.08 ? 0 : 1 + Math.floor(random() * 30),
    content: pick(random, CONTENTS[category]),
    shift: pick(random, SHIFTS),
    checker: person(random),
    status: pick(random, STATUSES),
    due: dateOf((day % 340) + 1 + Math.floor(random() * 7)),
    customers: 100 + Math.floor(random() * 900),
    sales: (300 + Math.floor(random() * 2000)) * 1000,
    register: random() < 0.85 ? 0 : Math.floor(random() * 2000) - 1000,
    waste: Math.floor(random() * 40),
    orders: Math.floor(random() * 120),
    cleaning: pick(random, CLEANING),
    equipment: pick(random, EQUIPMENT),
    contact: `03-${String(1000 + Math.floor(random() * 9000))}-${String(1000 + Math.floor(random() * 9000))}`,
    next: person(random),
    remarks: random() < 0.3 ? '至急' : '',
  }
}

export function createHandovers(count: number): Handover[] {
  return Array.from({ length: count }, (_, i) => createHandover(i))
}

let newId = 0
export function createEmptyHandover(): Handover {
  newId += 1
  return {
    id: `N-${Date.now().toString(36)}-${newId}`,
    date: new Date().toISOString().slice(0, 10),
    store: '',
    staff: '',
    category: '',
    count: null,
    content: '',
    shift: '',
    checker: '',
    status: '未対応',
    due: '',
    customers: null,
    sales: null,
    register: null,
    waste: null,
    orders: null,
    cleaning: '',
    equipment: '',
    contact: '',
    next: '',
    remarks: '',
  }
}