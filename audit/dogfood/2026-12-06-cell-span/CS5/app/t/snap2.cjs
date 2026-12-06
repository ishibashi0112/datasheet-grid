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
    ['key Right staff->kind (no merge)', 'S503', 'staff', 'ArrowRight'],
    ['key Left date->store (merge 500)', 'S503', 'date', 'ArrowLeft'],
    ['key Left staff->slot (merge)', 'S503', 'staff', 'ArrowLeft'],
    ['key Down staff (no merge)', 'S503', 'staff', 'ArrowDown'],
    ['key Up date S506 -> date merge S501-505', 'S506', 'date', 'ArrowUp'],
  ]
  for (const [label, key, col, k] of cases) {
    await go(key)
    await page.mouse.click(colX[col], await rowY(key)); await page.waitForTimeout(200)
    await page.keyboard.press(k); await page.waitForTimeout(200)
    const before = await top()
    await setTop(150)
    const a1 = await top()
    await setTop(100000)
    const a2 = await top()
    await setTop(9000)
    const a3 = await top()
    console.log(label, 'active', await act(), 'before', before, '-> set 150:', a1, ' set 100000:', a2, ' set 9000:', a3)
  }
  console.log(logs.filter((l) => !l.includes('[vite]')).join('\n'))
  await browser.close()
})()
