const { open, clickCell, rowOf } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open(process.env.Q || '', {})
  const mode = process.argv[2]
  await clickCell(page, 'b5', 'title')
  const rb = await page.locator('.ssg-root').boundingBox()
  const x = rb.x + rb.width - 1, y = 400
  console.log('element at', x, y, await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e && e.className }, [x, y]))
  if (mode === 'drag') { await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x, y + 70, { steps: 5 }); await page.mouse.up() }
  else if (mode === 'click') { await page.mouse.click(x, y) }
  else if (mode === 'downup') { await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.up() }
  await page.waitForTimeout(300)
  await page.evaluate(() => navigator.clipboard.writeText('貼り付けテスト'))
  await clickCell(page, 'b10', 'title'); await page.keyboard.press('Control+v'); await page.waitForTimeout(400)
  console.log(mode, 'paste →', (await rowOf(page, 'b10')).title)
  await browser.close()
})()
