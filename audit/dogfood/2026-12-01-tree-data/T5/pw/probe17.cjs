const { open, frames, checkTree, cellBox } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open(process.argv[2] || 'depth=0&persist=0')
  await page.waitForTimeout(300)
  const d = (l) => console.log(l, logs.filter((x) => x.includes('EFFECT_WRITES_OWN_SOURCE] effect')).length)
  const b = await cellBox(page, 'L000001', 'name')
  await page.mouse.click(b.x + 50, b.y); d('click')
  await page.keyboard.press('Control+f'); await frames(page, 2); d('ctrl+f')
  await page.keyboard.type(process.argv[3] || '鉛フリーはんだ'); d('typed')
  await page.waitForTimeout(800); d('wait800')
  if (process.env.CHECK) { await checkTree(page, 'x'); d('check') }
  await page.keyboard.press('Enter'); await frames(page, 3); await page.waitForTimeout(300); d('enter')
  await browser.close()
})()
