const { open, cellCenter } = require('./lib.cjs')
const out = (...a) => console.log(...a.map(x => typeof x === 'string' ? x : JSON.stringify(x)))
async function heap(page) {
  const client = await page.context().newCDPSession(page)
  await client.send('HeapProfiler.collectGarbage')
  await client.send('HeapProfiler.collectGarbage')
  const { usedSize } = await client.send('Runtime.getHeapUsage')
  return Math.round(usedSize / 1048576 * 10) / 10
}
const waitFor = (page, fnSrc) => page.evaluate(async (src) => {
  const f = new Function('return (' + src + ')()')
  const t0 = window.__t0
  for (let i = 0; i < 2000; i++) {
    if (f()) break
    await new Promise(r => requestAnimationFrame(r))
  }
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
  return Math.round(performance.now() - t0)
}, fnSrc.toString())
;(async () => {
  const runs = Number(process.argv[3] || 2)
  for (const span of (process.argv[2] || '1,0').split(',')) {
    for (let run = 0; run < runs; run++) {
      const t = Date.now()
      const { browser, page, logs } = await open(`?span=${span}&n=100000`)
      const loadMs = Date.now() - t
      const h0 = await heap(page)
      // Ctrl+End
      let c = await cellCenter(page, 1, 'product')
      await page.mouse.click(c.x, c.y)
      await page.evaluate(() => { window.__t0 = performance.now() })
      await page.keyboard.press('Control+End')
      const ctrlEnd = await waitFor(page, () => !!document.querySelector('.ssg-body-row[data-row-index="99999"]'))
      await page.evaluate(() => { window.__t0 = performance.now() })
      await page.keyboard.press('Control+Home')
      const ctrlHome = await waitFor(page, () => !!document.querySelector('.ssg-body-row[data-row-index="0"]'))
      // 縦の大きな移動(スクロールバーを中ほどへ = scrollTop を書く)
      await page.evaluate(() => { window.__t0 = performance.now(); const s = document.querySelector('.ssg-scroll-container'); s.scrollTop = s.scrollHeight / 2 })
      const jump = await waitFor(page, () => !!document.querySelector('.ssg-body-row[data-row-index="49990"]') || !!document.querySelector('.ssg-body-row[data-row-index="50000"]'))
      // ホイールで少しずつ 30 回
      const sc = await page.evaluate(() => { const b = document.querySelector('.ssg-scroll-container').getBoundingClientRect(); return { x: b.x + 500, y: b.y + 300 } })
      await page.mouse.move(sc.x, sc.y)
      await page.evaluate(() => { window.__lt = 0; window.__po = new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt += e.duration }); window.__po.observe({ type: 'longtask', buffered: false }); window.__t0 = performance.now() })
      for (let i = 0; i < 30; i++) { await page.mouse.wheel(0, 120); await page.waitForTimeout(16) }
      const wheel = await page.evaluate(() => Math.round(window.__lt))
      // 並べ替え(品名)
      const firstKey = await page.evaluate(() => window.__grid.getRowKey(0))
      await page.evaluate(() => { window.__t0 = performance.now(); window.__grid.applyState({ sort: [{ columnKey: 'product', direction: 'asc' }] }) })
      const sort = await waitFor(page, new Function(`return () => window.__grid.getRowKey(0) !== ${JSON.stringify(firstKey)}`)())
      const h1 = await heap(page)
      // 並べ替えを外す
      await page.evaluate(() => { window.__t0 = performance.now(); window.__grid.applyState({ sort: [] }) })
      const unsort = await waitFor(page, () => window.__grid.getRowKey(0) === 'ORD-000001-001')
      // 全体フィルター(時間分割)
      await page.evaluate(() => { window.__t0 = performance.now(); window.__grid.applyState({ filters: { globalText: '井上' } }) })
      const filt = await waitFor(page, () => window.__grid.getRowCounts && window.__grid.getRowCounts().shown < 50000 && !document.querySelector('[aria-busy="true"]'))
      const counts = await page.evaluate(() => window.__grid.getRowCounts())
      // 列フィルター(数量 >= 40)
      await page.evaluate(() => { window.__t0 = performance.now(); window.__grid.applyState({ filters: { globalText: '', columnFilters: {} } }) })
      await waitFor(page, () => window.__grid.getRowCounts().shown === 100000)
      const h2 = await heap(page)
      out({ span, run, loadMs, heapMB: [h0, h1, h2], ctrlEnd, ctrlHome, jump, wheelLongTaskMs: wheel, sort, unsort, filterMs: filt, shown: counts.shown })
      const errs = logs.filter(l => l.includes('error') || l.includes('warn'))
      if (errs.length) out(errs)
      await browser.close()
    }
  }
})()
