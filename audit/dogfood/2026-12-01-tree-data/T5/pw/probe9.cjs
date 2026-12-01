const { open, frames, cellBox } = require('./lib.cjs')
;(async () => {
  const res = []
  for (const variant of ['click+api', 'api-only', 'click+api+flat', 'click+revealActive']) {
    const { browser, page, logs } = await open(variant.includes('flat') ? 'tree=0&persist=0' : 'depth=0&persist=0')
    await page.waitForTimeout(300)
    const diag = () => logs.filter((x) => x.includes('EFFECT_') && !x.includes('what it means') && !x.includes('repair') && !x.includes('deeper')).length
    if (variant.startsWith('click')) { const b = await cellBox(page, 'L000001', 'name'); await page.mouse.click(b.x + 50, b.y); await frames(page, 2) }
    if (variant === 'click+revealActive') {
      await page.evaluate(() => { window.grid.revealRow('L000008'); window.solidFlush(); window.grid.setActiveCell({ row: window.grid.getViewRowIndex('L000008'), col: 1 }) })
    } else {
      await page.evaluate(() => window.grid.openFind('鉛'))
    }
    await page.waitForTimeout(800)
    res.push(variant + ' ' + diag())
    await browser.close()
  }
  console.log(res.join('\n'))
})()
