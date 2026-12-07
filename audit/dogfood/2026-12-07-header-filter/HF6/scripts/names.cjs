const { chromium } = require('playwright')
;(async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
  await page.goto('http://localhost:5786/?scene=client&hf=ops&fc=2')
  await page.waitForSelector('.ssg-body-row[data-row-key]')
  await page.evaluate(() => window.__grid.applyState({ filters: { globalText: '', columnFilters: {
    price: { kind: 'number', raw: '1000 未満', parsed: { mode: 'comparison', operator: '<', value: 1000 }, second: { join: 'or', condition: { mode: 'comparison', operator: '>=', value: 9000 } } },
    category: { kind: 'set', values: ['文具', '工具'] }, stock: { kind: 'numberSet', condition: { mode: 'comparison', operator: '<', value: 5 }, set: null } } } }))
  await page.waitForTimeout(400)
  const snap = await page.locator('.ssg-header-filter-row[data-pane="center"]').first().ariaSnapshot()
  console.log(snap)
  console.log(await page.evaluate(() => [...document.querySelectorAll('.ssg-header-filter-cell')].map((c) => [...c.querySelectorAll('button,input,select,[role]')].map((e) => `${c.dataset.ssgHeaderFilterKey}: ${e.tagName} role=${e.getAttribute('role')} label=${e.getAttribute('aria-label')} haspopup=${e.getAttribute('aria-haspopup')} title=${e.getAttribute('title')} desc=${e.getAttribute('aria-describedby')}`).join('\n')).filter(Boolean).join('\n')))
  await browser.close()
})()
