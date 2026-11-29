const L = require('./lib.cjs')
const mode = process.argv[2] || 'close'
;(async () => {
  const { browser, page, logs, shot } = await L.open('http://localhost:5606/', { wait: 1500 })
  const snap = () => page.evaluate(() => { const rows = window.__g6.rows(); return [1, 2, 3, 4, 5].map((i) => Array.from({ length: 18 }, (_, d) => rows[i]['d' + (d + 1)] || '_').join('')) })
  const before = await snap()
  await L.clickCell(page, 2, 'd5')
  await page.keyboard.down('Shift'); await L.clickCell(page, 4, 'd10'); await page.keyboard.up('Shift')
  await page.waitForTimeout(200)
  if (mode === 'close') {
    const r = await L.rectOf(page, L.groupSel('w2') + ' .ssg-col-group-toggle'); await page.mouse.click(r.cx, r.cy)
  } else if (mode === 'api') {
    await page.evaluate(() => window.__g6.grid().setColumnGroupOpen('w2', false))
  } else {
    // 列を隠す(visible: false)で同じ列を消す
    await page.evaluate(() => window.__g6.setCols(window.__g6.cols().map((c) => ['d3', 'd4', 'd5', 'd6', 'd7', 'd8'].includes(c.key) ? { ...c, visible: false } : c)))
  }
  await page.waitForTimeout(400)
  const st = await L.state(page)
  console.log(mode, 'after hide', JSON.stringify({ active: st.active, sel: st.sel }))
  await shot('07-' + mode + '-after-hide', { clip: { x: 0, y: 40, width: 1400, height: 300 } })
  await page.keyboard.press('Delete')
  await page.waitForTimeout(300)
  const after = await snap()
  console.log('days 1..18 for rows index 1..5 (row idx 2..4 selected)')
  for (let i = 0; i < 5; i++) console.log(`row${i + 1} before ${before[i]}\n     after  ${after[i]}`)
  console.log(logs.filter((l) => !l.includes('[debug]')).join('\n'))
  await browser.close()
})()
