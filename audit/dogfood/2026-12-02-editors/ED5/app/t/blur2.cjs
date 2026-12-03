const { open, clickCell, rowOf } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open(process.argv[2] || '')
  const outside = async () => { const b = await page.locator('[data-testid="memo"]').boundingBox(); await page.mouse.click(b.x + 10, b.y + 5); await page.waitForTimeout(300) }
  for (const [name, id, col, text] of [['time unreadable', 'b2', 'start', '25時'], ['time unreadable2', 'b2', 'start', 'abc'], ['date unreadable', 'b4', 'date', '13/45'], ['datetime unreadable', 'b5', 'createdAt', 'あした']]) {
    const before = (await rowOf(page, id))[col]
    await clickCell(page, id, col); await page.keyboard.press('F2'); await page.keyboard.press('Control+a'); await page.keyboard.type(text); await page.waitForTimeout(150)
    await outside()
    const after = (await rowOf(page, id))[col]
    console.log(`${name.padEnd(20)} typed ${text}: ${JSON.stringify(before)} → ${JSON.stringify(after)}`)
    // Enter で確定しようとしたとき
    await clickCell(page, id, col); await page.keyboard.press('F2'); await page.keyboard.press('Control+a'); await page.keyboard.type(text); await page.keyboard.press('Enter'); await page.waitForTimeout(200)
    const still = await page.evaluate(() => !!document.querySelector('.ssg-cell-editor'))
    await outside()
    console.log(`   Enter → editor kept=${still}; then outside click → ${JSON.stringify((await rowOf(page, id))[col])}`)
  }
  await browser.close()
})()
