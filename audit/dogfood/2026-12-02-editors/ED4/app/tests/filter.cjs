const { open, selectCell, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open({ url: 'http://localhost:5654/' })
  const k = page.keyboard
  const count = () => page.evaluate(() => document.querySelector('.ssg-bar-chip')?.textContent)
  const visibleKinds = () => page.evaluate(() => [...new Set([...document.querySelectorAll('[role=row][aria-rowindex] [role=gridcell][aria-colindex="4"]')].map(c => c.textContent))].join(','))
  // グローバルフィルター
  for (const q of ['プッシュ', 'push', '金曜日', 'OS に合わせる', '2026-12-20 02:00', 'true']) {
    await page.fill('.ssg-bar-input', q); await page.waitForTimeout(500)
    console.log(`global "${q}":`, await count(), '| kinds:', await visibleKinds())
  }
  await page.fill('.ssg-bar-input', ''); await page.waitForTimeout(400)
  // 値の列の列メニュー → フィルター(キーボード)
  await selectCell(page, 'S0004', 'value'); await k.press('Alt+ArrowDown'); await page.waitForTimeout(300)
  const items = await page.evaluate(() => [...document.querySelectorAll('[role=menu] [role=menuitem],[role=menu] [role=menuitemradio]')].map(e => e.textContent))
  console.log('column menu:', items)
  const idx = items.findIndex(t => /フィルター/.test(t))
  for (let i = 0; i <= idx; i++) await k.press('ArrowDown')
  await k.press('Enter'); await page.waitForTimeout(600)
  await shot(page, '25-value-filter')
  const pop = await page.evaluate(() => { const d = document.querySelector('[role=dialog][aria-label^="列フィルター"]'); return d ? d.textContent.slice(0, 300) : null })
  console.log('filter popover:', pop)
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
