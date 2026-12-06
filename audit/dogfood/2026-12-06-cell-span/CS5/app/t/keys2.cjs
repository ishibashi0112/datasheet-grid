const { open } = require('./lib.cjs')
async function st(page) {
  return page.evaluate(() => {
    const g = window.__app.grid()
    const a = g.getActiveCell()
    const ck = ['store', 'date', 'slot', 'staff', 'kind', 'note', 'confirmed', 'phone', 'updatedBy']
    const rr = g.getVisibleRowRange()
    // 見えている一番上の行の番号
    const sc = document.querySelector('.ssg-scroll-container')
    const firstVisible = Math.ceil(sc.scrollTop / 36)
    return `${a ? g.getRowKey(a.row) + ':' + ck[a.col] : 'null'} top=${sc.scrollTop} firstVisibleRow=S${firstVisible + 1}`
  })
}
;(async () => {
  const { browser, page, logs } = await open()
  const out = []
  const press = async (k, label) => { await page.keyboard.press(k); await page.waitForTimeout(250); out.push(`${label || k} -> ${await st(page)}`); console.log(out[out.length-1]) }
  const colX = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.ssg-header-cell[data-ssg-col-key]')].map((h) => { const r = h.getBoundingClientRect(); return [h.getAttribute('data-ssg-col-key'), r.x + r.width / 2] })))
  const rowY = async (k) => page.evaluate((k) => { const r = document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${k}"]`).getBoundingClientRect(); return r.y + r.height / 2 }, k)
  // 非結合の列の Shift+↓ でアクティブセルが動くか(比較用)
  await page.mouse.click(colX.staff, await rowY('S2'))
  await press('Shift+ArrowDown', 'non-merged Shift+Down from S2:staff')
  // 担当の列から Ctrl+End → Ctrl+Home
  await page.mouse.click(colX.staff, await rowY('S2'))
  await press('Control+End', 'Ctrl+End')
  await press('Control+Home', 'Ctrl+Home')
  await page.screenshot({ path: 'shots/07-ctrl-home.png' })
  // 日付の列で Ctrl+↓ → Ctrl+↑
  await page.evaluate(() => { document.querySelector('.ssg-scroll-container').scrollTop = 0 }); await page.waitForTimeout(200)
  await page.mouse.click(colX.date, await rowY('S10'))
  await press('Control+ArrowDown', 'date Ctrl+Down')
  await press('Control+ArrowUp', 'date Ctrl+Up')
  await page.screenshot({ path: 'shots/08-ctrl-up-date.png' })
  // 担当の列(結合なし)で Ctrl+↓ → Ctrl+↑ (比較)
  await page.evaluate(() => { document.querySelector('.ssg-scroll-container').scrollTop = 0 }); await page.waitForTimeout(200)
  await page.mouse.click(colX.staff, await rowY('S10'))
  await press('Control+ArrowDown', 'staff Ctrl+Down')
  await press('Control+ArrowUp', 'staff Ctrl+Up')
  // 店舗の列で 下から ↑ で 500 行の結合へ入る
  await page.evaluate(() => { const g = window.__app.grid(); g.scrollToRow(g.getViewRowIndex('S503'), { align: 'start' }) }); await page.waitForTimeout(300)
  await page.mouse.click(colX.date, await rowY('S503'))
  out.push(`click date S503 -> ${await st(page)}`)
  await press('ArrowUp', 'Up into 12/... merge of 渋谷店? (date)')
  await press('ArrowLeft', 'Left into store 渋谷店 merge')
  await press('ArrowUp', 'Up from store 渋谷店 merge (top edge) -> none above')
  await press('ArrowDown', 'Down from store merge')
  // 日付の結合の上の端から ↑ で上の結合へ:12/2 (S6-8) から ↑ (12/1 S1-5 は 5 行=180px)
  await page.waitForTimeout(1500)
  await page.evaluate(() => { document.querySelector('.ssg-scroll-container').scrollTop = 150 }); await page.waitForTimeout(300)
  await page.mouse.click(colX.date, await rowY('S7'))
  out.push(`click date S7 (12/2) at top=150 -> ${await st(page)}`)
  await press('ArrowUp', 'Up into 12/1 merge')
  await page.screenshot({ path: 'shots/09-up-into-merge.png' })
  console.log(logs.filter((l) => !l.includes('[vite]')).join('\n'))
  await browser.close()
})()
