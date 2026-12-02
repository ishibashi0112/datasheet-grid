// 勘定科目表のデータ(大区分 → 中区分 → 小区分 → 科目)。生成で約 600 行。
export type Level = '大区分' | '中区分' | '小区分' | '科目'

export const TAX_CATEGORIES = [
  '課税売上10%',
  '課税売上8%(軽減)',
  '非課税売上',
  '課税仕入10%',
  '課税仕入8%(軽減)',
  '非課税仕入',
  '対象外',
  '不課税',
] as const
export type TaxCategory = (typeof TAX_CATEGORIES)[number]

export type Account = {
  id: string // = コード。rowKeyGetter と getParentKey で使う
  code: string
  parentId: string | null
  name: string
  level: Level
  debit: number | null
  credit: number | null
  tax: TaxCategory | null
  memo: string
}

// 決まった乱数(毎回同じデータ)
function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type Small = { name: string; accounts: string[]; tax: TaxCategory; side: 'debit' | 'credit'; subs?: string[] }
type Mid = { name: string; smalls: Small[] }
type Big = { name: string; mids: Mid[] }

const BANKS = ['みずほ銀行 本店', '商工中金 本店', '京都銀行 四条支店', '三菱UFJ銀行 新宿支店', '三井住友銀行 渋谷支店', 'りそな銀行 池袋支店', 'ゆうちょ銀行', '横浜銀行 本店', '千葉銀行 船橋支店', '静岡銀行 浜松支店']
const CUSTOMERS = ['株式会社さくら商事', '山田工業株式会社', '有限会社ひまわり', '東都電機株式会社', '北斗物産株式会社', '株式会社みなと', '株式会社あおば', '合同会社つばさ', '株式会社大和精機', '株式会社富士見', '株式会社いろは', '日本橋産業株式会社', '株式会社はやぶさ', '株式会社かもめ']
const DEPTS = ['本社', '大阪支店', '名古屋支店', '福岡支店', '札幌支店', '仙台営業所', '広島営業所', '横浜営業所', '神戸営業所', '那覇出張所']

const STRUCTURE: Big[] = [
  {
    name: '資産',
    mids: [
      {
        name: '流動資産',
        smalls: [
          { name: '現金及び預金', accounts: ['現金', '小口現金', '当座預金', '普通預金', '定期預金'], tax: '対象外', side: 'debit', subs: BANKS },
          { name: '売上債権', accounts: ['受取手形', '売掛金', '電子記録債権'], tax: '対象外', side: 'debit', subs: CUSTOMERS },
          { name: '有価証券', accounts: ['売買目的有価証券', '満期保有目的債券'], tax: '非課税売上', side: 'debit' },
          { name: '棚卸資産', accounts: ['商品', '製品', '仕掛品', '原材料', '貯蔵品'], tax: '対象外', side: 'debit', subs: DEPTS.slice(0, 4) },
          { name: 'その他の流動資産', accounts: ['前渡金', '前払費用', '未収入金', '仮払金', '立替金', '短期貸付金'], tax: '対象外', side: 'debit' },
        ],
      },
      {
        name: '固定資産',
        smalls: [
          { name: '有形固定資産', accounts: ['建物', '建物附属設備', '構築物', '機械装置', '車両運搬具', '工具器具備品', '土地', '建設仮勘定'], tax: '課税仕入10%', side: 'debit', subs: DEPTS },
          { name: '無形固定資産', accounts: ['ソフトウェア', '商標権', '特許権', 'のれん'], tax: '課税仕入10%', side: 'debit' },
          { name: '投資その他の資産', accounts: ['投資有価証券', '関係会社株式', '長期貸付金', '差入保証金', '長期前払費用'], tax: '対象外', side: 'debit' },
        ],
      },
      { name: '繰延資産', smalls: [{ name: '繰延資産', accounts: ['創立費', '開業費', '開発費'], tax: '対象外', side: 'debit' }] },
    ],
  },
  {
    name: '負債',
    mids: [
      {
        name: '流動負債',
        smalls: [
          { name: '仕入債務', accounts: ['支払手形', '買掛金', '電子記録債務'], tax: '対象外', side: 'credit', subs: CUSTOMERS },
          { name: '短期借入金', accounts: ['短期借入金', '一年以内返済長期借入金'], tax: '対象外', side: 'credit', subs: BANKS.slice(0, 5) },
          { name: 'その他の流動負債', accounts: ['未払金', '未払費用', '未払法人税等', '未払消費税等', '前受金', '預り金', '仮受金', '賞与引当金'], tax: '対象外', side: 'credit' },
        ],
      },
      {
        name: '固定負債',
        smalls: [
          { name: '長期借入金', accounts: ['長期借入金', '社債'], tax: '対象外', side: 'credit', subs: BANKS.slice(0, 6) },
          { name: 'その他の固定負債', accounts: ['退職給付引当金', '長期未払金', '預り保証金'], tax: '対象外', side: 'credit' },
        ],
      },
    ],
  },
  {
    name: '純資産',
    mids: [
      {
        name: '株主資本',
        smalls: [
          { name: '資本金', accounts: ['資本金'], tax: '対象外', side: 'credit' },
          { name: '資本剰余金', accounts: ['資本準備金', 'その他資本剰余金'], tax: '対象外', side: 'credit' },
          { name: '利益剰余金', accounts: ['利益準備金', '別途積立金', '繰越利益剰余金'], tax: '対象外', side: 'credit' },
          { name: '自己株式', accounts: ['自己株式'], tax: '対象外', side: 'debit' },
        ],
      },
      { name: '評価・換算差額等', smalls: [{ name: '評価差額', accounts: ['その他有価証券評価差額金', '繰延ヘッジ損益'], tax: '対象外', side: 'credit' }] },
    ],
  },
  {
    name: '収益',
    mids: [
      {
        name: '営業収益',
        smalls: [
          { name: '売上高', accounts: ['商品売上高', '製品売上高', '役務収益', '売上値引高'], tax: '課税売上10%', side: 'credit', subs: DEPTS },
          { name: '軽減税率売上', accounts: ['食品売上高', '新聞売上高'], tax: '課税売上8%(軽減)', side: 'credit', subs: DEPTS.slice(0, 3) },
        ],
      },
      {
        name: '営業外収益',
        smalls: [
          { name: '金融収益', accounts: ['受取利息', '受取配当金', '有価証券利息'], tax: '非課税売上', side: 'credit' },
          { name: 'その他の営業外収益', accounts: ['雑収入', '為替差益', '受取家賃'], tax: '課税売上10%', side: 'credit' },
        ],
      },
      { name: '特別利益', smalls: [{ name: '特別利益', accounts: ['固定資産売却益', '投資有価証券売却益', '貸倒引当金戻入益'], tax: '不課税', side: 'credit' }] },
    ],
  },
  {
    name: '費用',
    mids: [
      {
        name: '売上原価',
        smalls: [
          { name: '仕入高', accounts: ['商品仕入高', '原材料仕入高', '仕入値引高'], tax: '課税仕入10%', side: 'debit', subs: CUSTOMERS.slice(0, 6) },
          { name: '製造原価', accounts: ['外注加工費', '製造労務費', '製造経費'], tax: '課税仕入10%', side: 'debit', subs: DEPTS.slice(0, 3) },
        ],
      },
      {
        name: '販売費及び一般管理費',
        smalls: [
          { name: '人件費', accounts: ['役員報酬', '給料手当', '賞与', '法定福利費', '福利厚生費', '退職給付費用'], tax: '対象外', side: 'debit', subs: DEPTS },
          { name: '販売費', accounts: ['広告宣伝費', '販売促進費', '荷造運賃', '支払手数料', '接待交際費'], tax: '課税仕入10%', side: 'debit', subs: DEPTS.slice(0, 4) },
          { name: '一般管理費', accounts: ['旅費交通費', '通信費', '消耗品費', '事務用品費', '水道光熱費', '地代家賃', '賃借料', '保険料', '修繕費', '租税公課', '減価償却費', '新聞図書費', '会議費', '研修費', '諸会費', '雑費'], tax: '課税仕入10%', side: 'debit', subs: DEPTS.slice(0, 3) },
        ],
      },
      {
        name: '営業外費用',
        smalls: [{ name: '金融費用', accounts: ['支払利息', '社債利息', '手形売却損', '為替差損'], tax: '非課税仕入', side: 'debit', subs: BANKS.slice(0, 5) }],
      },
      { name: '特別損失', smalls: [{ name: '特別損失', accounts: ['固定資産売却損', '固定資産除却損', '減損損失', '災害損失'], tax: '不課税', side: 'debit' }] },
    ],
  },
]

