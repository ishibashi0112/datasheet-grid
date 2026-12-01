// 展開行の中のフォーム。行の値を直す(親の setRows か、ハンドルの applyRows で書く)。
import { useState } from 'react'
import type { Inspection } from './data'

export function DetailForm({ row, onChange, onClose }: { row: Inspection; onChange: (patch: Partial<Inspection>) => void; onClose: () => void }) {
  const [finding, setFinding] = useState(row.finding)
  return (
    <div className="detail-form" data-row-id={row.id}>
      <div className="detail-head">
        <strong>
          {row.id} {row.equipment}
        </strong>
        <span>({row.building} / {row.location})</span>
        <button type="button" onClick={onClose}>
          閉じる
        </button>
      </div>
      <label>
        対応状況
        <select aria-label="対応状況" value={row.status} onChange={(e) => onChange({ status: e.target.value as Inspection['status'] })}>
          <option>未対応</option>
          <option>対応中</option>
          <option>完了</option>
        </select>
      </label>
      <label>
        所見
        <textarea aria-label="所見" value={finding} onChange={(e) => setFinding(e.target.value)} onBlur={() => finding !== row.finding && onChange({ finding })} rows={2} />
      </label>
      <label>
        <input type="checkbox" aria-label="異常あり" checked={row.abnormal} onChange={(e) => onChange({ abnormal: e.target.checked })} />
        異常あり
      </label>
    </div>
  )
}
