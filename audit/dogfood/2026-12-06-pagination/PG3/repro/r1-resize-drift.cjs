// PG3: autoPageSize の表で高さを変えて戻すと、見ていたページの行が画面から外れる
const { chromium } = require('playwright')
const BASE = process.env.BASE || 'http://localhost:5683'
;(async () => {
  const browser = await chromium.launch()
  const page = await (await browser.newContext({ viewport: { width: 1000, height: 900 } })).newPage()
  const logs = []
  page.on('console', (m) => { if (m.type() === 'warning' || m.type() === 'error') logs.push(m.text()) })
  await page.goto(BASE + '/min.html?rows=5000&auto=1')
  await page.waitForFunction(() => window.__mgrid && window.__mgrid.getPageInfo())
  await page.waitForTimeout(300)
  await page.evaluate(() => window.__mgrid.setPage(20))
  await page.waitForTimeout(300)
  const keys = () => page.evaluate(() => [...new Set([...document.querySelectorAll('[data-pane="center"][data-row-key], [data-row-key]')].map((e) => +e.getAttribute('data-row-key')))].sort((a, b) => a - b))
  const show = async (label) => { const p = await page.evaluate(() => window.__mgrid.getPageInfo()); const k = await keys(); console.log(label, `page=${p.page + 1}/${p.pageCount} size=${p.pageSize} rows=${k[0]}..${k[k.length - 1]}`) }
  await show('はじめ')
  // ウィンドウの下端を引いて縮めて戻す(10px ずつ)
  for (let h = 900; h >= 600; h -= 10) { await page.setViewportSize({ width: 1000, height: h }); await page.waitForTimeout(16) }
  await page.waitForTimeout(300)
  await show('600px まで縮めた')
  for (let h = 600; h <= 900; h += 10) { await page.setViewportSize({ width: 1000, height: h }); await page.waitForTimeout(16) }
  await page.waitForTimeout(300)
  await show('900px へ戻した')
  console.log('onPageChange の回数', await page.evaluate(() => window.__pc.length))
  if (logs.length) console.log('LOGS', logs.join('\n'))
  await browser.close()
})()
