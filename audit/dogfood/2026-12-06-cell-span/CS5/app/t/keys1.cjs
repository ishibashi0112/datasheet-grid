const { open } = require('./lib.cjs')
async function st(page) {
  return page.evaluate(() => {
    const g = window.__app.grid()
    const a = g.getActiveCell()
    const s = g.getSelection()
    const ck = ['store', 'date', 'slot', 'staff', 'kind', 'note', 'confirmed', 'phone', 'updatedBy']
    const r = s.range || (s.ranges && s.ranges[0])
    return `${a ? g.getRowKey(a.row) + ':' + ck[a.col] : 'null'} sel=${r ? `${g.getRowKey(r.start.row)}:${ck[r.start.col]}..${g.getRowKey(r.end.row)}:${ck[r.end.col]}` : '-'} top=${document.querySelector('.ssg-scroll-container').scrollTop}`
  })
}
;(async () => {
  const { browser, page, logs } = await open()
  const out = []
  const press = async (k, label) => { await page.keyboard.press(k); await page.waitForTimeout(80); out.push(`${label || k} -> ${await st(page)}`) }
  const colX = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.ssg-header-cell[data-ssg-col-key]')].map((h) => { const r = h.getBoundingClientRect(); return [h.getAttribute('data-ssg-col-key'), r.x + r.width / 2] })))
  const rowY = async (k) => page.evaluate((k) => { const r = document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${k}"]`).getBoundingClientRect(); return r.y + r.height / 2 }, k)
  // S4 の担当(中番の 2 行目)から左へ
  await page.mouse.click(colX.staff, await rowY('S4'))
  out.push(`click S4 staff -> ${await st(page)}`)
  await press('ArrowLeft', 'Left (into slot 中番 S3-4)')
  await press('ArrowLeft', 'Left (into date 12/1 S1-5)')
  await press('ArrowLeft', 'Left (into store)')
  await press('ArrowRight', 'Right (exit store -> date, remembered row S4?)')
  await press('ArrowRight', 'Right (-> slot)')
  await press('ArrowRight', 'Right (-> staff S4 expected)')
  // 上下
  await page.mouse.click(colX.slot, await rowY('S5'))
  out.push(`click S5 slot (遅番 single) -> ${await st(page)}`)
  await press('ArrowUp', 'Up (into 中番 S3-4)')
  await press('ArrowUp', 'Up (into 早番 S1-2)')
  await press('ArrowDown', 'Down (-> 中番)')
  await press('ArrowDown', 'Down (-> 遅番 S5)')
  await press('ArrowDown', 'Down (-> 12/2 早番 S6)')
  // 日付の列を下へ
  await page.mouse.click(colX.date, await rowY('S2'))
  out.push(`click date S2 -> ${await st(page)}`)
  for (let i = 0; i < 4; i++) await press('ArrowDown', 'Down on date')
  await press('ArrowRight', 'Right from date merge (remembered row?)')
  // PageDown / PageUp
  await page.evaluate(() => { document.querySelector('.ssg-scroll-container').scrollTop = 0 }); await page.waitForTimeout(200)
  await page.mouse.click(colX.store, await rowY('S3'))
  out.push(`click store S3 -> ${await st(page)}`)
  await press('PageDown', 'PageDown on store')
  await press('PageDown', 'PageDown again')
  await press('PageUp', 'PageUp')
  await press('ArrowRight', 'Right')
  await press('PageDown', 'PageDown on date')
  // Ctrl+矢印
  await press('Control+ArrowDown', 'Ctrl+Down')
  await press('Control+ArrowUp', 'Ctrl+Up')
  await press('Control+End', 'Ctrl+End')
  await press('Control+Home', 'Ctrl+Home')
  // Shift+矢印 で範囲
  await page.evaluate(() => { document.querySelector('.ssg-scroll-container').scrollTop = 0 }); await page.waitForTimeout(200)
  await page.mouse.click(colX.staff, await rowY('S2'))
  out.push(`click staff S2 -> ${await st(page)}`)
  await press('Shift+ArrowLeft', 'Shift+Left (slot 早番 S1-2)')
  await press('Shift+ArrowLeft', 'Shift+Left (date 12/1 S1-5)')
  await press('Shift+ArrowDown', 'Shift+Down')
  await press('Shift+ArrowUp', 'Shift+Up')
  await press('Shift+ArrowRight', 'Shift+Right (shrink)')
  await press('Shift+ArrowRight', 'Shift+Right (shrink more)')
  // Tab / Enter の移動
  await page.evaluate(() => { document.querySelector('.ssg-scroll-container').scrollTop = 0 }); await page.waitForTimeout(200)
  await page.mouse.click(colX.date, await rowY('S3'))
  await press('Tab', 'Tab from date merge')
  await press('Shift+Tab', 'Shift+Tab back')
  await press('Shift+Tab', 'Shift+Tab -> store')
  await press('Enter', 'Enter (edit store?)')
  await press('Escape', 'Escape')
  for (const o of out) console.log(o)
  console.log(logs.filter((l) => !l.includes('[vite]')).join('\n'))
  await browser.close()
})()
