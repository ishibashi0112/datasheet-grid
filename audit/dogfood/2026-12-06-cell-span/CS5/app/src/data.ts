// 店舗の当番表のデータ(生成)。React 版の比較アプリにも同じものを写す。
export type Kind = '通常' | '応援' | '研修' | '休み' | ''

export type Shift = {
  id: string
  store: string // 店舗
  date: string // 'YYYY-MM-DD'
  slot: string // 時間帯(休業日の行は '休業日')
  staff: string // 担当
  kind: Kind // 区分
  note: string // 備考
  confirmed: boolean // 確認
  phone: string // 連絡先
  closed: boolean // 休業日
  updatedBy: string // 更新者
}

export const STORES = ['渋谷店', '新宿店', '池袋店', '横浜店', '大宮店', '千葉店', '立川店', '町田店', '川崎店', '船橋店']
export const SLOTS = ['早番', '中番', '遅番']
export const KINDS: Kind[] = ['通常', '応援', '研修', '休み']
const FAMILY = ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本', '中村', '小林', '加藤', '吉田', '山田', '佐々木', '山口', '松本', '井上', '木村', '林', '斎藤', '清水']
const GIVEN = ['大翔', '陽菜', '蓮', '結衣', '湊', '葵', '樹', 'さくら', '悠真', '美咲', '翔太', '彩花', '健', '真由', '拓海', '七海']
const NOTES = ['', '', '', '', 'レジ締め担当', '品出し多め', '新人指導', '早上がり希望', '鍵当番', '']

// 決まった値を返す小さな乱数(毎回同じデータにする)
function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 0x100000000
  }
}

function pad(n: number) {
  return String(n).padStart(2, '0')
}

export function makeShifts(total = 5000): Shift[] {
  const r = rng(20261206)
  const rows: Shift[] = []
  const perStore = Math.ceil(total / STORES.length)
  let id = 1
  for (const store of STORES) {
    const start = new Date(2026, 11, 1)
    let count = 0
    let day = 0
    while (count < perStore) {
      const d = new Date(start.getTime() + day * 86400000)
      const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
      day++
      // 水曜の一部は休業日(1 行だけ)
      if (d.getDay() === 3 && r() < 0.35) {
        rows.push({ id: `S${id++}`, store, date, slot: '休業日', staff: '', kind: '', note: '定休日(棚卸し)', confirmed: false, phone: '', closed: true, updatedBy: 'システム' })
        count++
        continue
      }
      for (const slot of SLOTS) {
        const n = 1 + Math.floor(r() * 2) // 時間帯ごとに 1〜2 人
        for (let k = 0; k < n && count < perStore; k++) {
          const staff = FAMILY[Math.floor(r() * FAMILY.length)] + ' ' + GIVEN[Math.floor(r() * GIVEN.length)]
          const kr = r()
          rows.push({
            id: `S${id++}`,
            store,
            date,
            slot,
            staff,
            kind: kr < 0.75 ? '通常' : kr < 0.88 ? '応援' : kr < 0.96 ? '研修' : '休み',
            note: NOTES[Math.floor(r() * NOTES.length)],
            confirmed: r() < 0.6,
            phone: `090-${1000 + Math.floor(r() * 9000)}-${1000 + Math.floor(r() * 9000)}`,
            closed: false,
            updatedBy: '店長',
          })
          count++
        }
      }
    }
  }
  return rows.slice(0, total)
}

const WEEK = ['日', '月', '火', '水', '木', '金', '土']
export function formatDate(v: unknown): string {
  if (typeof v !== 'string' || !v) return ''
  const [y, m, d] = v.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  return `${m}/${d}(${WEEK[dt.getDay()]})`
}
