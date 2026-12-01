const { open, frames, cellBox, visibleKeys } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open(process.argv[2] || 'depth=0&persist=0')
  await page.waitForTimeout(300)
  const top = async () => (await visibleKeys(page)).slice(0, 2).map((v) => `${v.i}:${v.key}`).join(',')
  const vk = await visibleKeys(page)
  const target = vk[8]
  const b = await cellBox(page, target.key, 'qty')
  await page.mouse.click(b.x, b.y)
  await page.mouse.move(700, 500); await page.mouse.wheel(0, 1500); await page.waitForTimeout(300)
  console.log('前', target.key, JSON.stringify(await page.evaluate(() => ({ s: window.grid.getScrollPosition(), a: window.grid.getActiveCell() }))), await top())
  await page.click('#expand-all'); await frames(page, 3); await page.waitForTimeout(400)
  console.log('全部開く後', JSON.stringify(await page.evaluate(() => ({ s: window.grid.getScrollPosition(), a: window.grid.getActiveCell() }))), await top())
  // 1 つだけ開く(印)で、上の行を開いたとき
  await browser.close()
})()
