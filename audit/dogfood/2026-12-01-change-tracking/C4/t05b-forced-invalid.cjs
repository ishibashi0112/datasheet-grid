const { open, clickCell, typeInCell, cellBox } = require('./helpers.cjs')
;(async () => {
  for (const forced of [false, true]) {
    const { browser, page } = await open({ query: '?fail=0', context: { deviceScaleFactor: 1 } })
    if (forced) await page.emulateMedia({ forcedColors: 'active' })
    await typeInCell(page, 'INS-0003', 'temperature', '999')
    await typeInCell(page, 'INS-0004', 'temperature', '999') // 入力エラーで未保存
    await clickCell(page, 'INS-0006', 'pressure')
    await page.mouse.move(5, 5)
    await page.waitForTimeout(300)
    const b = await cellBox(page, 'INS-0003', 'temperature')
    await page.screenshot({ path: `shots/05b-${forced ? 'forced' : 'normal'}.png`, clip: { x: b.x - 4, y: b.y - 4, width: b.width + 8, height: b.height * 2 + 8 } })
    await browser.close()
  }
})()
