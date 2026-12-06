const { chromium } = require('playwright')
const BASE = process.env.BASE || 'http://localhost:5683'
const nopage = process.argv.includes('nopage')
;(async () => {
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: 1600, height: 900 } })
  const page = await context.newPage()
  const logs = []
  page.on('console', (m) => { if (m.type() === 'warning' || m.type() === 'error') logs.push(m.text()) })
  await page.goto(BASE + '/?fail=0&delay=300' + (nopage ? '&nopage=1' : ''))
  await page.waitForFunction(() => window.__app.rows().length > 0 && !document.querySelector('.ssg-root--loading'))
  await page.waitForTimeout(1500)
  const out = {}
  if (!nopage) {
    await page.click('label:has-text("高さに合わせる")')
    await page.waitForTimeout(500)
    out.afterToggle = await page.evaluate(() => window.__grid.getPageInfo())
    out.options = await page.evaluate(() => [...document.querySelectorAll('.ssg-pager-size-select option')].map((o) => o.value))
    const t0 = Date.now()
    await page.selectOption('.ssg-pager-size-select', '1000')
    await page.waitForFunction(() => window.__grid.getPageInfo().pageSize === 1000)
    out.to1000ms = Date.now() - t0
    // 3 ページ目へ(行 2001〜3000)
    await page.evaluate(() => window.__grid.setPage(2))
    await page.waitForTimeout(500)
    out.page = await page.evaluate(() => window.__grid.getPageInfo())
  }
  // スクロール: 本体の上で wheel
  const body = await page.evaluate(() => { const r = document.querySelector('[data-pane="center"][data-row-key]').getBoundingClientRect(); return { x: r.x + 300, y: r.y + 200 } })
  await page.mouse.move(body.x, body.y)
  await page.evaluate(() => {
    window.__frames = []; window.__lt = []
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)) }).observe({ type: 'longtask' })
    let last = performance.now()
    const loop = (t) => { window.__frames.push(t - last); last = t; if (window.__frames.length < 100000 && !window.__stop) requestAnimationFrame(loop) }
    requestAnimationFrame(loop)
  })
  for (let i = 0; i < 52; i++) { await page.mouse.wheel(0, 700); await page.waitForTimeout(30) }
  await page.waitForTimeout(500)
  const r = await page.evaluate(() => { window.__stop = true; const f = window.__frames.slice(2).sort((a, b) => a - b); return { n: f.length, p50: Math.round(f[Math.floor(f.length / 2)]), p95: Math.round(f[Math.floor(f.length * 0.95)]), max: Math.round(f[f.length - 1]), over50: f.filter((x) => x > 50).length, lt: window.__lt } })
  out.scroll = r
  out.lastKey = await page.evaluate(() => { const k = [...document.querySelectorAll('[data-pane="center"][data-row-key]')].map((e) => +e.getAttribute('data-row-key')); return [Math.min(...k), Math.max(...k)] })
  const cdp = await context.newCDPSession(page)
  await cdp.send('HeapProfiler.collectGarbage')
  out.heapMB = Math.round((await cdp.send('Runtime.getHeapUsage')).usedSize / 1e5) / 10
  out.dom = await page.evaluate(() => document.querySelectorAll('*').length)
  console.log(nopage ? 'NOPAGE' : 'PAGE1000', JSON.stringify(out))
  if (logs.length) console.log('LOGS', logs.join('\n'))
  await browser.close()
})()
