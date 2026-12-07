const L = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await L.open('?nofail=1')
  await L.settle(page)
  const face = (k) => page.evaluate((k) => document.querySelector(`.ssg-header-filter-cell[data-ssg-header-filter-key="${k}"] .ssg-header-filter-operator-face`)?.textContent, k)
  await L.hfCell(page, 'orderCount').locator('select').selectOption('gte')
  await L.cellInput(page, 'orderCount').click()
  await page.keyboard.type('<=3'); await page.keyboard.press('Enter')
  await L.settle(page, 900)
  console.log('HF4-01 prod: face', await face('orderCount'), 'input', await L.cellInput(page, 'orderCount').inputValue(), 'desc', JSON.stringify((await L.state(page)).filters.columnFilters.orderCount), 'SQL', (await L.lastOk(page)).sql.split('\n')[1])
  await page.mouse.click(1400, 800); await L.sleep(300)
  console.log('   after leaving: face', await face('orderCount'), 'input', await L.cellInput(page, 'orderCount').inputValue())
  // HF4-05: code の欄からキーで条件のボタンへ
  await L.cellInput(page, 'code').click()
  const seen = []
  for (const k of ['Shift+Tab', 'Alt+ArrowUp', 'Home', 'ArrowLeft', 'F4']) {
    await L.cellInput(page, 'code').click()
    await page.keyboard.press(k)
    seen.push(k + '→' + (await page.evaluate(() => document.activeElement.tagName + (document.activeElement.getAttribute('aria-label') ? '[' + document.activeElement.getAttribute('aria-label') + ']' : ''))))
  }
  console.log('HF4-05 prod:', seen.join(' | '))
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
