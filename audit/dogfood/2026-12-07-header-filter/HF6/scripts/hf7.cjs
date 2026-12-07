// 見た目: ダーク・条件のボタン・狭い列・縦横にスクロール
const { chromium } = require('playwright')
const { fieldSel } = require('./hflib.cjs')
;(async () => {
  const port = process.argv[2] || '5786'
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 2 })
  const msgs = []
  page.on('console', (m) => { if (!/\[vite\]|React DevTools/.test(m.text())) msgs.push(`[${m.type()}] ${m.text()}`) })
  await page.goto(`http://localhost:${port}/?scene=client&hf=ops&fc=2&theme=dark`)
  await page.waitForSelector('.ssg-body-row[data-row-key]')
  await page.waitForTimeout(800)
  const field = (k) => page.locator(`${fieldSel(k)} input`).first()
  await field('price').click(); await page.keyboard.type('>>'); await page.waitForTimeout(400)
  await field('stock').click(); await page.keyboard.type('5'); await page.keyboard.press('Enter')
  await page.evaluate(() => window.__grid.applyState({ filters: { ...window.__grid.getState().filters, columnFilters: { ...window.__grid.getState().filters.columnFilters, arrival: { kind: 'dateSet', condition: { mode: 'preset', preset: 'thisMonth' }, set: null } } } }))
  await page.waitForTimeout(400)
  await page.screenshot({ path: '/tmp/dogfood-hf/HF6/runs/hf/V-dark-ops.png', clip: { x: 0, y: 140, width: 1200, height: 300 } })
  // 条件のボタンを押す
  await page.locator(`${fieldSel('name')} .ssg-header-filter-operator`).first().click()
  await page.waitForTimeout(300)
  await page.screenshot({ path: '/tmp/dogfood-hf/HF6/runs/hf/V-dark-opmenu.png', clip: { x: 0, y: 140, width: 1200, height: 500 } })
  await page.keyboard.press('Escape')
  // 縦横にスクロール
  await page.locator('.ssg-scroll-container').first().hover()
  await page.mouse.wheel(400, 1500)
  await page.waitForTimeout(500)
  await page.screenshot({ path: '/tmp/dogfood-hf/HF6/runs/hf/V-dark-scrolled.png', clip: { x: 0, y: 140, width: 1200, height: 300 } })
  console.log('console:', msgs.join(' || '))
  await browser.close()
})()
