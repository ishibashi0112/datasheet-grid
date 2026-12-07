// 最小再現: select 列のフィルター画面のフォーカスと Esc(filterOptions の有無・開き方)
const { chromium } = require('playwright')
const url = process.argv[2]
;(async () => {
  const browser = await chromium.launch()
  const page = await (await browser.newContext({ viewport: { width: 900, height: 600 } })).newPage()
  const logs = []
  page.on('console', (m) => { if (m.type() === 'warning' || m.type() === 'error') logs.push(`[${m.type()}] ${m.text()}`) })
  await page.goto(url)
  await page.waitForSelector('.ssg-body-row'); await page.waitForTimeout(500)
  const fd = async () => page.evaluate(() => { const a = document.activeElement; return `${a.tagName}.${String(a.className).split(' ')[0]} "${a.getAttribute('aria-label') ?? ''}"` })
  const pop = () => page.evaluate(() => !!document.querySelector('.ssg-filter-popover'))
  if (await page.locator('[data-ssg-header-filter-key=status] .ssg-header-filter-summary').count()) {
    await page.locator('[data-ssg-header-filter-key=status] .ssg-header-filter-summary').click(); await page.waitForTimeout(500)
    console.log(url, '欄のボタン → focus', await fd(), 'pop', await pop())
    await page.keyboard.press('Escape'); await page.waitForTimeout(300)
    console.log('   Esc → focus', await fd(), 'pop', await pop())
    await page.mouse.click(850, 580); await page.waitForTimeout(300)
  }
  await page.locator('.ssg-body-cell[data-ssg-col-key=status]').first().click()
  await page.keyboard.press('Alt+ArrowDown'); await page.waitForTimeout(400)
  await page.keyboard.press('Enter'); await page.waitForTimeout(600)
  console.log(url, '列メニュー「フィルター…」 → focus', await fd(), 'pop', await pop())
  await page.keyboard.press('Escape'); await page.waitForTimeout(300)
  console.log('   Esc → focus', await fd(), 'pop', await pop())
  console.log('console:', logs.join(' | ') || '(なし)')
  await browser.close()
})()
