const { open, typeInCell, clickCell, cellBox } = require('./helpers.cjs')
;(async () => {
  const touch = process.argv[2] === 'touch'
  const { browser, page } = await open({ query: '?fail=0', context: touch ? { hasTouch: true, isMobile: true, viewport: { width: 900, height: 900 } } : {} })
  const tips = () => page.evaluate(() => [...document.querySelectorAll('.ssg-tooltip')].filter((t) => getComputedStyle(t).visibility !== 'hidden' && getComputedStyle(t).opacity !== '0').map((t) => t.textContent))
  await typeInCell(page, 'INS-0002', 'pressure', '300') // unsaved only
  await typeInCell(page, 'INS-0004', 'pressure', '-5') // min 0 → invalid + unsaved
  await page.mouse.move(2, 2)
  if (!touch) {
    await clickCell(page, 'INS-0001', 'pressure')
    await page.mouse.move(2, 2)
    await page.keyboard.press('ArrowDown') // INS-0002 pressure (unsaved)
    await page.waitForTimeout(900)
    console.log('kb on unsaved', await tips())
    await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown') // INS-0004 (invalid+unsaved)
    await page.waitForTimeout(900)
    console.log('kb on invalid+unsaved', await tips())
    await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowUp') // INS-0001 equipment (note)
    await page.waitForTimeout(900)
    console.log('kb on note', await tips(), JSON.stringify(await page.evaluate(() => window.__grid.getActiveCell())))
  } else {
    for (const [k, c] of [['INS-0002', 'pressure'], ['INS-0004', 'pressure'], ['INS-0001', 'equipment']]) {
      const b = await cellBox(page, k, c)
      await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2)
      await page.waitForTimeout(900)
      console.log('tap', k, c, await tips())
    }
  }
  await browser.close()
})()
