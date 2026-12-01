// 応援先の検索 API(ブラウザ内の擬似サーバー)。遅延・失敗・中断を数える。


export type SupportSite = { id: string; name: string; kana: string; area: string }

const SITES: [string, string, string][] = [
  ['中央病院 救急外来', 'ちゅうおうびょういん きゅうきゅうがいらい', '本院'],
  ['中央病院 手術室', 'ちゅうおうびょういん しゅじゅつしつ', '本院'],
  ['中央病院 透析室', 'ちゅうおうびょういん とうせきしつ', '本院'],
  ['北クリニック', 'きたくりにっく', '北区'],
  ['南クリニック', 'みなみくりにっく', '南区'],
  ['東分院 病棟', 'ひがしぶんいん びょうとう', '東区'],
  ['東分院 外来', 'ひがしぶんいん がいらい', '東区'],
  ['西分院 リハビリ室', 'にしぶんいん りはびりしつ', '西区'],
  ['訪問看護ステーション 青葉', 'ほうもんかんごすてーしょん あおば', '青葉区'],
  ['訪問看護ステーション 若葉', 'ほうもんかんごすてーしょん わかば', '若葉区'],
  ['老健 さくらの里', 'ろうけん さくらのさと', '北区'],
  ['老健 ひまわり', 'ろうけん ひまわり', '南区'],
  ['健診センター', 'けんしんせんたー', '本院'],
  ['地域連携室', 'ちいきれんけいしつ', '本院'],
  ['医療安全管理室', 'いりょうあんぜんかんりしつ', '本院'],
  ['感染対策室', 'かんせんたいさくしつ', '本院'],
  ['薬局 駅前店', 'やっきょく えきまえてん', '中央区'],
  ['薬局 大通店', 'やっきょく おおどおりてん', '中央区'],
  ['保育所 たんぽぽ', 'ほいくしょ たんぽぽ', '本院'],
  ['物流センター', 'ぶつりゅうせんたー', '港区'],
]

export const SUPPORT_SITES: SupportSite[] = SITES.flatMap(([name, kana, area], i) => [
  { id: `S${String(i * 3 + 1).padStart(3, '0')}`, name, kana, area },
  { id: `S${String(i * 3 + 2).padStart(3, '0')}`, name: `${name}(夜間)`, kana: `${kana} やかん`, area },
  { id: `S${String(i * 3 + 3).padStart(3, '0')}`, name: `${name}(土日)`, kana: `${kana} どにち`, area },
])

let fr = 0
export const failRate = () => fr
export const setFailRate = (v: number) => { fr = v }
export const stats = { calls: 0, aborts: 0, failures: 0, resolved: 0, queries: [] as string[] }
let sv = 0
export const statsVersion = () => sv
export const setStatsVersion = (f: (v: number) => number) => { sv = f(sv) }
const bump = () => setStatsVersion((v) => v + 1)

const norm = (s: string) => s.normalize('NFKC').toLowerCase().replace(/\s+/g, '')

export function searchSupportSites(query: string, signal: AbortSignal): Promise<SupportSite[]> {
  stats.calls++
  stats.queries.push(query)
  bump()
  const delay = 250 + Math.floor(Math.random() * 250)
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      if (Math.random() < failRate()) {
        stats.failures++
        bump()
        reject(new Error('応援先の検索に失敗しました(擬似)'))
        return
      }
      const q = norm(query)
      const hits = SUPPORT_SITES.filter((s) => !q || norm(s.name).includes(q) || norm(s.kana).includes(q) || s.id.toLowerCase().includes(q))
      stats.resolved++
      bump()
      resolve(hits.slice(0, 50))
    }, delay)
    signal.addEventListener('abort', () => {
      clearTimeout(timer)
      stats.aborts++
      bump()
      reject(new DOMException('Aborted', 'AbortError'))
    })
  })
}
