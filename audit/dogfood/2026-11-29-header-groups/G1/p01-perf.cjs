const { chromium } = require('/opt/node-tools/node_modules/playwright')
;(async () => {
  const results = []
  for (const round of [1, 2]) for (const variant of ['', '?nogroups=1']) {
    const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: 1400, height: 800 }, deviceScaleFactor: 1 })
    await page.goto('http://127.0.0.1:5601/' + variant); await page.waitForSelector('[role="gridcell"]'); await page.waitForTimeout(1500)
    const cdp = await page.context().newCDPSession(page); await cdp.send('Performance.enable')
    const m = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value]))
    const box = await (await page.$('.ssg-scroll-container')).boundingBox()
    await page.mouse.move(box.x + 600, box.y + 300)
    const m0 = await m(); const t0 = Date.now()
    for (let i = 0; i < 40; i++) { await page.mouse.wheel(i < 20 ? 160 : -160, 0); await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))) }
    const m1 = await m(); const t1 = Date.now()
    // vertical
    for (let i = 0; i < 40; i++) { await page.mouse.wheel(0, 300); await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))) }
    const m2 = await m(); const t2 = Date.now()
    // toggle groups 10 times (only when groups)
    let toggleMs = null
    if (!variant) { const tt = Date.now(); for (let i = 0; i < 10; i++) { await page.evaluate((o) => window.__grid.setColumnGroupOpen('tokyo', o), i % 2 === 1); await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))) } toggleMs = Date.now() - tt }
    const d = (a, b, k) => ((b[k] - a[k]) * 1000).toFixed(0)
    results.push(`${round} ${variant || 'groups'} H: wall ${t1 - t0}ms script ${d(m0, m1, 'ScriptDuration')} layout ${d(m0, m1, 'LayoutDuration')} style ${d(m0, m1, 'RecalcStyleDuration')} task ${d(m0, m1, 'TaskDuration')} | V: wall ${t2 - t1} script ${d(m1, m2, 'ScriptDuration')} task ${d(m1, m2, 'TaskDuration')} | nodes ${m2.Nodes} | toggle10 ${toggleMs}`)
    await browser.close()
  }
  console.log(results.join('\n'))
})()
