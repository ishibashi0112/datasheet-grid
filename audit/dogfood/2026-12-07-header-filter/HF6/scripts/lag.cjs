// onFiltersChange(getState)と表の行がそろうまでの遅れ: フィルター画面の Enter と applyState
const { chromium } = require('playwright')
const { openFilter } = require('./lib.cjs')
;(async () => {
  const port = process.argv[2]
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
  await page.goto(`http://localhost:${port}/?scene=client`)
  await page.waitForSelector('.ssg-body-row[data-row-key]')
  await page.waitForTimeout(800)
  const probe = () => page.evaluate(() => {
    const g = window.__grid
    return { f: Object.keys(g.getState().filters.columnFilters).join(','), shown: g.getRowCounts().shown, bar: document.querySelector('.ssg-bar-chip')?.textContent }
  })
  const trace = async (label, ms = 1000) => {
    const t0 = Date.now(); const out = []; let last = ''
    while (Date.now() - t0 < ms) {
      const p = JSON.stringify(await probe())
      if (p !== last) { out.push(`${Date.now() - t0}ms ${p}`); last = p }
      await page.waitForTimeout(20)
    }
    console.log(label + '\n  ' + out.join('\n  '))
  }
  const p = await openFilter(page, 'price', '1')
  await p.locator('input').first().click()
  await page.keyboard.type('1000')
  await page.keyboard.press('Enter')
  await trace('フィルター画面 単価 1000 Enter')
  await page.evaluate(() => window.__grid.applyState({ filters: { globalText: '', columnFilters: { code: { kind: 'text', value: '12' } } } }))
  await trace('applyState 品番 12')
  await browser.close()
})()
