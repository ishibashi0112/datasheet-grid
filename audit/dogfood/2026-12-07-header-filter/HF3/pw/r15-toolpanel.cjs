const { open, counts } = require('./common.cjs')
;(async () => {
  const { browser, page, logs } = await open('')
  await page.evaluate(() => window.__app.grid().applyState({ filters: { globalText: '', columnFilters: {
    account: { kind: 'textSet', condition: { mode: 'startsWith', value: '旅' }, set: { values: ['旅費交通費', '消耗品費', '通信費'] }, second: { join: 'or', condition: { mode: 'endsWith', value: '品費' } } },
    date: { kind: 'dateSet', condition: { mode: 'onOrAfter', value: '2026-03-01' }, set: null, second: { join: 'and', condition: { mode: 'notEquals', value: '2026-03-15' } } },
    memo: { kind: 'text', value: '', mode: 'notBlank' },
  } } }))
  await page.waitForTimeout(400)
  const exp = await page.evaluate(() => window.__rows.filter((r) => (r.account.startsWith('旅') || r.account.endsWith('品費')) && ['旅費交通費', '消耗品費', '通信費'].includes(r.account) && r.date >= '2026-03-01' && r.date !== '2026-03-15' && r.memo !== '').length)
  console.log('shown', (await counts(page)).shown, 'exp', exp)
  console.log('欄:', await page.evaluate(() => [...document.querySelectorAll('.ssg-header-filter-cell')].map((c) => c.getAttribute('data-ssg-header-filter-key') + '=' + (c.querySelector('input')?.value ?? c.textContent)).join(' / ')))
  await page.locator('.ssg-bar-chip', { hasText: '絞り込み' }).first().click()
  await page.waitForTimeout(700)
  console.log('ツールパネル:', await page.evaluate(() => document.querySelector('.ssg-toolpanel, [role=dialog]')?.innerText.replace(/\n/g, ' | ').slice(0, 600)))
  await page.screenshot({ path: '../shots/r15-toolpanel.png' })
  console.log('console:', logs.join(' | ') || '(なし)')
  await browser.close()
})()
