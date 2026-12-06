const { open } = require('./lib.cjs')
;(async () => {
  const q = process.argv[2] || 'fail=0'
  const { browser, page, logs } = await open(q)
  const top = () => page.evaluate(() => document.querySelector('.ssg-scroll-container').scrollTop)
  const setTop = async (t) => { await page.evaluate((t) => { document.querySelector('.ssg-scroll-container').scrollTop = t }, t); await page.waitForTimeout(500) }
  const colX = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.ssg-header-cell[data-ssg-col-key]')].map((h) => { const r = h.getBoundingClientRect(); return [h.getAttribute('data-ssg-col-key'), r.x + r.width / 2] })))
  const rowY = async (k) => page.evaluate((k) => { const e = document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${k}"]`); if (!e) return null; const r = e.getBoundingClientRect(); return r.y + r.height / 2 }, k)
  const act = () => page.evaluate(() => { const g = window.__app.grid(); const a = g.getActiveCell(); return a && g.getRowKey(a.row) + ':' + a.col })
  const go = async (key) => { await page.evaluate((k) => { const g = window.__app.grid(); g.scrollToRow(g.getViewRowIndex(k), { align: 'start' }) }, key); await page.waitForTimeout(300) }
  const cases = [
    ['B staff S503 (no merge) by click', 'S503', 'staff'],
    ['C date merge S501-505 by click', 'S503', 'date'],
    ['A store merge S501-1000 by click', 'S503', 'store'],
    ['F slot merge by click', 'S502', 'slot'],
  ]
  for (const [label, key, col] of cases) {
    await go(key)
    await page.mouse.click(colX[col], await rowY(key)); await page.waitForTimeout(200)
    const before = await top()
    await setTop(150)
    const a1 = await top()
    await setTop(100000)
    const a2 = await top()
    console.log(label, 'active', await act(), 'before', before, 'after set 150 ->', a1, 'after set 100000 ->', a2)
  }
  // E: スクロールバーをつまんで上へ動かす(active = store merge S501)
  await go('S503'); await page.mouse.click(colX.store, await rowY('S503')); await page.waitForTimeout(200)
  const sc = await page.$('.ssg-scroll-container'); const b = await sc.boundingBox()
  const t0 = await top()
  const thumbY = b.y + (t0 / (36 * 5000)) * (b.height) + 5
  await page.mouse.move(b.x + b.width - 5, thumbY)
  await page.mouse.down(); await page.mouse.move(b.x + b.width - 5, b.y + 5, { steps: 8 }); await page.mouse.up()
  await page.waitForTimeout(500)
  console.log('scrollbar drag to top with store merge active: before', t0, 'after', await top())
  console.log(logs.filter((l) => !l.includes('[vite]')).join('\n'))
  await browser.close()
})()
