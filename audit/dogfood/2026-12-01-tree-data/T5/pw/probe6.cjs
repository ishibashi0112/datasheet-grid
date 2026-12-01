const { open, frames, clickToggle, visibleKeys } = require('./lib.cjs')
const scenarios = [
  ['depth=all&persist=0', null, 0, 'true'],
  ['depth=all&persist=0', null, 200000, 'true'],
  ['depth=all&persist=0', null, 200000, 'false-after-close'],
  ['depth=1&persist=0', 'kind', 0, 'true'],
  ['depth=1&persist=0', 'kind', 200000, 'true'],
  ['depth=1&persist=0', 'kind', 3000, 'true'],
]
;(async () => {
  for (const [q, filter, top, exp] of scenarios) {
    const { browser, page } = await open(q)
    await page.waitForTimeout(300)
    if (filter) { await page.evaluate(() => window.grid.applyState({ filters: { columnFilters: { kind: { kind: 'set', values: ['材料'] } } } })); await frames(page, 3) }
    if (top) { await page.evaluate((t) => window.grid.setScrollPosition({ top: t }), top); await frames(page, 3) }
    await page.evaluate(() => { window.__ev = []; for (const t of ['pointerdown', 'pointerup', 'click', 'mousedown', 'mouseup']) document.addEventListener(t, (e) => window.__ev.push(`${t}:${e.target.className || e.target.tagName}${e.target.closest('[role=row]') ? '@' + e.target.closest('[role=row]').getAttribute('data-row-key') : ''}${e.target.closest('[role=columnheader]') ? '@H' : ''}`), true) })
    let vk = await visibleKeys(page)
    const t = vk.filter((v) => v.exp === 'true')[2]
    await clickToggle(page, t.key); await frames(page, 2)
    const r = await page.evaluate(() => ({ s: window.grid.getSelection(), a: window.grid.getActiveCell(), ev: window.__ev, scroll: window.grid.getScrollPosition() }))
    console.log(q, filter, top, t.key, JSON.stringify(r.s), JSON.stringify(r.a), JSON.stringify(r.scroll), r.ev.join(' '))
    if (exp === 'false-after-close') {
      await page.evaluate(() => { window.__ev = [] })
      await clickToggle(page, t.key); await frames(page, 2)
      const r2 = await page.evaluate(() => ({ s: window.grid.getSelection(), a: window.grid.getActiveCell(), ev: window.__ev }))
      console.log('  reopen', JSON.stringify(r2.s), JSON.stringify(r2.a), r2.ev.join(' '))
    }
    await browser.close()
  }
})()
