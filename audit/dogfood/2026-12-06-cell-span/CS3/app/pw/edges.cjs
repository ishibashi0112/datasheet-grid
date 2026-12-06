const { open, shot, st, hit, cellCenter } = require('./lib.cjs')
const out = (...a) => console.log(...a.map(x => typeof x === 'string' ? x : JSON.stringify(x)))
;(async () => {
  const { browser, page, logs } = await open('')
  // ORD1(0-5)と ORD2(6-13)の境
  const b = await page.evaluate(() => { const r = document.querySelector('.ssg-body-row[data-row-index="6"]').getBoundingClientRect(); const h = document.querySelector('.ssg-header-cell[data-ssg-col-key="customer"]').getBoundingClientRect(); return { y: r.top, x: h.left + 60 } })
  for (const dy of [-2, -1, 0, 1, 2]) {
    const h = await hit(page, b.x, b.y + dy)
    await page.mouse.click(b.x, b.y + dy); await page.waitForTimeout(80)
    out('boundary', dy, h.rowKey, h.rowSpan, (await st(page)).active)
  }
  // 部分的に見えている結合(上で切れている): ORD2 の結合の上半分が画面より上
  await page.evaluate(() => { document.querySelector('.ssg-scroll-container').scrollTop = 36 * 9 + 10 })
  await page.waitForTimeout(300)
  await shot(page, 'edges-partial')
  const sc = await page.evaluate(() => document.querySelector('.ssg-scroll-container').getBoundingClientRect().top)
  for (const y of [sc + 42, sc + 60, sc + 100]) {
    const h = await hit(page, b.x, y)
    await page.mouse.click(b.x, y); await page.waitForTimeout(100)
    const s = await st(page)
    out('partial', Math.round(y - sc), h.rowKey, h.cellCol, h.rowSpan, s.active, s.scroll.top)
  }
  // 結合の右隣の普通のセルとの境(x 方向)
  const cx = await page.evaluate(() => { const h = document.querySelector('.ssg-header-cell[data-ssg-col-key="orderDate"]').getBoundingClientRect(); return h.left })
  for (const dx of [-1, 1]) {
    const y = sc + 200
    const h = await hit(page, cx + dx, y)
    out('x-edge', dx, h.cellCol, h.rowKey, h.rowSpan)
  }
  // ホバー
  await page.mouse.move(b.x + 400, sc + 200)
  await page.waitForTimeout(200)
  await shot(page, 'edges-hover')
  out(logs.filter(l => !l.includes('DevTools') && !l.includes('auto-height')))
  await browser.close()
})()