const pad = (n: number, w: number) => String(n).padStart(w, '0')

export function createAccounts(): Account[] {
  const rand = mulberry32(20261201)
  const rows: Account[] = []
  const amount = () => Math.round(rand() * 5_000_000 / 100) * 100
  STRUCTURE.forEach((big, bi) => {
    const bigCode = String(bi + 1)
    rows.push({ id: bigCode, code: bigCode, parentId: null, name: big.name, level: '大区分', debit: null, credit: null, tax: null, memo: '' })
    big.mids.forEach((mid, mi) => {
      const midCode = bigCode + String(mi + 1)
      rows.push({ id: midCode, code: midCode, parentId: bigCode, name: mid.name, level: '中区分', debit: null, credit: null, tax: null, memo: '' })
      mid.smalls.forEach((small, si) => {
        const smallCode = midCode + String(si + 1)
        rows.push({ id: smallCode, code: smallCode, parentId: midCode, name: small.name, level: '小区分', debit: null, credit: null, tax: null, memo: '' })
        small.accounts.forEach((acc, ai) => {
          const accCode = smallCode + pad(ai + 1, 2)
          const big1 = amount()
          const small1 = Math.round(big1 * rand() * 0.6 / 100) * 100
          rows.push({
            id: accCode,
            code: accCode,
            parentId: smallCode,
            name: acc,
            level: '科目',
            debit: small.side === 'debit' ? big1 : small1,
            credit: small.side === 'debit' ? small1 : big1,
            tax: small.tax,
            memo: ai === 0 && si === 0 ? '月次で残高確認' : '',
          })
          // 補助科目を持つ科目は、ドキュメントのおすすめどおり自分の金額を空にする(親の金額は補助科目の合計)
          if (small.subs && ai < 6) {
            const self = rows[rows.length - 1]!
            self.debit = null
            self.credit = null
          }
          // 補助科目(銀行・取引先・部門ごと)。科目の下にぶら下げる
          if (small.subs && ai < 6) {
            small.subs.forEach((sub, ki) => {
              const subCode = accCode + '-' + pad(ki + 1, 2)
              const d = amount()
              const c = Math.round(d * rand() * 0.6 / 100) * 100
              rows.push({
                id: subCode,
                code: subCode,
                parentId: accCode,
                name: `${acc}(${sub})`,
                level: '科目',
                debit: small.side === 'debit' ? d : c,
                credit: small.side === 'debit' ? c : d,
                tax: small.tax,
                memo: '',
              })
            })
          }
        })
      })
    })
  })
  return rows
}
