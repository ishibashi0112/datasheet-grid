const { open } = require('./lib.cjs')
const q = process.argv[2] || 'fail=0'
;(async () => {
  const { browser, page, logs } = await open(q)
  const colX = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.ssg-header-cell[data-ssg-col-key]')].map((h) => { const r = h.getBoundingClientRect(); return [h.getAttribute('data-ssg-col-key'), r.x + r.width / 2] })))
  const rowY = async (k) => page.evaluate((k) => { const e = document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${k}"]`); const r = e.getBoundingClientRect(); return r.y + r.height / 2 }, k)
  const snap = (ids, keys) => page.evaluate(([ids, keys]) => { const m = new Map(window.__app.rows().map((r) => [r.id, r])); return ids.map((id) => `${id}:${keys.map((k) => m.get(id)[k]).join('/')}`).join(' ') }, [ids, keys])
  const changes = () => page.evaluate(() => { const c = window.__app.grid().getChanges(); return c.rows.map((r) => `${r.rowKey}:${r.columnKeys.join('+')}`).join(' ') })
  const lastSave = () => page.evaluate(() => { const l = window.__serverLog.filter((e) => e.type === 'save'); const e = l[l.length - 1]; return e ? `${e.ok ? 'OK' : 'FAIL'} ${e.payload.map((i) => `${i.id}:${i.columnKeys.join('+')}=${i.columnKeys.map((k) => i.row[k]).join('/')}`).join(' ')}` : '-' })
  const log = () => page.evaluate(() => window.__rowsChangeLog.map((e) => `${e.changedIds.length}[${e.changedIds.slice(0, 6).join(',')}]`).join(' '))
  const out = (...a) => console.log(...a)
  const mode = process.argv[3] || 'slot'
  if (mode === 'slot') {
    await page.mouse.dblclick(colX.slot, await rowY('S4')); await page.waitForTimeout(200); await (await page.$('[role="option"]:has-text("早番")')).click(); await page.waitForTimeout(200)
  } else {
    await page.mouse.click(colX.kind, await rowY('S4')); await page.keyboard.type('応援'); await page.waitForTimeout(200); await page.keyboard.press('Enter'); await page.waitForTimeout(200)
  }
  out('A) changes:', await changes(), ' log:', await log())
  await page.click('button:has-text("保存")'); await page.waitForTimeout(100)
  await page.mouse.click(colX.note, await rowY('S2')); await page.waitForTimeout(100)
  await page.keyboard.type('鍵当番'); await page.waitForTimeout(100)
  out('   editor:', await page.evaluate(() => { const e = document.activeElement; return `${e.tagName} ${e.value ?? ''}` }))
  await page.keyboard.press('Enter'); await page.waitForTimeout(100)
  out('B) during save: S2 note=', await snap(['S2'], ['note']), ' changes:', await changes(), ' log:', await log())
  await page.waitForTimeout(900)
  out('C) after save: ', await lastSave(), ' S2 note=', await snap(['S2'], ['note']), ' changes:', JSON.stringify(await changes()), ' log:', await log())
  out(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools') && !l.includes('EFFECT_WRITES_OWN_SOURCE')).join('\n'))
  await browser.close()
})()
