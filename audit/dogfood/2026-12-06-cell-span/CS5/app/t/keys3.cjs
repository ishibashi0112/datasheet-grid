const { open } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open()
  const top = () => page.evaluate(() => document.querySelector('.ssg-scroll-container').scrollTop)
  const colX = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.ssg-header-cell[data-ssg-col-key]')].map((h) => { const r = h.getBoundingClientRect(); return [h.getAttribute('data-ssg-col-key'), r.x + r.width / 2] })))
  const rowY = async (k) => page.evaluate((k) => { const e = document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${k}"]`); if (!e) return null; const r = e.getBoundingClientRect(); return r.y + r.height / 2 }, k)
  const act = () => page.evaluate(() => { const g = window.__app.grid(); const a = g.getActiveCell(); return a && g.getRowKey(a.row) + ':' + a.col })
  // 1) S503 の日付を押して ↑ ← ↓ で 新宿店 の店舗の結合をアクティブに
  await page.evaluate(() => { const g = window.__app.grid(); g.scrollToRow(g.getViewRowIndex('S503'), { align: 'start' }) }); await page.waitForTimeout(300)
  await page.mouse.click(colX.date, await rowY('S503'))
  await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(150)
  console.log('active', await act(), 'top', await top())
  // 2) スクロールを 150 にする(プログラムで)
  await page.evaluate(() => { document.querySelector('.ssg-scroll-container').scrollTop = 150 })
  for (const ms of [50, 150, 400, 1000]) { await page.waitForTimeout(ms); console.log('after set 150, +', ms, 'top', await top()) }
  // 3) ホイールで上へ
  const sc = await page.$('.ssg-scroll-container'); const b = await sc.boundingBox()
  await page.mouse.move(b.x + 400, b.y + 300)
  for (let i = 0; i < 10; i++) { await page.mouse.wheel(0, -500); await page.waitForTimeout(50) }
  await page.waitForTimeout(500)
  console.log('after wheel up x10 (-5000)', await top())
  console.log(logs.filter((l) => !l.includes('[vite]')).join('\n'))
  await browser.close()
})()
