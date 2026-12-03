// ページの中で: 見えている行の要素の中身と検索の印が、その行のデータと合っているか
window.__verify = function (query, skipIndex) {
  const DEPT = { sales: '営業部', ga: '総務部', dev: '開発部', hr: '人事部', acct: '経理部', mgmt: '管理部' }
  const rows = window.__app.rowsRef()
  const byId = new Map()
  rows.forEach((r, i) => byId.set(String(r.id), { r, i }))
  const problems = []
  let checkedRows = 0, marks = 0, current = 0
  const q = query ? query.toLowerCase() : null
  for (const rowEl of document.querySelectorAll('.ssg-body-row[data-row-key]')) {
    const key = rowEl.getAttribute('data-row-key')
    const hit = byId.get(key)
    if (!hit) { problems.push(`行 ${key} がデータに無い`); continue }
    const idx = Number(rowEl.getAttribute('data-row-index'))
    if (!skipIndex && idx !== hit.i) problems.push(`行 ${key}: data-row-index ${idx} だがデータでは ${hit.i}`)
    checkedRows++
    for (const cell of rowEl.querySelectorAll('.ssg-body-cell[data-ssg-col-key]')) {
      const ck = cell.getAttribute('data-ssg-col-key')
      let expected = hit.r[ck]
      if (ck === 'dept') expected = DEPT[expected] ?? expected
      expected = expected == null ? '' : String(expected)
      const text = cell.textContent
      if (text !== expected) problems.push(`行 ${key} 列 ${ck}: 画面「${text}」データ「${expected}」`)
      const m = cell.querySelectorAll('.ssg-find-mark')
      marks += m.length
      current += cell.querySelectorAll('.ssg-find-mark--current').length
      if (q !== null) {
        const should = expected.toLowerCase().includes(q)
        if (should !== m.length > 0) problems.push(`行 ${key} 列 ${ck}: 印 ${m.length} だが当たり ${should}(「${expected}」)`)
        for (const mk of m) if (mk.textContent.toLowerCase() !== q) problems.push(`行 ${key} 列 ${ck}: 印の文字「${mk.textContent}」`)
      }
    }
  }
  return { checkedRows, marks, current, problems: problems.slice(0, 10), problemCount: problems.length }
}
