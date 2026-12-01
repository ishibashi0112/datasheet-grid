const { open, typeInCell } = require('./helpers.cjs')
;(async () => {
  for (const q of ['', '&dark=1']) {
    const { browser, page } = await open({ query: '?fail=0' + q, context: { deviceScaleFactor: 2 } })
    await typeInCell(page, 'INS-0002', 'pressure', '300')
    await typeInCell(page, 'INS-0003', 'pressure', '301')
    await typeInCell(page, 'INS-0004', 'pressure', '302')
    await page.evaluate(() => { window.__grid.scrollToTop(); document.querySelector('main .ssg-scroll-container').scrollLeft = 0 })
    await page.waitForTimeout(200)
    const rh = page.locator('main .ssg-body-row[data-row-key="INS-0002"] .ssg-row-header-cell')
    const b = await rh.boundingBox()
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2)
    const rh2 = await page.locator('main .ssg-body-row[data-row-key="INS-0003"] .ssg-row-header-cell').boundingBox()
    await page.keyboard.down('Shift'); await page.mouse.click(rh2.x + rh2.width / 2, rh2.y + rh2.height / 2); await page.keyboard.up('Shift')
    // hover INS-0004 row header
    const rh4 = await page.locator('main .ssg-body-row[data-row-key="INS-0004"] .ssg-row-header-cell').boundingBox()
    await page.mouse.move(rh4.x + rh4.width / 2, rh4.y + rh4.height / 2)
    await page.waitForTimeout(400)
    console.log(q, await page.evaluate(() => [...document.querySelectorAll('main .ssg-row-header-cell--unsaved')].map((e) => e.className)))
    await page.screenshot({ path: `shots/19-rowsel${q ? '-dark' : ''}.png`, clip: { x: b.x - 4, y: b.y - 40, width: 300, height: 160 } })
    await browser.close()
  }
})()
