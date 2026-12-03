// すべて置換の途中で表を外す(大きな表で)
const { open } = require('./lib.cjs')
const mode = process.argv[2] || 'signal'
const rowsN = process.argv[3] || '50000'
const base = process.argv[4] || 'http://localhost:5665'
;(async () => {
  const { browser, page, logs } = await open(`${base}/?mode=${mode}&rows=${rowsN}`)
  const app = (fn, arg) => page.evaluate(fn, arg)
  await page.click('[data-row-key="1"] [data-ssg-col-key="item"]')
  await page.keyboard.press('Control+h')
  await page.keyboard.type('旧本社')
  await page.waitForTimeout(800)
  await page.click('input[aria-label="置換後の文字"]')
  await page.keyboard.type('新本社')
  // 何 ms で終わるか
  const t = await app(async () => { const t0 = performance.now(); const btn = [...document.querySelectorAll('.ssg-find-bar-text-btn')].find((b) => b.textContent === 'すべて置換'); btn.click(); await new Promise((r) => { const id = setInterval(() => { if (window.__app.rowsChangeLog().length) { clearInterval(id); r() } }, 5) }); return performance.now() - t0 })
  console.log('すべて置換にかかった時間', Math.round(t), 'ms')
  await app(() => window.__app.grid().undo())
  await page.waitForTimeout(500)
  for (const delay of [0, 20, 60, 150]) {
    const r = await app(async (delay) => {
      const n0 = window.__app.rowsChangeLog().length
      const btn = [...document.querySelectorAll('.ssg-find-bar-text-btn')].find((b) => b.textContent === 'すべて置換')
      btn.click()
      const tClick = performance.now()
      await new Promise((r) => setTimeout(r, delay))
      document.querySelector('[data-testid=toggle-grid]').click()
      const tHide = performance.now()
      await new Promise((r) => setTimeout(r, 1500))
      const after = window.__app.rowsChangeLog().slice(n0).map((e) => ({ ...e, sinceClick: Math.round(e.t - tClick), sinceHide: Math.round(e.t - tHide) }))
      return { after, unsaved: window.__app.unsaved() }
    }, delay)
    console.log(`押して ${delay}ms で外す:`, JSON.stringify(r))
    await page.click('[data-testid=toggle-grid]')
    await page.waitForSelector('.ssg-body-cell')
    await page.waitForTimeout(300)
    // 元に戻すは外した時点で消えるので、行を作り直す代わりに再読み込み
    await page.reload(); await page.waitForSelector('.ssg-body-cell'); await page.waitForTimeout(300)
    await page.click('[data-row-key="1"] [data-ssg-col-key="item"]')
    await page.keyboard.press('Control+h')
    await page.keyboard.type('旧本社')
    await page.waitForTimeout(800)
    await page.click('input[aria-label="置換後の文字"]')
    await page.keyboard.type('新本社')
  }
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('EFFECT_WRITES_OWN_SOURCE')).join('\n').slice(0, 3000))
  await browser.close()
})()
