const { chromium } = require('playwright')
const BASE = process.env.BASE || 'http://localhost:5683'
const nopage = process.argv.includes('nopage')
;(async () => {
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: 1600, height: 900 } })
  const page = await context.newPage()
  const logs = []
  page.on('console', (m) => { if (m.type() === 'warning' || m.type() === 'error') logs.push(m.text()) })
  page.on('pageerror', (e) => logs.push('pageerror ' + e.message))
  await page.goto(BASE + '/?fail=0&delay=300' + (nopage ? '&nopage=1' : ''))
  await page.waitForFunction(() => window.__app.rows().length > 0 && !document.querySelector('.ssg-root--loading'))
  await page.waitForTimeout(1500)
  await page.evaluate(() => {
    window.__lt = []
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)) }).observe({ type: 'longtask' })
    document.addEventListener('pointerdown', () => { window.__t0 = performance.now() }, true)
    window.__frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(() => r(performance.now() - window.__t0), 0)))
  })
  const lt = () => page.evaluate(() => { const a = window.__lt; window.__lt = []; return a })
  const elapsed = async (cond, arg) => { await page.waitForFunction(cond, arg, { polling: 'raf', timeout: 60000 }); return Math.round(await page.evaluate(() => window.__frame())) }
  const firstKey = () => page.evaluate(() => document.querySelector('[data-pane="center"][data-row-key]')?.getAttribute('data-row-key'))
  const out = {}
  if (!nopage) {
    // 1 → 最後のページ
    await lt()
    await page.locator('.ssg-pager-button--page').last().click()
    out.toLast = await elapsed(() => window.__grid.getPageInfo().page === window.__grid.getPageInfo().pageCount - 1 && document.querySelector('[data-pane="center"][data-row-key]')?.getAttribute('data-row-key') === String(window.__grid.getPageInfo().firstRow + 1))
    out.toLastLT = await lt()
    // 最後 → 1
    await page.locator('.ssg-pager-button--page').first().click()
    out.toFirst = await elapsed(() => window.__grid.getPageInfo().page === 0 && document.querySelector('[data-pane="center"][data-row-key]')?.getAttribute('data-row-key') === '1')
    // › を 10 回続けて
    await lt()
    const nb = await (await page.$('.ssg-pager-button--next')).boundingBox()
    await page.evaluate(() => { window.__t0 = performance.now() })
    for (let i = 0; i < 10; i++) await page.mouse.click(nb.x + nb.width / 2, nb.y + nb.height / 2)
    const tStart = await page.evaluate(() => window.__t0)
    await page.waitForFunction(() => window.__grid.getPageInfo().page === 10 && document.querySelector('[data-pane="center"][data-row-key]')?.getAttribute('data-row-key') === String(window.__grid.getPageInfo().firstRow + 1), null, { polling: 'raf', timeout: 30000 }).catch(() => {})
    out.next10 = { page: (await page.evaluate(() => window.__grid.getPageInfo())).page, lt: await lt() }
  }
  // 並べ替え(品名 昇順)
  const sortBy = async (col, dir) => {
    await page.hover(`[role="columnheader"][data-ssg-col-key="${col}"]`)
    const bb = await (await page.$(`[role="columnheader"][data-ssg-col-key="${col}"] .ssg-icon-btn`)).boundingBox()
    await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2)
    await page.waitForSelector('[role="menu"] [role="menuitemradio"]')
    const before = await firstKey()
    await lt()
    await page.click(`[role="menu"] [role="menuitemradio"]:has-text("${dir}")`)
    const ms = await elapsed((b) => document.querySelector('[data-pane="center"][data-row-key]')?.getAttribute('data-row-key') !== b, before)
    return { ms, lt: await lt() }
  }
  out.sortName = await sortBy('name', '昇順')
  out.sortPrice = await sortBy('price', '降順')
  // 全体フィルター
  await page.click('input[placeholder="グローバルフィルター"]')
  await lt()
  const tg = Date.now()
  await page.keyboard.type('せんべい')
  await page.waitForFunction(() => window.__grid.getRowCounts().shown < 50000, null, { timeout: 60000 })
  out.globalFilter = { ms: Date.now() - tg, shown: await page.evaluate(() => window.__grid.getRowCounts().shown), lt: await lt() }
  await page.fill('input[placeholder="グローバルフィルター"]', '')
  await page.waitForFunction(() => window.__grid.getRowCounts().shown === 100000, null, { timeout: 60000 })
  // 列フィルター(applyState)
  await lt()
  out.colFilter = await page.evaluate(async () => {
    const t0 = performance.now()
    window.__grid.applyState({ filters: { columnFilters: { category: { kind: 'set', values: ['飲料'] } } } })
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)))
    return { ms: Math.round(performance.now() - t0), shown: window.__grid.getRowCounts().shown }
  })
  out.colFilter.lt = await lt()
  // メモリ
  const cdp = await context.newCDPSession(page)
  await cdp.send('HeapProfiler.collectGarbage')
  const heap = await cdp.send('Runtime.getHeapUsage')
  out.heapMB = Math.round(heap.usedSize / 1e5) / 10
  out.dom = await page.evaluate(() => document.querySelectorAll('*').length)
  console.log(nopage ? 'NOPAGE' : 'PAGINATION', JSON.stringify(out))
  if (logs.length) console.log('LOGS', logs.join('\n'))
  await browser.close()
})()
