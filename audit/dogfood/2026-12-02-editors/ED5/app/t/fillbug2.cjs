const { open, shot, clickCell, rowOf } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open(process.env.Q || '', {})
  const dx = Number(process.argv[2]); const move = process.argv[3] !== 'nomove'
  await clickCell(page, 'b5', 'createdAt')
  const hb = await page.locator('.ssg-fill-handle').first().boundingBox()
  const x = hb.x + dx, y = hb.y + hb.height / 2
  const el = await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e && e.className }, [x, y])
  await page.mouse.move(x, y); await page.mouse.down()
  if (move) await page.mouse.move(x, y + 72, { steps: 8 })
  await page.mouse.up(); await page.waitForTimeout(300)
  const filled = (await rowOf(page, 'b6')).createdAt
  await page.evaluate(() => navigator.clipboard.writeText('貼り付けテスト'))
  await clickCell(page, 'b10', 'title'); await page.keyboard.press('Control+v'); await page.waitForTimeout(400)
  console.log(`dx=${dx} move=${move} el=${el} b6=${filled} paste→${(await rowOf(page, 'b10')).title}`)
  await browser.close()
})()
