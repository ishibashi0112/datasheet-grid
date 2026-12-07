const { chromium } = require('playwright')
;(async () => {
  const port = process.argv[2] || '5776'
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1 })
  const msgs = []
  page.on('console', (m) => { if (!/vite|DevTools/.test(m.text())) msgs.push(`[${m.type()}] ${m.text()}`) })
  page.on('pageerror', (e) => msgs.push(`[pageerror] ${e.message}`))
  await page.goto(`http://localhost:${port}/?scene=client`)
  await page.waitForSelector('.ssg-body-row')
  await page.waitForTimeout(800)
  const cols = ['code','name','category','warehouse','price','stock','arrival','updated','owner','rank']
  for (const [i, key] of cols.entries()) {
    // 1 行目のその列のセルを押す
    const cell = page.locator(`.ssg-body-row[data-row-key="1"] [data-ssg-col-key="${key}"]`).first()
    const count = await cell.count()
    if (!count) { console.log('no cell', key); 
      const html = await page.locator('.ssg-body-row').first().evaluate((e) => e.outerHTML.slice(0, 600)); console.log(html); break }
    await cell.click()
    await page.keyboard.press('Alt+ArrowDown')
    await page.waitForTimeout(300)
    const menu = await page.locator('[role="menu"]').first().innerText().catch(() => '(no menu)')
    console.log('==', key, 'menu:', menu.replace(/\n/g, ' | '))
    await page.getByRole('menuitem', { name: 'フィルター…' }).click()
    await page.waitForTimeout(600)
    const pop = page.locator('.ssg-filter-popover, [role="dialog"]').first()
    const txt = await pop.innerText().catch(() => '(no popover)')
    console.log('popover:', txt.replace(/\n/g, ' | ').slice(0, 600))
    await page.screenshot({ path: `/tmp/dogfood-hf/HF6/shots/explore-${key}.png` })
    await page.keyboard.press('Escape')
    await page.waitForTimeout(200)
  }
  console.log(msgs.join('\n'))
  await browser.close()
})()
