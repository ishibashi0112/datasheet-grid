const L = require('./lib.cjs')
;(async () => {
  for (let i = 0; i < 4; i++) {
    const { browser, page, logs } = await L.open('?nofail=1')
    await L.settle(page)
    await L.cellInput(page, 'name').click()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.type('編集テスト')
    await L.sleep(200)
    const a = await page.evaluate(() => document.activeElement?.className + ' val=' + (document.activeElement?.value ?? ''))
    console.log(i, 'field ↓ then type →', a, await L.barCell(page))
    console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
    await browser.close()
  }
})()
