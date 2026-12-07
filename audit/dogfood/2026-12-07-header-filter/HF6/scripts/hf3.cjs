// 欄で入れた条件と、表に出ている行・件数がそろうまでの時間を追う
const { chromium } = require('playwright')
const { fieldSel } = require('./hflib.cjs')
;(async () => {
  const port = process.argv[2] || '5786'
  const q = process.argv[3] || 'scene=client&hf=1&fc=2'
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
  await page.goto(`http://localhost:${port}/?${q}`)
  await page.waitForSelector('.ssg-body-row[data-row-key]')
  await page.waitForTimeout(800)
  const field = (k) => page.locator(`${fieldSel(k)} input`).first()
  const probe = () => page.evaluate(() => {
    const g = window.__grid
    const bar = document.querySelector('.ssg-bar-chip')?.textContent
    const rows = [...document.querySelectorAll('.ssg-body-row[data-pane="center"][data-row-key]')]
    const prices = rows.map((r) => r.querySelector('[data-ssg-col-key="price"]')?.textContent).slice(0, 40)
    return { f: Object.keys(g.getState().filters.columnFilters).join(','), shown: g.getRowCounts().shown, bar, prices: prices.slice(0, 5).join('|'), bad: prices.filter((p) => p && Number(p.replace(/,/g, '')) <= 1000).length }
  })
  const trace = async (label, ms = 1500) => {
    const t0 = Date.now(); const out = []
    let last = ''
    while (Date.now() - t0 < ms) {
      const p = await probe()
      const s = JSON.stringify(p)
      if (s !== last) { out.push(`${Date.now() - t0}ms ${s}`); last = s }
      await page.waitForTimeout(40)
    }
    console.log(label + '\n  ' + out.join('\n  '))
  }
  await field('code').click()
  await page.keyboard.type('12')
  await trace('品番 12')
  await field('price').click()
  await page.keyboard.type('>1000')
  await page.keyboard.press('Enter')
  await trace('単価 >1000 Enter')
  await page.locator('.ssg-scroll-container').first().hover()
  await page.mouse.wheel(0, 200)
  await trace('ホイール後', 600)
  await browser.close()
})()
