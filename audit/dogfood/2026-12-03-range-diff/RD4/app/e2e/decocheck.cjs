// 飾りの枠の四角と、範囲のセルの四角を照らし合わせる
module.exports.decoCheck = (page, decos, rootSel = '.app > .ssg-root') =>
  page.evaluate(({ decos, rootSel }) => {
    const root = document.querySelector(rootSel)
    const out = []
    for (const d of decos) {
      const frames = [...root.querySelectorAll(`[data-ssg-range-decoration="${d.id}"]`)].map((f) => f.getBoundingClientRect())
      // 範囲のセル(描かれているもの)をペインごとに
      const byPane = {}
      for (const rk of d.rowKeys) {
        for (const ck of d.columnKeys) {
          const cell = root.querySelector(`.ssg-body-row[data-row-key="${rk}"]:not(.ssg-body-row--removed) [data-ssg-col-key="${ck}"]`)
          if (!cell) continue
          const pane = cell.closest('[data-pane]')?.getAttribute('data-pane')
          const b = cell.getBoundingClientRect()
          const u = byPane[pane] || { l: 1e9, t: 1e9, r: -1e9, b: -1e9 }
          byPane[pane] = { l: Math.min(u.l, b.left), t: Math.min(u.t, b.top), r: Math.max(u.r, b.right), b: Math.max(u.b, b.bottom) }
        }
      }
      const cells = Object.entries(byPane).map(([p, u]) => `${p}:${Math.round(u.l)},${Math.round(u.t)}-${Math.round(u.r)},${Math.round(u.b)}`)
      const fr = frames.map((b) => `${Math.round(b.left)},${Math.round(b.top)}-${Math.round(b.right)},${Math.round(b.bottom)}`)
      // ずれ: それぞれの枠に一番近いセル群との差
      let worst = 0
      for (const b of frames) {
        let best = 1e9
        for (const u of Object.values(byPane)) {
          const dlt = Math.max(Math.abs(b.left - u.l), Math.abs(b.top - u.t), Math.abs(b.right - u.r), Math.abs(b.bottom - u.b))
          best = Math.min(best, dlt)
        }
        worst = Math.max(worst, best)
      }
      const label = root.querySelector(`[data-ssg-range-decoration="${d.id}"] .ssg-range-decoration-label`) || [...root.querySelectorAll('.ssg-range-decoration-label')].find((l) => l.closest(`[data-ssg-range-decoration="${d.id}"]`))
      out.push(`${d.id}: frames=${fr.join(' ')} cells=${cells.join(' ')} worstDiff=${frames.length ? worst.toFixed(1) : '-'}`)
    }
    return out
  }, { decos, rootSel })
