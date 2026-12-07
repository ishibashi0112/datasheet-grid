const { chromium } = require('playwright')
const url = process.argv[2]
;(async () => {
  const browser = await chromium.launch()
  const page = await (await browser.newContext({ viewport: { width: 1400, height: 900 } })).newPage()
  await page.goto(url)
  await page.waitForFunction(() => document.querySelectorAll('.ssg-body-row').length > 3 && !document.querySelector('.ssg-root--loading'), null, { timeout: 60000 })
  await page.waitForTimeout(1500)
  const fd = async () => page.evaluate(() => { const a = document.activeElement; return `${a.tagName}.${String(a.className).split(' ')[0]}` })
  const open = async (how) => {
    const t0 = Date.now()
    if (how === 'button') await page.locator('[data-ssg-header-filter-key=status] .ssg-header-filter-summary').click()
    else { await page.locator('.ssg-body-cell[data-ssg-col-key=status]').first().click(); await page.keyboard.press('Alt+ArrowDown'); await page.waitForTimeout(300); await page.keyboard.press('Enter') }
    const t1 = Date.now()
    const samples = []
    for (let i = 0; i < 12; i++) { samples.push(`${Date.now() - t0}ms:${await fd()}${await page.evaluate(() => document.querySelector('.ssg-filter-popover') ? '+pop' : '')}`); await page.waitForTimeout(250) }
    console.log(how, 'click took', t1 - t0, 'ms;', samples.join(' '))
    await page.keyboard.press('Escape'); await page.waitForTimeout(400)
    console.log('  Esc →', await fd(), await page.evaluate(() => !!document.querySelector('.ssg-filter-popover')))
    await page.keyboard.press('Escape'); await page.waitForTimeout(400)
    console.log('  Esc2 →', await fd(), await page.evaluate(() => !!document.querySelector('.ssg-filter-popover')))
    await page.mouse.click(1390, 890); await page.waitForTimeout(400)
  }
  if (!url.includes('base')) await open('button')
  await open('menu')
  await browser.close()
})()
