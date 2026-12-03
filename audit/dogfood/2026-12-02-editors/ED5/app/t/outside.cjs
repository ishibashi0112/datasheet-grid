const { open, clickCell, rowOf } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open(process.env.Q || '', {})
  const [px, py] = process.argv[2].split(',').map(Number)
  await clickCell(page, 'b5', process.argv[3] || 'title')
  const el = await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e && (e.className || e.tagName) }, [px, py])
  await page.mouse.click(px, py); await page.waitForTimeout(200)
  await page.evaluate(() => navigator.clipboard.writeText('貼り付けテスト'))
  await clickCell(page, 'b10', 'title'); await page.keyboard.press('Control+v'); await page.waitForTimeout(400)
  const r1 = (await rowOf(page, 'b10')).title
  await page.keyboard.press('Control+v'); await page.waitForTimeout(400)
  const r2 = (await rowOf(page, 'b10')).title
  await clickCell(page, 'b11', 'title'); await page.keyboard.press('Control+v'); await page.waitForTimeout(400)
  console.log(`click ${px},${py} on ${el} (active col ${process.argv[3] || 'title'}) → paste1 ${r1} paste2 ${r2} paste3(b11) ${(await rowOf(page, 'b11')).title}`)
  console.log(logs.filter((l) => !l.includes('[vite]')).join('\n'))
  await browser.close()
})()
