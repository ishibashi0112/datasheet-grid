const { open } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open(process.argv[2] || 'fail=0')
  const info = async (label) => {
    await page.evaluate(() => { const g = window.__app.grid(); g.scrollToRow(g.getViewRowIndex('S39'), { align: 'center' }) }); await page.waitForTimeout(400)
    const r = await page.evaluate(() => {
      const cells = [...document.querySelectorAll('.ssg-body-row[data-row-key="S39"] .ssg-body-cell')].map((c) => `${c.getAttribute('data-ssg-col-key')}${c.getAttribute('data-ssg-col-span') ? '×' + c.getAttribute('data-ssg-col-span') : ''}(${Math.round(c.getBoundingClientRect().width)})`)
      const hdr = [...document.querySelectorAll('.ssg-header-cell[data-ssg-col-key]')].map((h) => h.getAttribute('data-ssg-col-key'))
      const d = window.__app.grid().getExportData({ includeCellSpans: true, rows: { start: 38, count: 1 } })
      return { hdr: hdr.join(','), cells: cells.join(' '), exportCols: d.columns.map((c) => c.key).join(','), spans: JSON.stringify(d.cellSpans) }
    })
    console.log(label, JSON.stringify(r, null, 0))
  }
  await info('default')
  const cols = await page.evaluate(() => window.__app.grid().getState().columns)
  console.log('state.columns', JSON.stringify(cols))
  await page.evaluate(() => { const g = window.__app.grid(); const cs = g.getState().columns.map((c) => c.key === 'confirmed' ? { ...c, visible: false } : c); g.applyState({ columns: cs }) }); await page.waitForTimeout(400)
  await info('hide confirmed')
  await page.evaluate(() => { const g = window.__app.grid(); const cs = g.getState().columns.map((c) => c.key === 'confirmed' ? { ...c, visible: true } : c); const i = cs.findIndex((c) => c.key === 'phone'); const [p] = cs.splice(i, 1); cs.splice(cs.findIndex((c) => c.key === 'note'), 0, p); g.applyState({ columns: cs }) }); await page.waitForTimeout(400)
  await info('phone moved before note')
  await page.evaluate(() => { const g = window.__app.grid(); const cs = g.getState().columns.map((c) => c.key === 'kind' ? { ...c, pinned: 'left' } : c); g.applyState({ columns: cs }) }); await page.waitForTimeout(400)
  await info('kind pinned left')
  await page.evaluate(() => { const g = window.__app.grid(); const cs = g.getState().columns.map((c) => c.key === 'note' ? { ...c, pinned: 'right' } : c.key === 'kind' ? { ...c, pinned: undefined } : c); g.applyState({ columns: cs }) }); await page.waitForTimeout(400)
  await info('note pinned right')
  await page.screenshot({ path: 'shots/22-note-pinned-right.png' })
  console.log(logs.filter((l) => !l.includes('[vite]')).join('\n'))
  await browser.close()
})()
