const { open, shot, st } = require('./lib.cjs')
const out = (...a) => console.log(...a.map(x => typeof x === 'string' ? x : JSON.stringify(x)))
;(async () => {
  const modes = (process.argv[2] || 'group,label,page,detail,tree,drag').split(',')
  for (const mode of modes) {
    const { browser, page, logs } = await open(`?mode=${mode}&n=${process.argv[3] || 100000}`)
    if (mode === 'detail') {
      // ORD1 の 3 行目を開く
      await page.evaluate(() => window.__grid.setDetailRowExpanded('ORD-000001-003', true))
      await page.waitForTimeout(400)
    }
    await shot(page, 'mode-' + mode)
    const spans = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-cell--spanned')].map(c => { const r = c.closest('[data-row-key]'); return `${r.getAttribute('data-row-index')}:${r.getAttribute('data-row-key')}:${c.getAttribute('data-ssg-col-key')}:rs=${c.getAttribute('data-ssg-row-span')}:cs=${c.getAttribute('data-ssg-col-span')}:${c.textContent.slice(0, 12)}` }))
    out(mode, 'spans', spans.slice(0, 30))
    const ex = await page.evaluate(() => { try { const d = window.__grid.getExportData({ includeCellSpans: true, rows: { start: 0, count: 30 }, includeRowKeys: true }); return { cols: d.columns.map(c => c.key ?? c.title ?? c), spans: d.cellSpans, keys: d.rowKeys?.slice(0, 30), n: d.rows.length } } catch (e) { return String(e) } })
    out(mode, 'export', ex)
    out(mode, 'logs', logs.filter(l => !l.includes('vite') && !l.includes('DevTools')))
    await browser.close()
  }
})()
