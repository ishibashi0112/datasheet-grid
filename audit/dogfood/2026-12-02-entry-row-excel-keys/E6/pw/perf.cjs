// 本番ビルドで入力行あり / なしの速さを比べる(受注 300 行 + 1 万行の最小)
const { chromium } = require('playwright')
const base = process.argv[2] || 'http://localhost:5646/'
;(async () => {
  const browser = await chromium.launch()
  const out = []
  for (let round = 1; round <= 2; round += 1) {
    for (const q of ['nr=1&xl=1&tr=1', 'nr=0&xl=0&tr=0']) {
      const page = await browser.newPage({ viewport: { width: 1400, height: 800 } })
      const t0 = Date.now()
      await page.goto(`${base}#orders?${q}`)
      await page.waitForFunction(() => !!window.__e6?.grids?.orders && document.querySelectorAll('.ssg-body-row').length > 5)
      const load = Date.now() - t0
      await page.waitForTimeout(800)
      const box = await page.locator('.ssg-body-row[data-row-key="o-1"] [data-ssg-col-key="qty"]').first().boundingBox()
      await page.mouse.click(box.x + 5, box.y + 5)
      const t1 = Date.now()
      for (let i = 0; i < 60; i += 1) await page.keyboard.press('ArrowDown')
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
      const arrows = Date.now() - t1
      const edit = await page.evaluate(async () => {
        const times = []
        for (let i = 0; i < 20; i += 1) {
          const s = performance.now()
          window.__e6.grids.orders.applyRows((prev) => prev.map((r, j) => (j === i ? { ...r, note: 'x' + i } : r)))
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
          times.push(performance.now() - s)
        }
        times.sort((a, b) => a - b)
        return Math.round(times[10])
      })
      const sort = await page.evaluate(async () => {
        const s = performance.now()
        window.__e6.grids.orders.applyState({ sort: [{ columnKey: 'qty', direction: 'desc' }] })
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
        return Math.round(performance.now() - s)
      })
      const scroll = await page.evaluate(async () => {
        const s = performance.now()
        for (let i = 0; i < 10; i += 1) { window.__e6.grids.orders.scrollToBottom(); await new Promise((r) => requestAnimationFrame(r)); window.__e6.grids.orders.scrollToTop?.(); await new Promise((r) => requestAnimationFrame(r)) }
        return Math.round(performance.now() - s)
      })
      const heap = await page.evaluate(() => Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1e5) / 10)
      out.push({ round, q, load, arrows60: arrows, applyRowsMedian: edit, sort, scroll20: scroll, heapMB: heap })
      await page.close()
    }
  }
  console.table(out)
  await browser.close()
})()
