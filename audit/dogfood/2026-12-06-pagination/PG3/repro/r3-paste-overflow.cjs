// PG3: ページの下端をはみ出す貼り付けは、はみ出した行を黙って捨てる(知らせも onPasteSkipped も無い)
const { chromium } = require('playwright')
const BASE = process.env.BASE || 'http://localhost:5683'
const nopage = process.argv.includes('nopage')
;(async () => {
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: 1000, height: 800 } })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE })
  const page = await context.newPage()
  await page.goto(BASE + '/min.html?rows=100&auto=0&ps=10' + (nopage ? '&nopage' : ''))
  await page.waitForFunction(() => window.__mgrid)
  if (!nopage) await page.evaluate(() => window.__mgrid.setPage(1)) // 2 ページ目 = 11〜20
  await page.waitForTimeout(300)
  // Excel からコピーした 15 行のつもり
  await page.evaluate(() => navigator.clipboard.writeText(Array.from({ length: 15 }, (_, i) => `メモ${i + 1}`).join('\r\n') + '\r\n'))
  const cell = await page.evaluate(() => { const r = document.querySelector('[data-row-key="16"] [data-ssg-col-key="memo"]').getBoundingClientRect(); return { x: r.x + 20, y: r.y + 10 } })
  await page.mouse.click(cell.x, cell.y)
  await page.keyboard.press('Control+v')
  await page.waitForTimeout(400)
  const written = await page.evaluate(() => window.__rows().filter((r) => r.memo).map((r) => `${r.id}:${r.memo}`))
  console.log(nopage ? 'ページ送りなし' : 'pageSize 10・2 ページ目', '書いた行', written.length, written.join(' '), '\nonPasteSkipped', JSON.stringify(await page.evaluate(() => window.__skipped)), 'page', JSON.stringify(await page.evaluate(() => window.__mgrid.getPageInfo())))
  await page.screenshot({ path: `${__dirname}/../shots/r3-${nopage ? 'nopage' : 'page'}.png` })
  await browser.close()
})()
