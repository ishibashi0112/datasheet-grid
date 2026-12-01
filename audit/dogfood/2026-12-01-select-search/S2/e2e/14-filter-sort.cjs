const { open, sleep, clickCell, cellText } = require('./lib.cjs')
const lastQuery = (page) => page.evaluate(() => { const g = window.__s2.stats.getRows; return g.length ? JSON.stringify(g[g.length - 1].query) : null })
;(async () => {
  const { browser, page, logs } = await open()
  await page.evaluate(() => { window.__s2.config.readDelay = [300, 300] })
  // 仕入先の列メニュー
  { const h = await page.locator('[role="columnheader"][data-ssg-col-key="supplierId"]').boundingBox(); await page.mouse.move(h.x + 50, h.y + h.height / 2); await sleep(200); const b = await page.getByRole('button', { name: '仕入先 の列メニュー' }).boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2) }
  await sleep(300)
  const items = await page.evaluate(() => [...document.querySelectorAll('[role="menuitem"],[role="menuitemradio"]')].map((m) => m.textContent))
  console.log('menu', JSON.stringify(items))
  await page.screenshot({ path: 'shots/14-menu.png' })
  // 昇順
  await page.locator('[role="menuitem"],[role="menuitemradio"]').filter({ hasText: '昇順' }).first().click()
  await sleep(900)
  console.log('sort query', await lastQuery(page))
  console.log('first rows', await cellText(page, (await page.evaluate(() => document.querySelector('[data-row-index="0"]')?.getAttribute('data-row-key'))), 'supplierId'))
  // フィルター
  { const h = await page.locator('[role="columnheader"][data-ssg-col-key="supplierId"]').boundingBox(); await page.mouse.move(h.x + 50, h.y + h.height / 2); await sleep(200); const b = await page.getByRole('button', { name: '仕入先 の列メニュー' }).boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2) }
  await sleep(300)
  const filterItem = page.locator('[role="menuitem"],[role="menuitemradio"]').filter({ hasText: 'フィルター…' }).first()
  console.log('filter item count', await filterItem.count())
  await filterItem.click()
  await sleep(500)
  await page.screenshot({ path: 'shots/14-filter-popover.png' })
  const inputs = await page.evaluate(() => [...document.querySelectorAll('input')].map((i) => i.placeholder + '|' + i.getAttribute('aria-label') + '|' + i.className))
  console.log('inputs', JSON.stringify(inputs))
  await page.keyboard.type('大阪', { delay: 0 })
  await sleep(200)
  await page.keyboard.press('Enter')
  await sleep(1200)
  console.log('filter query', await lastQuery(page))
  const r0 = await page.evaluate(() => document.querySelector('[data-row-index="0"]')?.getAttribute('data-row-key'))
  console.log('first row', r0, await cellText(page, r0, 'supplierId'))
  await page.screenshot({ path: 'shots/14-filtered.png' })
  // フィルター中に検索の列で編集(仕入先を大阪以外へ)→ 行は残る? 
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
