const { open, activeCell } = require('./lib.cjs')
;(async () => {
  for (const q of ['?follow=position', '?follow=row']) {
    const { browser, page } = await open({ query: q })
    await page.getByLabel('変更のある条だけ').check(); await page.waitForTimeout(400)
    for (let i = 0; i < 3; i++) { await page.evaluate(() => window.__rd4.main().goToNextChange()); await page.waitForTimeout(120) }
    await page.evaluate(() => window.__rd4.main().focus())
    await page.keyboard.press('Enter'); await page.waitForTimeout(250)
    await page.keyboard.press('ArrowUp'); await page.keyboard.press('Enter'); await page.waitForTimeout(500)
    console.log(q, 'after retype cl-006 → active', (await activeCell(page, '.app > .ssg-root'))?.rowKey)
    await browser.close()
  }
})()
