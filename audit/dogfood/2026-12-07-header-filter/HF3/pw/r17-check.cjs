const { open, counts } = require('./common.cjs')
;(async () => {
  const { browser, page } = await open('')
  await page.evaluate(() => window.__app.grid().applyState({ filters: { globalText: '', columnFilters: { amount: { kind: 'number', raw: '500 より大きい', parsed: { mode: 'comparison', operator: '>', value: 500 } }, date: { kind: 'dateSet', condition: { mode: 'equals', value: '2025-12-05' }, set: null } } } }))
  await page.waitForTimeout(400)
  console.log('shown', (await counts(page)).shown, 'exp', await page.evaluate(() => window.__rows.filter((r) => r.date === '2025-12-05' && r.amount != null && r.amount > 500).length))
  await browser.close()
})()
