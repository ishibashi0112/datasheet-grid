const { open, shot, st, cellCenter } = require('./lib.cjs')
const out = (...a) => console.log(...a.map(x => typeof x === 'string' ? x : JSON.stringify(x)))
;(async () => {
  const { browser, page, logs } = await open('')
  await page.evaluate(() => window.__grid.scrollToRow(200, { align: 'center' }))
  await page.waitForTimeout(400)
  const c = await cellCenter(page, 200, 'product')
  await page.mouse.click(c.x, c.y)
  out('start', (await st(page)).active, (await st(page)).scroll)
  for (const k of ['ArrowLeft', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowRight']) {
    await page.keyboard.press(k); await page.waitForTimeout(200)
    const s = await st(page)
    out(k, s.active, s.scroll.top)
  }
  await shot(page, 'arrowbig')
  await browser.close()
})()
