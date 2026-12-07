const { open, state, counts } = require('./common.cjs')
;(async () => {
  const { browser, page, logs } = await open('')
  const btn = (k) => page.evaluate((k) => { const b = document.querySelector(`[data-ssg-header-filter-key=${k}] .ssg-header-filter-summary`); return b ? `'${b.textContent}' aria='${b.getAttribute('aria-label')}'` : null }, k)
  const cases = [
    ['status', { kind: 'select', value: 'approved' }],
    ['dept', { kind: 'set', values: ['営業部'] }],
    ['dept', { kind: 'set', mode: 'exclude', values: ['営業部'] }],
    ['dept', { kind: 'set', values: ['営業部', '総務部', '経理部'] }],
    ['dept', { kind: 'set', values: [] }],
  ]
  for (const [k, v] of cases) {
    await page.evaluate(({ k, v }) => window.__app.grid().applyState({ filters: { globalText: '', columnFilters: { [k]: v } } }), { k, v })
    await page.waitForTimeout(300)
    console.log(JSON.stringify(v), '→', await btn(k), 'shown', (await counts(page)).shown, 'chips', await page.evaluate(() => [...document.querySelectorAll('.ssg-bar-chip')].map((c) => c.textContent).slice(0, 4).join('|')))
  }
  // ポップオーバーで 1 つ選ぶ(UI)
  await page.evaluate(() => window.__app.grid().applyState({ filters: { globalText: '', columnFilters: {} } }))
  await page.waitForTimeout(300)
  await page.locator('[data-ssg-header-filter-key=dept] .ssg-header-filter-summary').click()
  await page.waitForTimeout(500)
  console.log('popover focus', await page.evaluate(() => document.activeElement.className + ' ' + document.activeElement.getAttribute('aria-label')))
  console.log(await page.evaluate(() => document.querySelector('.ssg-filter-popover')?.innerText.slice(0, 300)))
  console.log('console:', logs.join(' | ') || '(なし)')
  await browser.close()
})()
