const { chromium } = require('playwright')
;(async () => {
  const browser = await chromium.launch()
  for (const c of ['warn1', 'warn2']) {
    const page = await browser.newPage({ viewport: { width: 800, height: 700 } })
    const logs = []
    page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`))
    page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`))
    await page.goto('http://localhost:5774/mini.html?case=' + c)
    await page.waitForSelector('.ssg-root')
    await page.waitForTimeout(800)
    console.log(c, 'header filter row:', await page.locator('.ssg-header-filter-row').count(), 'pref cell:', await page.evaluate(() => document.querySelector('.ssg-header-filter-cell[data-ssg-header-filter-key="pref"]')?.innerHTML.slice(0, 300) ?? null))
    if (c === 'warn1') {
      await page.locator('.ssg-header-filter-cell[data-ssg-header-filter-key="pref"] .ssg-header-filter-summary').click()
      await page.waitForTimeout(500)
      console.log('  popover has add-condition:', await page.locator('.ssg-filter-popover').getByText('＋ 条件を追加').count())
    }
    console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
    await page.close()
  }
  await browser.close()
})()
