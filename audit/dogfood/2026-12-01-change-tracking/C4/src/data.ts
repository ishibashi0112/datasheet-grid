// 設備点検記録のデータ(生成)。建物ごとにラベル行で区切る。

export type InspectionResult = 'ok' | 'warn' | 'ng'
export type InspectionStatus = '未対応' | '対応中' | '完了'

export type Inspection = {
  kind: 'item'
  id: string
  building: string
  equipment: string
  location: string
  date: string
  inspector: string
  temperature: number | null
  pressure: number | null
  vibration: number | null
  result: InspectionResult
  abnormal: boolean
  status: InspectionStatus
  finding: string
  note?: string
}

export type SectionLabel = { kind: 'label'; id: string; title: string }

export type Row = Inspection | SectionLabel

export const isInspection = (row: Row): row is Inspection => row.kind === 'item'

export const BUILDINGS = ['本館', '東棟', '西棟', '倉庫棟', '屋外設備'] as const
export const LOCATIONS = ['1F 機械室', '2F 機械室', '3F 廊下', '屋上', '地下ピット', '受電室', '駐車場'] as const
const EQUIPMENTS = ['空調機 AHU', '冷却塔 CT', '給水ポンプ P', '排水ポンプ DP', '受変電設備 TR', '非常用発電機 EG', '消火ポンプ FP', '換気ファン EF', 'エレベーター EV', 'ボイラー B']
const INSPECTORS = ['佐藤 健太', '鈴木 美咲', '高橋 翔', '田中 陽子', '伊藤 大輔', '渡辺 さくら', '山本 拓也', '中村 結衣']
const FINDINGS = ['', '', '', '異音なし', 'フィルター汚れあり。次回交換', 'ベルトの張りを調整した', '軸受けから微小な異音', '配管の保温材に破れ', '']

function rand(seed: number) {
  let s = seed
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff
    return s / 0x7fffffff
  }
}

export function createRows(count = 1000): Row[] {
  const r = rand(42)
  const rows: Row[] = []
  const perBuilding = Math.ceil(count / BUILDINGS.length)
  let n = 0
  for (const building of BUILDINGS) {
    rows.push({ kind: 'label', id: `label-${building}`, title: building })
    for (let i = 0; i < perBuilding && n < count; i++, n++) {
      const eq = EQUIPMENTS[Math.floor(r() * EQUIPMENTS.length)]!
      const temp = Math.round((20 + r() * 50) * 10) / 10
      const vib = Math.round(r() * 80) / 10
      const result: InspectionResult = vib > 6.5 ? 'ng' : vib > 4.5 ? 'warn' : 'ok'
      const day = 1 + Math.floor(r() * 28)
      rows.push({
        kind: 'item',
        id: `INS-${String(n + 1).padStart(4, '0')}`,
        building,
        equipment: `${eq}-${1 + Math.floor(r() * 9)}`,
        location: LOCATIONS[Math.floor(r() * LOCATIONS.length)]!,
        date: `2026-11-${String(day).padStart(2, '0')}`,
        inspector: INSPECTORS[Math.floor(r() * INSPECTORS.length)]!,
        temperature: temp,
        pressure: Math.round(100 + r() * 400),
        vibration: vib,
        result,
        abnormal: result === 'ng',
        status: result === 'ok' ? '完了' : r() > 0.5 ? '対応中' : '未対応',
        finding: FINDINGS[Math.floor(r() * FINDINGS.length)]!,
        note: n % 37 === 0 ? '前回の点検で異音の報告あり' : undefined,
      })
    }
  }
  return rows
}

// 上に固定する基準値の行(表示だけ)
export const STANDARD_ROW: Inspection = {
  kind: 'item',
  id: 'standard',
  building: '',
  equipment: '基準値',
  location: '',
  date: '',
  inspector: '',
  temperature: 60,
  pressure: 450,
  vibration: 4.5,
  result: 'ok',
  abnormal: false,
  status: '完了',
  finding: '温度 60℃ 以下・振動 4.5mm/s 以下',
}
