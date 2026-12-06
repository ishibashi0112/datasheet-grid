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
  await page.evaluate(() => {
    window.__lt = []
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)) }).observe({ type: 'longtask' })
  })
  const lt = () => page.evaluate(() => { const a = window.__lt; window.__lt = []; return a })
  const out = {}
  // 取り込み
  await lt()
  let t = Date.now()
  await page.click('button:has-text("価格表を取り込む")')
  await page.waitForSelector('.ssg-root--loading')
  out.loadingOnMs = Date.now() - t
  await page.waitForFunction(() => !document.querySelector('.ssg-root--loading'), null, { timeout: 30000 })
  await page.waitForFunction(() => (window.__app.changes?.cellCount ?? 0) > 1000, null, { timeout: 30000 })
  out.importMs = Date.now() - t
  out.importLT = await lt()
  out.changes = await page.evaluate(() => window.__app.changes)
  // ▼ を 20 回(ボタン)
  const nb = await (await page.$('.ssg-bar-diff-nav-btn >> nth=1')).boundingBox()
  const times = []
  for (let i = 0; i < 20; i++) {
    const before = await page.evaluate(() => JSON.stringify(window.__grid.getActiveCell()))
    const t0 = Date.now()
    await page.mouse.click(nb.x + nb.width / 2, nb.y + nb.height / 2)
    await page.waitForFunction((b) => JSON.stringify(window.__grid.getActiveCell()) !== b, before, { polling: 'raf' })
    times.push(Date.now() - t0)
  }
  out.nextChange = { times, lt: await lt(), at: await page.evaluate(() => window.__grid.getActiveCell()), page: await page.evaluate(() => window.__grid.getPageInfo()?.page) }
  // ▲ で末尾へ(折り返し)
  await page.evaluate(() => window.__grid.setPage?.(0))
  await page.evaluate(() => window.__grid.selectCell(0, 1))
  const pb = await (await page.$('.ssg-bar-diff-nav-btn >> nth=0')).boundingBox()
  t = Date.now()
  await page.mouse.click(pb.x + pb.width / 2, pb.y + pb.height / 2)
  await page.waitForFunction(() => window.__grid.getActiveCell()?.row > 90000, null, { polling: 'raf', timeout: 5000 }).catch(async () => { console.log('PREV FAILED', JSON.stringify(await page.evaluate(() => [window.__grid.getActiveCell(), window.__grid.getPageInfo(), document.activeElement?.className]))) ; await page.screenshot({ path: __dirname + '/../shots/perf2-prevfail.png' }) })
  out.prevWrapMs = Date.now() - t
  out.prevWrapLT = await lt()
  // 検索で遠くへ
  await page.evaluate(() => window.__grid.setPage(0))
  await page.waitForTimeout(200)
  { const bb = await page.evaluate(() => { const r = document.querySelector('[data-row-key="1"] [data-ssg-col-key="name"]').getBoundingClientRect(); return { x: r.x + 20, y: r.y + 10 } }); await page.mouse.click(bb.x, bb.y) }
  await page.keyboard.press('Control+f')
  await page.waitForTimeout(200)
  t = Date.now()
  await page.keyboard.type('P-099950')
  await page.waitForFunction(() => window.__grid.getActiveCell()?.row > 90000, null, { polling: 'raf', timeout: 30000 })
  out.findFarMs = Date.now() - t
  await page.keyboard.press('Escape')
  // すべて置換 → 元に戻す
  await page.keyboard.press('Control+h')
  await page.waitForTimeout(200)
  await page.keyboard.press('Control+a')
  await page.keyboard.type('店頭のみ')
  await page.waitForTimeout(1500)
  await page.click('.ssg-find-bar input[aria-label="置換後の文字"]')
  await page.keyboard.type('店頭限定')
  await lt()
  const rc = await page.evaluate(() => window.__app.rowsChanges)
  t = Date.now()
  await page.click('.ssg-find-bar button:has-text("すべて置換")')
  await page.waitForFunction((n) => window.__app.rowsChanges > n, rc, { timeout: 60000 })
  await page.waitForFunction(() => /件を置換/.test(document.querySelector('.ssg-find-bar-message')?.textContent || ''), null, { timeout: 60000 })
  out.replaceAllMs = Date.now() - t
  out.replaceAllLT = await lt()
  out.replaced = await page.evaluate(() => document.querySelector('.ssg-find-bar-message')?.textContent)
  await page.keyboard.press('Escape')
  const rc2 = await page.evaluate(() => window.__app.rowsChanges)
  t = Date.now()
  await page.keyboard.press('Control+z')
  await page.waitForFunction((n) => window.__app.rowsChanges > n, rc2, { timeout: 60000 })
  out.undoMs = Date.now() - t
  out.undoLT = await lt()
  out.afterUndoChanges = await page.evaluate(() => window.__app.changes)
  const cdp = await context.newCDPSession(page)
  await cdp.send('HeapProfiler.collectGarbage')
  out.heapMB = Math.round((await cdp.send('Runtime.getHeapUsage')).usedSize / 1e5) / 10
  console.log(nopage ? 'NOPAGE' : 'PAGE', JSON.stringify(out))
  if (logs.length) console.log('LOGS', logs.join('\n'))
  await browser.close()
})()
