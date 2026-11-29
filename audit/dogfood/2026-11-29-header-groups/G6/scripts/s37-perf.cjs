const L = require('./lib.cjs')
;(async () => {
  for (const run of [1, 2]) for (const q of ['', '?nogroups']) {
    const { browser, page, context } = await L.open('http://localhost:5606/' + q, { wait: 1500 })
    const cdp = await context.newCDPSession(page)
    await cdp.send('Performance.enable')
    const body = await L.rectOf(page, '.ssg-scroll-container')
    await page.mouse.move(body.cx, body.cy)
    const m0 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]))
    const t0 = Date.now()
    for (let i = 0; i < 30; i++) { await page.mouse.wheel(i % 10 < 5 ? 120 : -120, 0); await page.waitForTimeout(30) }
    for (let i = 0; i < 30; i++) { await page.mouse.wheel(0, i % 10 < 5 ? 300 : -300); await page.waitForTimeout(30) }
    // 開閉 10 回
    if (!q) for (let i = 0; i < 10; i++) { await page.evaluate((o) => window.__g6.grid().setColumnGroupOpen('w3', o), i % 2 === 1); await page.waitForTimeout(30) }
    else for (let i = 0; i < 10; i++) { await page.evaluate((o) => window.__g6.setCols(window.__g6.cols().map((c) => ['d10','d11','d12','d13','d14','d15'].includes(c.key) ? { ...c, visible: o } : c)), i % 2 === 1); await page.waitForTimeout(30) }
    await page.waitForTimeout(300)
    const m1 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]))
    console.log(`run${run} ${q || 'groups'}: ScriptDuration=${((m1.ScriptDuration - m0.ScriptDuration) * 1000).toFixed(0)}ms Layout=${((m1.LayoutDuration - m0.LayoutDuration) * 1000).toFixed(0)}ms Recalc=${((m1.RecalcStyleDuration - m0.RecalcStyleDuration) * 1000).toFixed(0)}ms nodes=${m1.Nodes} heap=${(m1.JSHeapUsedSize / 1e6).toFixed(1)}MB`)
    await browser.close()
  }
})()
