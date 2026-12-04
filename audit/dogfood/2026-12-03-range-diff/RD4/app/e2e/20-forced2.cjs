const { open, shot } = require('./lib.cjs')
;(async () => {
  for (const forced of ['active', 'none']) {
    const { browser, page } = await open({ forcedColors: forced, dsf: 1 })
    await page.evaluate(() => window.__rd4.main().revealRow('cl-new-01'))
    await page.waitForTimeout(500)
    await shot(page, `20-added-${forced}`, { clip: { x: 0, y: 120, width: 1100, height: 650 } })
    await page.evaluate(() => window.__rd4.main().revealRow('cl-150'))
    await page.waitForTimeout(300)
    for (let i = 0; i < 4; i++) { await page.evaluate(() => window.__rd4.main().goToNextChange()); await page.waitForTimeout(150); if (await page.evaluate(() => !!document.querySelector('.app > .ssg-root .ssg-body-row--change-target'))) break }
    await page.waitForTimeout(400)
    const t = await page.evaluate(() => document.querySelector('.app > .ssg-root .ssg-body-row--change-target')?.getAttribute('data-row-key'))
    console.log(forced, 'target', t)
    await shot(page, `20-target-${forced}`, { clip: { x: 0, y: 120, width: 1100, height: 650 } })
    await browser.close()
  }
})()
