const { chromium } = require('/opt/node-tools/node_modules/playwright')
;(async () => {
  const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: 1400, height: 800 }, deviceScaleFactor: 1 })
  const logs = []; page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`))
  await page.addInitScript(() => {
    localStorage.setItem('g1-stock-grid', JSON.stringify({ version: 2, columnWidths: { tokyo_total: 120 }, filters: { globalText: '', columnFilters: {} }, sort: [], closedColumnGroups: ['tokyo', 'osaka_q2'] }))
    window.__first = null
    new MutationObserver(() => { if (window.__first) return; const t = document.querySelector('[data-ssg-col-group="tokyo"]'); if (t) { window.__first = { cls: t.className, w: t.getBoundingClientRect().width, months: document.querySelectorAll('.ssg-header-cell[data-ssg-col-key^="tokyo_m"]').length } } }).observe(document, { subtree: true, childList: true, attributes: true })
  })
  await page.goto('http://127.0.0.1:5601/'); await page.waitForSelector('.ssg-col-group-cell'); await page.waitForTimeout(500)
  console.log('first seen', JSON.stringify(await page.evaluate(() => window.__first)))
  console.log('events', JSON.stringify(await page.evaluate(() => window.__events ?? [])), 'stateChanges', await page.evaluate(() => window.__stateChanges ?? 0))
  console.log('closed now', JSON.stringify(await page.evaluate(() => window.__grid.getState().closedColumnGroups)), 'tokyo_total width', await page.evaluate(() => document.querySelector('.ssg-header-cell[data-ssg-col-key="tokyo_total"]').getBoundingClientRect().width))
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
