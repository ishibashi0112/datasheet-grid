const { open, verifyView } = require('./lib.cjs')
const q = process.argv[2] || 'fail=0'
;(async () => {
  const { browser, page, logs } = await open(q)
  const out = (...a) => console.log(...a)
  const check = async (label, opts = {}) => {
    const r = await page.evaluate((opts) => {
      const g = window.__app.grid()
      const d = g.getExportData({ includeCellSpans: true, includeRowKeys: true, ...(opts.exportOpts || {}) })
      const rows = window.__app.rows(); const m = new Map(rows.map((r) => [r.id, r]))
      const keys = d.rowKeys
      const colKeys = d.columns.map((c) => c.key)
      const vrows = keys.map((k) => m.get(k))
      const exp = []
      const ci = (k) => colKeys.indexOf(k)
      const vert = (key, same) => {
        const c = ci(key); if (c < 0) return
        let s = 0
        for (let i = 1; i <= vrows.length; i++) {
          const a = vrows[i - 1], b = vrows[i]
          const empty = (v) => v == null || v === ''
          if (b && !empty(a[key]) && same(a, b)) continue
          if (i - s > 1) exp.push({ row: s, col: c, rowSpan: i - s, colSpan: 1 })
          s = i
        }
      }
      vert('store', (a, b) => a.store === b.store)
      vert('date', (a, b) => a.store === b.store && a.date === b.date)
      vert('slot', (a, b) => a.store === b.store && a.date === b.date && a.slot === b.slot)
      // 横: 休業日
      const right = colKeys.length - 1 // updatedBy(右固定)の手前まで
      vrows.forEach((r, i) => {
        if (!r.closed) return
        const s = ci('slot'); if (s >= 0) { const end = Math.min(s + 3, right); if (end - s > 1) exp.push({ row: i, col: s, rowSpan: 1, colSpan: end - s }) }
        const n = ci('note'); if (n >= 0) { const end = right; if (end - n > 1) exp.push({ row: i, col: n, rowSpan: 1, colSpan: end - n }) }
      })
      const key = (s) => `${s.row},${s.col},${s.rowSpan},${s.colSpan}`
      const got = new Set((d.cellSpans || []).map(key)); const want = new Set(exp.map(key))
      const missing = [...want].filter((x) => !got.has(x)), extra = [...got].filter((x) => !want.has(x))
      // 値: 行ごとに同じ値
      let valueMismatch = 0
      d.rows.forEach((cells, i) => { const r = vrows[i]; cells.forEach((cell, c) => { const k = colKeys[c]; if (cell.value !== r[k] && !(cell.value == null && r[k] == null)) valueMismatch++ }) })
      return { rows: d.rows.length, cols: colKeys.join(','), spans: (d.cellSpans || []).length, expected: exp.length, missing: missing.slice(0, 5), extra: extra.slice(0, 5), nMissing: missing.length, nExtra: extra.length, valueMismatch }
    }, opts)
    out(label, JSON.stringify(r))
  }
  await check('A) view (all)')
  await check('B) rows {start:495,count:10}', { exportOpts: { rows: { start: 495, count: 10 } } })
  // 並べ替え(日付 昇順)
  await page.evaluate(() => window.__app.grid().applyState({ sort: [{ columnKey: 'date', direction: 'asc' }] })); await page.waitForTimeout(600)
  await check('C) sorted by date')
  // 列を隠す(区分)・入れ替え
  // 絞り込み
  await page.evaluate(() => window.__app.grid().applyState({ sort: [] })); await page.waitForTimeout(400)
  await page.click('.ssg-root input[placeholder*="フィルター"]'); await page.keyboard.type('早番'); await page.waitForTimeout(1200)
  await check('D) filtered 早番')
  await page.fill('.ssg-root input[placeholder*="フィルター"]', ''); await page.waitForTimeout(1000)
  // 選択範囲 scope
  await page.evaluate(() => { const g = window.__app.grid(); g.selectRange({ start: { row: 2, col: 1 }, end: { row: 6, col: 3 } }) }); await page.waitForTimeout(200)
  out('E) selection', await page.evaluate(() => { const d = window.__app.grid().getExportData({ scope: 'selection', includeCellSpans: true }); return JSON.stringify({ sel: window.__app.grid().getSelection(), cols: d.columns.map((c) => c.key), rows: d.rows.length, spans: d.cellSpans }) }))
  // CSV
  const csv = await page.evaluate(() => window.__app.grid().exportCsv().split('\n').slice(0, 7).join('\n'))
  out('F) CSV head\n' + csv)
  const csvClosed = await page.evaluate(() => window.__app.grid().exportCsv().split('\n').find((l) => l.includes('休業日')))
  out('   closed row CSV:', csvClosed)
  // Show で外す → ハンドル → 戻す
  await page.evaluate(() => window.__app.setShown(false)); await page.waitForTimeout(300)
  out('G) hidden: handle getExportData', await page.evaluate(() => { try { const d = window.__app.grid().getExportData({ includeCellSpans: true }); return `rows ${d.rows.length} spans ${d.cellSpans?.length}` } catch (e) { return 'ERR ' + e.message } }))
  await page.evaluate(() => window.__app.setShown(true)); await page.waitForTimeout(800)
  const v = await verifyView(page); out('   re-shown verify', v.checked, v.nProblems, JSON.stringify(v.problems.slice(0, 2)))
  await check('H) after re-show')
  out(logs.filter((l) => !l.includes('[vite]') && !l.includes('EFFECT_WRITES') && !l.includes('in <App>') && !l.includes('at http') && !l.includes('agent repair') && !l.includes('deeper evidence') && !l.includes('what it means')).join('\n'))
  await browser.close()
})()
