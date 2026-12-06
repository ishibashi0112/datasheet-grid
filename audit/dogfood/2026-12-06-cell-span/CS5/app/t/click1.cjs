const { open } = require('./lib.cjs')
async function state(page) {
  return page.evaluate(() => {
    const g = window.__app.grid()
    const a = g.getActiveCell()
    const sel = g.getSelection()
    return { active: a, key: a ? g.getRowKey(a.row) : null, sel: JSON.stringify(sel.ranges ?? sel), top: document.querySelector('.ssg-scroll-container').scrollTop }
  })
}
async function rect(page, rowKey, col) {
  return page.evaluate(([rk, ck]) => {
    const el = document.querySelector(`.ssg-body-row[data-row-key="${rk}"] .ssg-body-cell[data-ssg-col-key="${ck}"]`)
    const row = document.querySelector(`.ssg-body-row[data-row-key="${rk}"]`)
    const r = (el || row).getBoundingClientRect()
    return { x: r.x, y: r.y, w: r.width, h: r.height, rowTop: row.getBoundingClientRect().y }
  }, [rowKey, col])
}
async function clickAt(page, x, y, label, out) {
  const hit = await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); const c = e && e.closest('.ssg-body-cell'); return c ? `${c.getAttribute('data-ssg-col-key')}@${c.closest('.ssg-body-row').getAttribute('data-row-key')} span=${c.getAttribute('data-ssg-row-span')}` : (e && e.className) }, [x, y])
  await page.mouse.click(x, y)
  await page.waitForTimeout(150)
  out.push([label, hit, await state(page)])
}
;(async () => {
  const { browser, page, logs } = await open()
  const out = []
  const colX = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.ssg-header-cell[data-ssg-col-key]')].map((h) => { const r = h.getBoundingClientRect(); return [h.getAttribute('data-ssg-col-key'), r.x + r.width / 2] })))
  const rowY = async (k) => page.evaluate((k) => { const r = document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${k}"]`).getBoundingClientRect(); return r.y + r.height / 2 }, k)
  // 店舗(500 行の結合)のいろいろな所
  await clickAt(page, colX.store, await rowY('S1'), 'store top row', out)
  await clickAt(page, colX.store, await rowY('S8'), 'store middle row S8', out)
  const bottomY = await page.evaluate(() => document.querySelector('.ssg-scroll-container').getBoundingClientRect().bottom - 20)
  await clickAt(page, colX.store, bottomY, 'store bottom visible edge', out)
  // 日付 12/1 (S1..S5)
  await clickAt(page, colX.date, await rowY('S3'), 'date 12/1 middle (S3)', out)
  await clickAt(page, colX.date, (await rowY('S5')) + 16, 'date 12/1 bottom edge (S5 bottom)', out)
  await clickAt(page, colX.date, (await rowY('S6')) - 16, 'date 12/2 top edge (S6 top)', out)
  // 時間帯 中番 S3-S4
  await clickAt(page, colX.slot, await rowY('S4'), 'slot 中番 second row (S4)', out)
  // 休業日の行の横の結合: 担当の列の所・連絡先の列の所
  await page.evaluate(() => { const g = window.__app.grid(); g.scrollToRow(g.getViewRowIndex('S39'), { align: 'center' }) })
  await page.waitForTimeout(300)
  await clickAt(page, colX.kind, await rowY('S39'), 'closed row: kind column under slot colspan', out)
  await clickAt(page, colX.phone, await rowY('S39'), 'closed row: phone column under note colspan', out)
  // 結合の上が画面の上で切れている所
  await page.evaluate(() => { document.querySelector('.ssg-scroll-container').scrollTop = 36 * 2 + 20 }) // S1..S2 が隠れ、S3 が少し
  await page.waitForTimeout(300)
  const hdrBottom = await page.evaluate(() => document.querySelector('.ssg-header-cell[data-ssg-col-key]').getBoundingClientRect().bottom)
  await clickAt(page, colX.date, hdrBottom + 5, 'date 12/1 clipped at top (scrolled 92px)', out)
  await clickAt(page, colX.store, hdrBottom + 200, 'store clipped (scrolled)', out)
  // スクロールの途中で押す
  await page.evaluate(() => { document.querySelector('.ssg-scroll-container').scrollTop = 9000 })
  await page.waitForTimeout(300)
  await clickAt(page, colX.store, hdrBottom + 300, 'store at scroll 9000', out)
  await clickAt(page, colX.date, hdrBottom + 3, 'date at very top after 9000', out)
  for (const o of out) console.log(JSON.stringify(o))
  await page.screenshot({ path: 'shots/06-click-scrolled.png' })
  console.log(logs.filter((l) => !l.includes('[vite]')).join('\n'))
  await browser.close()
})()
