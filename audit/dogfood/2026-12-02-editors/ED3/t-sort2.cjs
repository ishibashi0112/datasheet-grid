const { open } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open()
  for (const dir of ['asc', 'desc']) {
    const r = await page.evaluate(async (dir) => {
      const g = window.__app.grid()
      g.applyState({ sort: [{ columnKey: 'labels', direction: dir }] })
      await new Promise((r) => setTimeout(r, 800))
      const ex = g.getExportData({ scope: 'view' })
      const col = ex.columns.findIndex((c) => c.key === 'labels')
      const vals = ex.rows.map((row) => row[col].text)
      return { first: vals.slice(0, 3), atMid: vals.slice(25000, 25003), last: vals.slice(-3), firstEmpty: vals.indexOf('') }
    }, dir)
    console.log(dir, JSON.stringify(r))
  }
  await browser.close()
})()
