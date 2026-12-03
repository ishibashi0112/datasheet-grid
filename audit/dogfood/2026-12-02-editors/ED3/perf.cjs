const { chromium } = require('playwright')
const mode = process.argv[2] || 'new'
const width = Number(process.argv[3] || 1400)
;(async () => {
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, locale: 'ja-JP', timezoneId: 'Asia/Tokyo' })
  const page = await context.newPage()
  const logs = []
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(`[${m.type()}] ${m.text()}`) })
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`))
  const cdp = await context.newCDPSession(page)
  await cdp.send('Performance.enable')
  const url = `http://localhost:5653/${mode === 'text' ? '?mode=text' : ''}`
  await page.addInitScript(() => {
    const check = () => { if (document.querySelector('.ssg-body-cell[data-ssg-col-key="labels"]')) { window.__firstCell = performance.now() } else requestAnimationFrame(check) }
    requestAnimationFrame(check)
  })
  const t0 = Date.now()
  await page.goto(url)
  await page.waitForSelector('[data-ssg-col-key="labels"].ssg-body-cell', { timeout: 60000 })
  await page.waitForTimeout(200)
  const firstCell = await page.evaluate(() => window.__firstCell)
  const marks = await page.evaluate(() => Object.fromEntries(performance.getEntriesByType('mark').map((m) => [m.name, Math.round(m.startTime)])))
  await page.waitForTimeout(1500)
  await cdp.send('HeapProfiler.collectGarbage')
  const heap0 = await page.evaluate(() => performance.memory.usedJSHeapSize)
  // 縦のスクロール(ホイール)
  await page.mouse.move(700, 500)
  const measure = async (fn) => {
    await page.evaluate(() => {
      window.__frames = []; window.__lt = 0
      window.__po = new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt += e.duration })
      window.__po.observe({ type: 'longtask' })
      let last = performance.now()
      window.__run = true
      const tick = (t) => { window.__frames.push(t - last); last = t; if (window.__run) requestAnimationFrame(tick) }
      requestAnimationFrame(tick)
    })
    const m0 = await cdp.send('Performance.getMetrics')
    const s = Date.now()
    await fn()
    const wall = Date.now() - s
    const m1 = await cdp.send('Performance.getMetrics')
    const res = await page.evaluate(() => { window.__run = false; window.__po.disconnect(); const f = window.__frames.slice(1).sort((a, b) => a - b); return { frames: f.length, p50: f[Math.floor(f.length * 0.5)], p95: f[Math.floor(f.length * 0.95)], max: f[f.length - 1], over50: f.filter((x) => x > 50).length, longTask: Math.round(window.__lt) } })
    const g = (m, n) => m.metrics.find((x) => x.name === n).value
    res.scriptMs = Math.round((g(m1, 'ScriptDuration') - g(m0, 'ScriptDuration')) * 1000)
    res.layoutMs = Math.round((g(m1, 'LayoutDuration') - g(m0, 'LayoutDuration')) * 1000)
    res.recalcMs = Math.round((g(m1, 'RecalcStyleDuration') - g(m0, 'RecalcStyleDuration')) * 1000)
    res.wall = wall
    for (const k of ['p50', 'p95', 'max']) res[k] = Math.round(res[k] * 10) / 10
    return res
  }
  const vwheel = await measure(async () => { for (let i = 0; i < 60; i++) { await page.mouse.wheel(0, 400); await page.waitForTimeout(16) } await page.waitForTimeout(300) })
  // 遠くへ飛ぶ(20 回)
  const perJump = []
  const jumps = await measure(async () => {
    for (let i = 0; i < 20; i++) {
      perJump.push(await page.evaluate((i) => new Promise((res) => { const s = performance.now(); const g = window.__app.grid(); g.setScrollPosition({ top: ((i * 7919) % 50000) * 36 }); requestAnimationFrame(() => requestAnimationFrame(() => res(performance.now() - s))) }), i))
    }
  })
  perJump.sort((a, b) => a - b)
  jumps.perJumpMedian = Math.round(perJump[10]); jumps.perJumpMax = Math.round(perJump[19])
  // 横のスクロール(ホイール)
  await page.evaluate(() => window.__app.grid().setScrollPosition({ top: 0, left: 0 }))
  await page.waitForTimeout(300)
  const hwheel = await measure(async () => { for (let r = 0; r < 3; r++) { for (let i = 0; i < 15; i++) { await page.mouse.wheel(150, 0); await page.waitForTimeout(16) } for (let i = 0; i < 15; i++) { await page.mouse.wheel(-150, 0); await page.waitForTimeout(16) } } await page.waitForTimeout(300) })
  await cdp.send('HeapProfiler.collectGarbage')
  const heap1 = await page.evaluate(() => performance.memory.usedJSHeapSize)
  const dom = await page.evaluate(() => document.querySelectorAll('*').length)
  // 並べ替え(ラベル列 / テキスト列)
  const sortMs = await page.evaluate(async () => {
    const g = window.__app.grid()
    const s = performance.now()
    g.applyState({ sort: [{ columnKey: 'labels', direction: 'asc' }] })
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    return Math.round(performance.now() - s)
  }).catch((e) => 'err ' + e.message)
  console.log(JSON.stringify({ mode, width, wallToFirstCell: Date.now() - t0, firstCellPerfNow: Math.round(firstCell), marks, heap0MB: +(heap0 / 1048576).toFixed(1), heap1MB: +(heap1 / 1048576).toFixed(1), dom, vwheel, jumps, hwheel, sortMs }))
  if (logs.length) console.log(logs.join('\n'))
  await browser.close()
})()
