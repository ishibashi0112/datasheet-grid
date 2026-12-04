// 契約書の条項のデータ(前の版と今の版)。種を固定した乱数で毎回同じデータにする。
export type Owner = '法務' | '営業' | '購買' | '経理' | '情報システム'

export type Clause = {
  id: string
  article: string
  heading: string
  body: string
  owner: Owner | null
  due: string | null
}

export const OWNERS: readonly Owner[] = ['法務', '営業', '購買', '経理', '情報システム']

function createRandom(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const HEADINGS = [
  '目的',
  '定義',
  '契約期間',
  '委託業務の内容',
  '委託料',
  '支払条件',
  '秘密保持',
  '個人情報の取扱い',
  '知的財産権の帰属',
  '再委託',
  '検収',
  '契約不適合責任',
  '損害賠償',
  '不可抗力',
  '契約の解除',
  '反社会的勢力の排除',
  '権利義務の譲渡禁止',
  '存続条項',
  '協議事項',
  '管轄裁判所',
]

const SENTENCES = [
  '甲は、乙に対し、本契約に定める条件に従い、別紙に定める業務を委託し、乙はこれを受託する。',
  '乙は、善良な管理者の注意をもって本業務を遂行するものとする。',
  '甲は、乙に対し、委託料として別途定める金額を、毎月末日締め翌月末日までに乙の指定する銀行口座に振り込む方法により支払う。',
  '振込手数料は甲の負担とする。',
  '甲及び乙は、本契約に関して知り得た相手方の技術上又は営業上の情報を、相手方の事前の書面による承諾なく第三者に開示し、又は漏えいしてはならない。',
  '前項の規定は、本契約の終了後も3年間存続する。',
  '乙は、甲の事前の書面による承諾を得た場合を除き、本業務の全部又は一部を第三者に再委託してはならない。',
  '本業務の遂行の過程で生じた著作物の著作権(著作権法第27条及び第28条に定める権利を含む。)は、委託料の支払が完了した時点で乙から甲に移転する。',
  '甲又は乙は、相手方が本契約に違反し、相当の期間を定めて催告したにもかかわらず是正されないときは、本契約の全部又は一部を解除することができる。',
  '本契約に基づく損害賠償の額は、直接かつ現実に生じた通常の損害に限り、損害発生の直前12か月間に甲が乙に支払った委託料の総額を上限とする。',
  '天災地変、戦争、暴動、法令の改廃その他当事者の責めに帰すことのできない事由による履行の遅延又は不能は、債務不履行としない。',
  '本契約に定めのない事項又は本契約の解釈に疑義が生じた事項については、甲乙誠実に協議の上、解決する。',
  '本契約に関する一切の紛争については、東京地方裁判所を第一審の専属的合意管轄裁判所とする。',
  '乙は、納入物の検査に合格しなかった場合、甲の指示に従い、無償で修補又は代替物の納入を行う。',
  '甲は、納入物を受領した日から10営業日以内に検査を行い、その結果を乙に通知する。',
]

const pad = (n: number, len = 3) => String(n).padStart(len, '0')

function makeBody(random: () => number) {
  const count = 1 + Math.floor(random() * 4)
  const parts: string[] = []
  for (let i = 0; i < count; i += 1) {
    parts.push(SENTENCES[Math.floor(random() * SENTENCES.length)]!)
  }
  // 項を改行で分けた条もある
  if (count >= 3 && random() < 0.4) return parts.map((text, i) => `${i + 1} ${text}`).join('\n')
  return parts.join('')
}

function makeDue(random: () => number): string | null {
  if (random() < 0.25) return null
  const month = 1 + Math.floor(random() * 6)
  const day = 1 + Math.floor(random() * 28)
  return `2027-${pad(month, 2)}-${pad(day, 2)}`
}

/** 前の版(第 1 版)の 400 条 */
export function createPreviousVersion(): Clause[] {
  const random = createRandom(20261204)
  const rows: Clause[] = []
  for (let i = 1; i <= 400; i += 1) {
    rows.push({
      id: `cl-${pad(i)}`,
      article: `第${i}条`,
      heading: HEADINGS[(i - 1) % HEADINGS.length]!,
      body: makeBody(random),
      owner: OWNERS[Math.floor(random() * OWNERS.length)]!,
      due: makeDue(random),
    })
  }
  return rows
}

/** 消した条(第 2 版で無くなった条)のキー */
export const REMOVED_IDS = ['cl-004', 'cl-011', 'cl-012', 'cl-030', 'cl-077', 'cl-150', 'cl-151', 'cl-152', 'cl-220', 'cl-301', 'cl-333', 'cl-399']

/** 今の版(第 2 版)= 前の版から本文・担当・期限を変え、条を消し、条を足したもの */
export function createCurrentVersion(previous: readonly Clause[]): Clause[] {
  const random = createRandom(777)
  const removed = new Set(REMOVED_IDS)
  const next: Clause[] = []
  let added = 0
  previous.forEach((row, index) => {
    if (removed.has(row.id)) return
    let copy = row
    // 本文を直した条(約 30)
    if (index % 13 === 2) {
      copy = { ...copy, body: copy.body.replace('3年間', '5年間').replace('10営業日', '15営業日') + '(第2版で追記)' }
    }
    // 担当を替えた条
    if (index % 37 === 5) copy = { ...copy, owner: OWNERS[(OWNERS.indexOf(copy.owner ?? '法務') + 1) % OWNERS.length]! }
    // 期限を替えた条
    if (index % 41 === 9) copy = { ...copy, due: '2027-09-30' }
    next.push(copy)
    // 条を足した所(12 か所)
    if (index % 33 === 20 && added < 12) {
      added += 1
      next.push({
        id: `cl-new-${pad(added, 2)}`,
        article: `${row.article}の2`,
        heading: `${row.heading}(追加)`,
        body: `${SENTENCES[Math.floor(random() * SENTENCES.length)]!}本条は第2版で新設した。`,
        owner: OWNERS[Math.floor(random() * OWNERS.length)]!,
        due: '2027-03-31',
      })
    }
  })
  return next
}
