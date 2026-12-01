const { open, focusInfo } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('/')
  const k = page.keyboard
  for (let i = 0; i < 9; i++) await k.press('Tab')
  await k.press('ArrowRight'); await k.press('ArrowRight'); await k.press('ArrowDown'); await k.press('ArrowDown')
  await k.press('Delete'); await page.waitForTimeout(300)
  const r = await page.evaluate(() => {
    const t = document.querySelector('.ssg-body-row[data-pane="center"][data-row-key="111"] .ssg-tree-toggle')
    const row = window.__rows.find((x) => x.id === '111')
    return { label: t?.getAttribute('aria-label'), tooltip: t?.getAttribute('data-ssg-tooltip'), name: JSON.stringify(row.name), rowNumber: document.querySelector('.ssg-body-row[data-pane="left"][data-row-key="111"] .ssg-row-header-cell')?.textContent }
  })
  console.log('科目名を Delete で空に', JSON.stringify(r))
  // 空白だけ
  await k.press('F2'); await k.type('   '); await k.press('Enter'); await page.waitForTimeout(300)
  await k.press('ArrowUp')
  const r2 = await page.evaluate(() => document.querySelector('.ssg-body-row[data-pane="center"][data-row-key="111"] .ssg-tree-toggle')?.getAttribute('aria-label'))
  console.log('空白だけ', JSON.stringify(r2), JSON.stringify(await page.evaluate(() => window.__rows.find((x) => x.id === '111').name)))
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
