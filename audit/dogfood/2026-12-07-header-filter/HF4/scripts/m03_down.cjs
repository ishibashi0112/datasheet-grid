// 最小再現: 表のセルをまだ押していない(アクティブセルが無い)ときに欄で ↓
const { chromium } = require('playwright')
const URL = process.argv[2] || 'http://localhost:5774/mini.html'
;(async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 800, height: 700 } })
  const logs = []
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`))
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`))
  const where = () => page.evaluate(() => {
    const a = document.activeElement
    const hf = a?.closest('.ssg-header-filter-cell')
    return (hf ? 'FIELD:' + hf.getAttribute('data-ssg-header-filter-key') : a === document.body ? 'BODY' : String(a?.className).slice(0, 30)) + ' value=' + JSON.stringify(a?.value ?? null)
  })
  const active = () => page.evaluate(() => [...document.querySelectorAll('.ssg-bar-chip')].map((e) => e.textContent).filter((t) => /^セル /.test(t)).join(''))
  await page.goto(URL)
  await page.waitForSelector('.ssg-header-filter-row')
  await page.waitForTimeout(500)
  // A. 何も押していない → 欄を押す → ↓ → 打つ
  await page.locator('.ssg-header-filter-cell[data-ssg-header-filter-key="name"] input').click()
  await page.keyboard.press('ArrowDown')
  console.log('A. no active cell, field ↓ →', await where(), await active())
  await page.keyboard.type('abc')
  await page.waitForTimeout(500)
  console.log('   typed abc →', await where(), 'rows', await page.evaluate(() => document.querySelectorAll('[role="row"][data-row-key]').length))
  // B. 欄の Tab(最後の欄)/ Shift+Tab(最初の欄)/ Esc も
  await page.keyboard.press('Escape')
  console.log('B. Esc →', await where(), await active())
  await page.reload(); await page.waitForSelector('.ssg-header-filter-row'); await page.waitForTimeout(500)
  await page.locator('.ssg-header-filter-cell[data-ssg-header-filter-key="name"] input').click()
  await page.keyboard.press('Shift+Tab')
  console.log('   fresh, first field Shift+Tab →', await where(), await active())
  await page.reload(); await page.waitForSelector('.ssg-header-filter-row'); await page.waitForTimeout(500)
  await page.locator('.ssg-header-filter-cell[data-ssg-header-filter-key="day"] input').click()
  await page.keyboard.press('Tab')
  console.log('   fresh, last field Tab →', await where(), await active())
  // C. セルを押した後なら
  await page.reload(); await page.waitForSelector('.ssg-header-filter-row'); await page.waitForTimeout(500)
  await page.locator('[role="gridcell"]').nth(6).click()
  await page.locator('.ssg-header-filter-cell[data-ssg-header-filter-key="name"] input').click()
  await page.keyboard.press('ArrowDown')
  console.log('C. after clicking a cell, field ↓ →', await where(), await active())
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
