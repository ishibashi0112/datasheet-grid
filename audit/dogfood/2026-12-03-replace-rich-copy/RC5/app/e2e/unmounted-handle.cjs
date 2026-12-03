// 外したグリッドのハンドルの replaceNext / replaceAll の戻り値
const { open } = require('./lib.cjs')
const base = process.argv[2] || 'http://localhost:5665'
;(async () => {
  const { browser, page, logs } = await open(`${base}/?mode=signal`)
  const r = await page.evaluate(async () => {
    const g = window.__app.grid()
    const live = { next: g.replaceNext('x'), all: g.replaceAll('x') }
    const liveAll = live.all instanceof Promise ? await live.all : live.all
    document.querySelector('[data-testid=toggle-grid]').click()
    await new Promise((r) => setTimeout(r, 300))
    const n = g.replaceNext('x')
    const a = g.replaceAll('x')
    let destr
    try { const { replaced, skipped } = await g.replaceAll('新社名'); destr = `ok ${replaced} ${skipped}` } catch (e) { destr = 'TypeError: ' + e.message }
    return { liveNext: JSON.stringify(live.next), liveAllIsPromise: live.all instanceof Promise, liveAll: JSON.stringify(liveAll), unmountedNext: String(n), unmountedNextType: typeof n, unmountedAllIsPromise: a instanceof Promise, unmountedAll: String(a), destructure: destr }
  })
  console.log(JSON.stringify(r, null, 1))
  console.log(logs.filter((l) => !l.includes('[vite]')).join('\n'))
  await browser.close()
})()
