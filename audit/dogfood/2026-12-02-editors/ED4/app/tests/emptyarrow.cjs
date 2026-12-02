const { open, selectCell } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open({ url: 'http://localhost:5654/' })
  const k = page.keyboard
  const v = () => page.evaluate(() => document.activeElement.value)
  const now = await page.evaluate(() => new Date().toTimeString().slice(0, 5))
  for (const [id, label] of [['S0026', 'time strict(空にする)'], ['S0016', 'datetime(空)'], ['S0018', 'date calendar(空)']]) {
    for (const key of ['ArrowUp', 'ArrowDown']) {
      await selectCell(page, id, 'value'); await k.press('Delete'); await page.waitForTimeout(80); await k.press('Enter'); await page.waitForTimeout(150)
      await k.press(key); const a = await v(); await k.press(key); const b = await v()
      console.log(`${label} now=${now} ${key}: 1 回目=${a} 2 回目=${b}`)
      await k.press('Escape'); await page.waitForTimeout(100)
    }
  }
  await browser.close()
})()
