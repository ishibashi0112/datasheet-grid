// 顧客 100,000 件をブラウザの中で作る(種を決めた乱数なので毎回同じ)
export type Customer = {
  id: number
  code: string
  name: string
  kana: string
  prefecture: string
  city: string
  rank: string
  sales: number | null
  orderCount: number
  lastOrder: string | null
  registeredAt: string
  email: string
  owner: string
  memo: string
}

export const TOTAL_CUSTOMERS = 100_000

export const PREFECTURES = ['北海道', '宮城県', '東京都', '神奈川県', '埼玉県', '千葉県', '愛知県', '大阪府', '京都府', '兵庫県', '広島県', '福岡県', '沖縄県']
const CITIES: Record<string, string[]> = {
  北海道: ['札幌市', '旭川市', '函館市'],
  宮城県: ['仙台市', '石巻市'],
  東京都: ['千代田区', '新宿区', '渋谷区', '世田谷区', '八王子市'],
  神奈川県: ['横浜市', '川崎市', '相模原市'],
  埼玉県: ['さいたま市', '川口市'],
  千葉県: ['千葉市', '船橋市', '柏市'],
  愛知県: ['名古屋市', '豊田市', '岡崎市'],
  大阪府: ['大阪市', '堺市', '豊中市'],
  京都府: ['京都市', '宇治市'],
  兵庫県: ['神戸市', '姫路市', '西宮市'],
  広島県: ['広島市', '福山市'],
  福岡県: ['福岡市', '北九州市', '久留米市'],
  沖縄県: ['那覇市', '沖縄市'],
}
export const RANKS = ['S', 'A', 'B', 'C']
export const OWNERS = ['佐藤 健', '鈴木 花子', '高橋 誠', '田中 美咲', '伊藤 翔', '渡辺 由美', '山本 大輔', '中村 彩']

const SURNAMES: [string, string][] = [
  ['山田', 'ヤマダ'], ['佐藤', 'サトウ'], ['鈴木', 'スズキ'], ['高橋', 'タカハシ'], ['田中', 'タナカ'], ['伊藤', 'イトウ'],
  ['渡辺', 'ワタナベ'], ['山本', 'ヤマモト'], ['中村', 'ナカムラ'], ['小林', 'コバヤシ'], ['加藤', 'カトウ'], ['吉田', 'ヨシダ'],
  ['山口', 'ヤマグチ'], ['松本', 'マツモト'], ['井上', 'イノウエ'], ['木村', 'キムラ'], ['林', 'ハヤシ'], ['清水', 'シミズ'],
]
const GIVEN: [string, string][] = [
  ['太郎', 'タロウ'], ['花子', 'ハナコ'], ['一郎', 'イチロウ'], ['陽菜', 'ヒナ'], ['翔太', 'ショウタ'], ['結衣', 'ユイ'],
  ['大翔', 'ヒロト'], ['美咲', 'ミサキ'], ['健', 'ケン'], ['さくら', 'サクラ'], ['蓮', 'レン'], ['葵', 'アオイ'],
]
const COMPANY_SUFFIX: [string, string][] = [['商事', 'ショウジ'], ['工業', 'コウギョウ'], ['物産', 'ブッサン'], ['製作所', 'セイサクショ'], ['電機', 'デンキ']]
const ROMA: Record<string, string> = {
  山田: 'yamada', 佐藤: 'sato', 鈴木: 'suzuki', 高橋: 'takahashi', 田中: 'tanaka', 伊藤: 'ito', 渡辺: 'watanabe', 山本: 'yamamoto',
  中村: 'nakamura', 小林: 'kobayashi', 加藤: 'kato', 吉田: 'yoshida', 山口: 'yamaguchi', 松本: 'matsumoto', 井上: 'inoue', 木村: 'kimura',
  林: 'hayashi', 清水: 'shimizu',
}

function createRandom(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const pad = (n: number) => String(n).padStart(2, '0')

export function generateCustomers(): Customer[] {
  const random = createRandom(20261207)
  const pick = <T,>(values: readonly T[]): T => values[Math.floor(random() * values.length)]
  const list: Customer[] = []
  for (let i = 0; i < TOTAL_CUSTOMERS; i++) {
    const company = random() < 0.3
    const [sn, sk] = pick(SURNAMES)
    let name: string
    let kana: string
    if (company) {
      const [cs, ck] = pick(COMPANY_SUFFIX)
      name = `株式会社${sn}${cs}`
      kana = `カブシキガイシャ${sk}${ck}`
    } else {
      const [gn, gk] = pick(GIVEN)
      name = `${sn} ${gn}`
      kana = `${sk} ${gk}`
    }
    const prefecture = pick(PREFECTURES)
    const city = pick(CITIES[prefecture])
    const rank = pick(RANKS)
    const salesBlank = random() < 0.05
    const sales = salesBlank ? null : Math.round(random() * random() * 5_000_000)
    const orderCount = Math.floor(random() * random() * 120)
    const hasLast = random() > 0.08
    const ly = 2024 + Math.floor(random() * 3)
    const lm = 1 + Math.floor(random() * 12)
    const ld = 1 + Math.floor(random() * 28)
    const lastOrder = hasLast && !(ly === 2026 && lm === 12 && ld > 6) ? `${ly}-${pad(lm)}-${pad(ld)}` : null
    const ry = 2015 + Math.floor(random() * 11)
    const registeredAt = `${ry}-${pad(1 + Math.floor(random() * 12))}-${pad(1 + Math.floor(random() * 28))}`
    const email = random() < 0.1 ? '' : `${ROMA[sn]}${i + 1}@example.${pick(['jp', 'com', 'co.jp'])}`
    list.push({
      id: i + 1,
      code: `C-${String(i + 1).padStart(6, '0')}`,
      name,
      kana,
      prefecture,
      city,
      rank,
      sales,
      orderCount,
      lastOrder,
      registeredAt,
      email,
      owner: pick(OWNERS),
      memo: random() < 0.02 ? '要フォロー' : '',
    })
  }
  return list
}

export const ALL_CITIES = Object.values(CITIES).flat()
