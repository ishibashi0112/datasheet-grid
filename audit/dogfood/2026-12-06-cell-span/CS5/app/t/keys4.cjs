const { open } = require('./lib.cjs')
async function st(page) {
  return page.evaluate(() => {
    const g = window.__app.grid(); const a = g.getActiveCell()
    const ck = ['store', 'date', 'slot', 'staff', 'kind', 'note', 'confirmed', 'phone', 'updatedBy']
    const sc = document.querySelector('.ssg-scroll-container')
    return `${a ? g.getRowKey(a.row) + ':' + ck[a.col] : 'null'} top=${sc.scrollTop} firstVisibleRow=S${Math.ceil(sc.scrollTop / 36) + 1}`
  })
}
;(async () => {
  const { browser, page, logs } = await open()
  const press = async (k, label) => { await page.keyboard.press(k); await page.waitForTimeout(250); console.log(`${label || k} -> ${await st(page)}`) }
  const colX = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.ssg-header-cell[data-ssg-col-key]')].map((h) => { const r = h.getBoundingClientRect(); return [h.getAttribute('data-ssg-col-key'), r.x + r.width / 2] })))
  const rowY = async (k) => page.evaluate((k) => { const r = document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${k}"]`).getBoundingClientRect(); return r.y + r.height / 2 }, k)
  await page.mouse.click(colX.staff, await rowY('S2'))
  await press('Control+End')
  await press('Control+Home', 'Ctrl+Home #1')
  await press('ArrowRight', 'Right after Ctrl+Home (expect S1:date)')
  await press('ArrowLeft', 'Left back to store')
  await press('Control+End')
  await press('Control+Home', 'Ctrl+Home #1')
  await press('Control+Home', 'Ctrl+Home #2')
  await press('ArrowDown', 'Down after Ctrl+Home x2')
  // Ctrl+End then Home (行の先頭)
  await press('Control+End')
  await press('Home', 'Home (row start) from S5000 last col')
  await press('ArrowUp', 'Up')
  // Ctrl+↑ in date then Right
  await press('ArrowRight', 'Right')
  await press('Control+ArrowUp', 'date Ctrl+Up')
  await press('ArrowRight', 'Right after date Ctrl+Up (expect S1:slot? )')
  await page.screenshot({ path: 'shots/11-after-ctrlup-right.png' })
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
