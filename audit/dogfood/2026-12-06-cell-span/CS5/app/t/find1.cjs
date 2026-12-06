const { open } = require('./lib.cjs')
const q = process.argv[2] || 'fail=0'
;(async () => {
  const { browser, page, logs } = await open(q)
  const colX = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.ssg-header-cell[data-ssg-col-key]')].map((h) => { const r = h.getBoundingClientRect(); return [h.getAttribute('data-ssg-col-key'), r.x + r.width / 2] })))
  const rowY = async (k) => page.evaluate((k) => { const e = document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${k}"]`); const r = e.getBoundingClientRect(); return r.y + r.height / 2 }, k)
  const out = (...a) => console.log(...a)
  const expected = await page.evaluate(() => {
    const rows = window.__app.rows()
    let storeMerges = 0, slotChuban = 0, chubanRows = 0, prev = null
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i], p = rows[i - 1]
      if (r.store === '渋谷店' && !(p && p.store === r.store)) storeMerges++
      if (r.slot === '中番') { chubanRows++; if (!(p && p.store === r.store && p.date === r.date && p.slot === r.slot)) slotChuban++ }
    }
    return { storeMerges, slotChuban, chubanRows }
  })
  out('expected', JSON.stringify(expected))
  await page.mouse.click(colX.staff, await rowY('S2'))
  await page.keyboard.press('Control+f'); await page.waitForTimeout(300)
  const bar = async () => page.evaluate(() => { const b = document.querySelector('.ssg-find-bar, [class*="find-bar"]'); return b ? b.innerText.replace(/\s+/g, ' ') : 'no bar' })
  out('bar:', await bar())
  await page.keyboard.type('渋谷店'); await page.waitForTimeout(800)
  out('渋谷店:', await bar(), 'marks', await page.evaluate(() => document.querySelectorAll('mark.ssg-find-mark').length))
  await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  out('  next ->', await page.evaluate(() => { const g = window.__app.grid(); const a = g.getActiveCell(); return a && g.getRowKey(a.row) + ':' + a.col }), await bar())
  await page.keyboard.press('Control+a'); await page.keyboard.type('中番'); await page.waitForTimeout(1000)
  out('中番:', await bar())
  for (let i = 0; i < 3; i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(250); out('  next ->', await page.evaluate(() => { const g = window.__app.grid(); const a = g.getActiveCell(); return a && g.getRowKey(a.row) + ':' + a.col }), await bar()) }
  await page.screenshot({ path: 'shots/14-find.png' })
  // 置換: ハンドルの replaceAll
  await page.keyboard.press('Escape'); await page.waitForTimeout(200)
  await page.keyboard.press('Control+h'); await page.waitForTimeout(300)
  out('replace bar:', await bar())
  await page.screenshot({ path: 'shots/15-replace-bar.png' })
  const inputs = await page.evaluate(() => [...document.querySelectorAll('.ssg-find-bar input, [class*="find"] input')].map((i) => `${i.getAttribute('aria-label')}|${i.value}`))
  out('inputs', JSON.stringify(inputs))
  // 置換の欄へ
  const qInput = await page.$('[class*="find"] input[aria-label="検索文字列"]')
  await qInput.click(); await qInput.type('中番'); await page.waitForTimeout(800)
  const replaceInput = await page.$('[class*="find"] input[aria-label*="置換"]')
  if (replaceInput) { await replaceInput.click(); await replaceInput.type('遅番') }
  await page.waitForTimeout(300)
  const before = await page.evaluate(() => window.__rowsChangeLog.length)
  const btn = await page.$('button:has-text("すべて置換")')
  out('btn', !!btn)
  if (btn) { await btn.click(); await page.waitForTimeout(2500) }
  out('after replace all:', await bar())
  const res = await page.evaluate((before) => { const l = window.__rowsChangeLog.slice(before); const rows = window.__app.rows(); return { calls: l.length, changed: l.map((e) => e.changedIds.length), chubanLeft: rows.filter((r) => r.slot === '中番').length } }, before)
  out('  ', JSON.stringify(res), ' msg:', await page.evaluate(() => document.querySelector('[data-testid=msg]').textContent))
  const ch = await page.evaluate(() => window.__app.grid().getChanges().rows.length)
  out('  changes rows', ch)
  await page.keyboard.press('Escape')
  await page.mouse.click(colX.staff, await rowY('S2'))
  await page.keyboard.press('Control+z'); await page.waitForTimeout(800)
  out('  undo:', await page.evaluate(() => window.__app.rows().filter((r) => r.slot === '中番').length))
  out(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools') && !l.includes('EFFECT_WRITES_OWN_SOURCE')).join('\n'))
  await browser.close()
})()
