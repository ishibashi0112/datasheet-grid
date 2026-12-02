// 設定項目のデータ(300 行)。種類ごとに「値」の型が違う。
import type { GridSelectEditorOption } from '@ishibashi0112/spreadsheet-grid'

export type SettingKind = 'text' | 'number' | 'select' | 'multi' | 'date' | 'time' | 'datetime' | 'checkbox'

export type SettingValue = string | number | boolean | string[] | null

export type Setting = {
  id: string
  key: string
  name: string
  kind: SettingKind
  /** select / multi の候補の組の名前 */
  optionSet: OptionSetName | null
  /** number の範囲 */
  min: number | null
  max: number | null
  value: SettingValue
  defaultValue: SettingValue
  updatedAt: string | null
}

export const KIND_OPTIONS: GridSelectEditorOption[] = [
  { value: 'text', label: '文字' },
  { value: 'number', label: '数値' },
  { value: 'select', label: '選択' },
  { value: 'multi', label: '複数選択' },
  { value: 'date', label: '日付' },
  { value: 'time', label: '時刻' },
  { value: 'datetime', label: '日時' },
  { value: 'checkbox', label: 'オン / オフ' },
]

export type OptionSetName = 'theme' | 'channel' | 'weekday' | 'region' | 'role' | 'lang'

export const OPTION_SETS: Record<OptionSetName, GridSelectEditorOption[]> = {
  theme: [
    { value: 'light', label: 'ライト' },
    { value: 'dark', label: 'ダーク' },
    { value: 'auto', label: 'OS に合わせる' },
  ],
  channel: [
    { value: 'mail', label: 'メール' },
    { value: 'slack', label: 'Slack' },
    { value: 'sms', label: 'SMS' },
    { value: 'push', label: 'プッシュ通知' },
    { value: 'teams', label: 'Microsoft Teams' },
  ],
  weekday: [
    { value: 'mon', label: '月曜日' },
    { value: 'tue', label: '火曜日' },
    { value: 'wed', label: '水曜日' },
    { value: 'thu', label: '木曜日' },
    { value: 'fri', label: '金曜日' },
    { value: 'sat', label: '土曜日' },
    { value: 'sun', label: '日曜日' },
  ],
  region: [
    { value: 'tokyo', label: '東京', searchText: 'とうきょう' },
    { value: 'osaka', label: '大阪', searchText: 'おおさか' },
    { value: 'nagoya', label: '名古屋', searchText: 'なごや' },
    { value: 'fukuoka', label: '福岡', searchText: 'ふくおか' },
    { value: 'sapporo', label: '札幌', searchText: 'さっぽろ' },
    { value: 'sendai', label: '仙台', searchText: 'せんだい' },
    { value: 'hiroshima', label: '広島', searchText: 'ひろしま' },
    { value: 'naha', label: '那覇', searchText: 'なは' },
  ],
  role: [
    { value: 'admin', label: '管理者' },
    { value: 'editor', label: '編集者' },
    { value: 'viewer', label: '閲覧者' },
    { value: 'guest', label: 'ゲスト' },
  ],
  lang: [
    { value: 'ja', label: '日本語' },
    { value: 'en', label: '英語' },
    { value: 'zh', label: '中国語' },
    { value: 'ko', label: '韓国語' },
  ],
}

type Template = {
  key: string
  name: string
  kind: SettingKind
  optionSet?: OptionSetName
  min?: number
  max?: number
  def: SettingValue
}

