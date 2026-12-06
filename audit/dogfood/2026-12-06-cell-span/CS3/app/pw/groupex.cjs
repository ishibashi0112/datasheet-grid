const { open, shot } = require('./lib.cjs')
const out = (...a) => console.log(...a.map(x => typeof x === 'string' ? x : JSON.stringify(x)))
;(async () => {
  const { browser, page } = await open('?mode=group')
  // 月の境で顧客が続く所を探す
  const info = await page.evaluate(() => {
    const rows = window.__rows()
    const res = []
    for (let i = 1; i < rows.length && res.length < 3; i++) {
      if (rows[i].month !== rows[i - 1].month && rows[i].customer === rows[i - 1].customer) res.push({ i, a: rows[i - 1].id, b: rows[i].id, cust: rows[i].customer, ma: rows[i - 1].month, mb: rows[i].month })
    }
    return res
  })
  out(info)
  const i = info[0].i
  const ex = await page.evaluate((i) => { const d = window.__grid.getExportData({ includeCellSpans: true, includeRowKeys: true }); const custCol = d.columns.findIndex(c => (c.key ?? c) === 'customer'); const sp = d.cellSpans.filter(s => s.col === custCol && s.row <= i && s.row + s.rowSpan > i - 1); return { custCol, sp, keys: sp.map(s => [d.rowKeys[s.row], d.rowKeys[s.row + s.rowSpan - 1]]), keyAt: [d.rowKeys[i - 1], d.rowKeys[i]] } }, i)
  out('export around boundary', ex)
  const ex2 = await page.evaluate((i) => { const d = window.__grid.getExportData({ includeCellSpans: true, includeRowKeys: true, includeGroupRows: true }); const custCol = d.columns.findIndex(c => (c.key ?? c) === 'customer'); const idx = d.rowKeys.indexOf(window.__rows()[i].id); const sp = d.cellSpans.filter(s => s.col === custCol && s.row <= idx && s.row + s.rowSpan > idx - 2); return { idx, sp, kinds: d.rowKinds?.slice(idx - 2, idx + 1) } }, i)
  out('export with group rows', ex2)
  await page.evaluate((k) => window.__grid.scrollToRow(window.__grid.getViewRowIndex(k), { align: 'center' }), info[0].b)
  await page.waitForTimeout(400)
  await shot(page, 'group-boundary')
  await browser.close()
})()
