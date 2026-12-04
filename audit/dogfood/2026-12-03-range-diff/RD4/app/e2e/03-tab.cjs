const { open, shot, focusInfo, activeCell } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open()
  await page.mouse.click(700, 20) // 見出しの余白を押してページにフォーカス
  const order = []
  for (let i = 0; i < 22; i++) {
    await page.keyboard.press('Tab')
    await page.waitForTimeout(80)
    order.push(`${i + 1}: ${await focusInfo(page)}`)
  }
  console.log(order.join('\n'))
  console.log(logs.filter((l) => !l.includes('vite')).join('\n'))
  await browser.close()
})()
