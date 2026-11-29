const { open, gstate, groupCells } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs, shot } = await open()
  for (const h of ['22', '34']) {
    await page.locator('[data-testid=group-height]').getByText(h, { exact: true }).click()
    await page.waitForTimeout(400)
    const g = await groupCells(page)
    const hdr = await page.evaluate(() => ['code', 'safety', 'tokyo_m04', 'tokyo_total', 'allTotal'].map(k => { const e = document.querySelector(`.ssg-header-cell[data-ssg-col-key="${k}"]`); const r = e.getBoundingClientRect(); return `${k}:${Math.round(r.y)}+${Math.round(r.height)}` }).join(' '))
    const corner = await page.evaluate(() => { const e = document.querySelector('.ssg-corner-cell'); const r = e.getBoundingClientRect(); return `${Math.round(r.y)}+${Math.round(r.height)}` })
    const body = await page.evaluate(() => { const e = document.querySelector('[role="gridcell"]'); const r = e.getBoundingClientRect(); return Math.round(r.y) })
    console.log(h, 'groups', [...new Set(g.map(x => `${x.y}+${x.h}`))].join(','), 'hdr', hdr, 'corner', corner, 'body y', body)
    await shot(`23-height-${h}`, { clip: { x: 0, y: 140, width: 1400, height: 180 } })
  }
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
