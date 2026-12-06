const { open } = require('./lib.cjs')
const out = (...a) => console.log(...a.map(x => typeof x === 'string' ? x : JSON.stringify(x)))
;(async () => {
  for (const span of ['1', '0', '1', '0']) {
    const { browser, page } = await open(`?span=${span}&mode=label`)
    const sc = await page.evaluate(() => { const b = document.querySelector('.ssg-scroll-container').getBoundingClientRect(); return { x: b.x + 500, y: b.y + 300 } })
    await page.mouse.move(sc.x, sc.y)
    const res = await page.evaluate(async () => {
      const s = document.querySelector('.ssg-scroll-container')
      let lt = 0; const po = new PerformanceObserver((l) => { for (const e of l.getEntries()) lt += e.duration }); po.observe({ type: 'longtask' })
      const frames = []
      let last = performance.now()
      for (let i = 0; i < 120; i++) {
        s.scrollTop += 900
        await new Promise(r => requestAnimationFrame(r))
        const now = performance.now(); frames.push(now - last); last = now
      }
      frames.sort((a, b) => a - b)
      po.disconnect()
      return { lt: Math.round(lt), p50: Math.round(frames[60]), p95: Math.round(frames[114]), max: Math.round(frames[119]), total: Math.round(frames.reduce((a, b) => a + b, 0)) }
    })
    out({ span, mode: 'label', ...res })
    await browser.close()
  }
})()
