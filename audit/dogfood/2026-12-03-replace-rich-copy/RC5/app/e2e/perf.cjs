// 本番ビルドで: 5 万行のすべて置換・元に戻す・2 万セルの書式つきコピーの時間と長いタスク
const { open } = require('./lib.cjs')
const mode = process.argv[2] || 'signal'
const rows = process.argv[3] || '50000'
const base = process.argv[4] || 'http://localhost:5665'
;(async () => {
  const { browser, page, logs } = await open(`${base}/?mode=${mode}&rows=${rows}`)
  const app = (fn, arg) => page.evaluate(fn, arg)
  await app(() => { window.__lt = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)) }).observe({ type: 'longtask', buffered: false }) })
  await page.click('[data-row-key="1"] [data-ssg-col-key="item"]')
  await page.keyboard.press('Control+h')
  await page.keyboard.type('本社')
  await page.waitForTimeout(1500)
  console.log('件数', await page.textContent('.ssg-find-bar-count'))
  await page.click('input[aria-label="置換後の文字"]')
  await page.keyboard.type('本店')
  await app(() => { window.__lt = [] })
  const t = await app(async () => {
    const t0 = performance.now()
    const n0 = window.__app.rowsChangeLog().length
    ;[...document.querySelectorAll('.ssg-find-bar-text-btn')].find((b) => b.textContent === 'すべて置換').click()
    await new Promise((r) => { const id = setInterval(() => { if (window.__app.rowsChangeLog().length > n0) { clearInterval(id); r() } }, 2) })
    const t1 = performance.now()
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    return { untilRowsChange: Math.round(t1 - t0), untilPaint: Math.round(performance.now() - t0) }
  })
  await page.waitForTimeout(500)
  console.log('すべて置換', JSON.stringify(t), '長いタスク', JSON.stringify(await app(() => window.__lt)), '知らせ', await page.textContent('.ssg-find-bar-message'))
  await page.click('[data-row-key="1"] [data-ssg-col-key="lendNo"]').catch(() => {})
  await app(() => { window.__lt = [] })
  const tu = await app(async () => { const t0 = performance.now(); window.__app.grid().undo(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return Math.round(performance.now() - t0) })
  await page.waitForTimeout(800)
  console.log('元に戻す', tu, 'ms 長いタスク', JSON.stringify(await app(() => window.__lt)), '検索の件数', await page.textContent('.ssg-find-bar-count'))
  // 2 万セルの書式つきコピー
  await page.keyboard.press('Escape')
  await page.click('[data-row-key="1"] [data-ssg-col-key="lendNo"]')
  await app(() => window.__app.grid().selectRange({ start: { row: 0, col: 0 }, end: { row: 1999, col: 9 } }))
  await app(() => { window.__lt = [] })
  const tc = Date.now(); await page.keyboard.press('Control+c')
  await page.waitForFunction(async () => { const items = await navigator.clipboard.read(); return items[0]?.types.includes('text/html') }, null, { timeout: 10000, polling: 50 }).catch(() => {})
  console.log('2 万セルのコピー(text/html が読めるまで)', Date.now() - tc, 'ms 長いタスク', JSON.stringify(await app(() => window.__lt)))
  const mem = await app(() => performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null)
  console.log('JS ヒープ', mem, 'MB')
  console.log(logs.filter((l) => !l.includes('[vite]')).join('\n').slice(0, 1500))
  await browser.close()
})()