const TEMPLATES: Template[] = [
  { key: 'mail.sender', name: '送信元のメールアドレス', kind: 'text', def: 'noreply@example.co.jp' },
  { key: 'session.timeout', name: 'セッションの有効期限(分)', kind: 'number', min: 5, max: 1440, def: 30 },
  { key: 'ui.theme', name: '画面のテーマ', kind: 'select', optionSet: 'theme', def: 'auto' },
  { key: 'notify.channels', name: '通知の送り先', kind: 'multi', optionSet: 'channel', def: ['mail'] },
  { key: 'billing.closeDate', name: '締め日', kind: 'date', def: '2026-12-25' },
  { key: 'office.open', name: '営業開始時刻', kind: 'time', def: '09:00' },
  { key: 'maint.window', name: '次回メンテナンス日時', kind: 'datetime', def: '2026-12-20T02:00' },
  { key: 'security.mfa', name: '二段階認証を必須にする', kind: 'checkbox', def: false },
  { key: 'office.holidays', name: '定休日', kind: 'multi', optionSet: 'weekday', def: ['sat', 'sun'] },
  { key: 'office.close', name: '営業終了時刻', kind: 'time', def: '18:00' },
  { key: 'ui.pageSize', name: '1 ページの表示件数', kind: 'number', min: 10, max: 500, def: 50 },
  { key: 'ship.regions', name: '配送できる地域', kind: 'multi', optionSet: 'region', def: ['tokyo', 'osaka'] },
  { key: 'user.defaultRole', name: '新しい利用者の権限', kind: 'select', optionSet: 'role', def: 'viewer' },
  { key: 'ui.lang', name: '表示する言語', kind: 'select', optionSet: 'lang', def: 'ja' },
  { key: 'notify.digest', name: 'まとめ通知の送信時刻', kind: 'time', def: '08:30' },
  { key: 'campaign.start', name: 'キャンペーンの開始日時', kind: 'datetime', def: null },
  { key: 'audit.enabled', name: '操作ログを残す', kind: 'checkbox', def: true },
  { key: 'contract.renewal', name: '契約の更新日', kind: 'date', def: null },
  { key: 'mail.footer', name: 'メールの署名', kind: 'text', def: '株式会社サンプル 総務部' },
  { key: 'password.minLength', name: 'パスワードの最小の長さ', kind: 'number', min: 8, max: 64, def: 12 },
]

const UNITS = ['本社', '東京支店', '大阪支店', '名古屋支店', '福岡支店', '札幌営業所', '仙台営業所', '広島営業所', '那覇営業所', '開発センター', '物流センター', 'コールセンター', '研修センター', '品質管理室', '経理部']

const pad = (n: number) => String(n).padStart(2, '0')

function sampleValue(t: Template, i: number): SettingValue {
  switch (t.kind) {
    case 'text':
      return i % 4 === 0 ? (t.def as string) : `${t.def as string}(${i})`
    case 'number': {
      const min = t.min ?? 0
      const max = t.max ?? 100
      return min + ((i * 7) % (max - min + 1))
    }
    case 'select': {
      const opts = OPTION_SETS[t.optionSet!]
      return opts[i % opts.length]!.value
    }
    case 'multi': {
      const opts = OPTION_SETS[t.optionSet!]
      const picked = opts.filter((_, j) => (i + j) % 3 === 0).map((o) => o.value)
      return i % 5 === 0 ? [] : picked
    }
    case 'date':
      return i % 6 === 0 ? null : `2026-${pad((i % 12) + 1)}-${pad((i % 27) + 1)}`
    case 'time':
      return i % 7 === 0 ? null : `${pad(7 + (i % 4))}:${pad((i * 15) % 60)}`
    case 'datetime':
      return i % 5 === 0 ? null : `2026-${pad((i % 12) + 1)}-${pad((i % 27) + 1)}T${pad(i % 24)}:${pad((i * 5) % 60)}`
    case 'checkbox':
      return i % 2 === 0
  }
}

export function createSettings(): Setting[] {
  const rows: Setting[] = []
  for (let u = 0; u < UNITS.length; u++) {
    for (let t = 0; t < TEMPLATES.length; t++) {
      const tpl = TEMPLATES[t]!
      const i = u * TEMPLATES.length + t
      rows.push({
        id: `S${String(i + 1).padStart(4, '0')}`,
        key: `${tpl.key}@${u}`,
        name: `${UNITS[u]}: ${tpl.name}`,
        kind: tpl.kind,
        optionSet: tpl.optionSet ?? null,
        min: tpl.min ?? null,
        max: tpl.max ?? null,
        value: sampleValue(tpl, i),
        defaultValue: tpl.def,
        updatedAt: `2026-11-${pad((i % 28) + 1)}T${pad(8 + (i % 10))}:${pad((i * 13) % 60)}`,
      })
    }
  }
  return rows
}