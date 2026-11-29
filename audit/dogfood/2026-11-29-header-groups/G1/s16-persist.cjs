const { open, gstate, groupBox } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs, shot } = await open()
  const st = () => page.evaluate(() => ({ state: window.__grid.getState(), ls: JSON.parse(localStorage.getItem('g1-stock-grid') || 'null'), n: window.__stateChanges, events: (window.__events || []).map(e => `${e.groupKey}:${e.open}`) }))
  // close via button (UI), via handle
  const t = await groupBox(page, 'osaka_q1')
  const btn = await page.evaluate(() => { const e = document.querySelector('[data-ssg-col-group="osaka_q1"] .ssg-col-group-toggle'); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })
  // osaka_q1 may be offscreen; scroll to it
  await page.evaluate(() => window.__grid.setScrollPosition({ left: 800 }))
  await page.waitForTimeout(300)
  const btn2 = await page.evaluate(() => { const e = document.querySelector('[data-ssg-col-group="osaka_q1"] .ssg-col-group-toggle'); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })
  await page.mouse.click(btn2.x, btn2.y); await page.waitForTimeout(300)
  await page.click('[data-testid=toggle-tokyo]'); await page.waitForTimeout(300)
  let s = await st()
  console.log('after closing', JSON.stringify({ closed: s.state.closedColumnGroups, lsClosed: s.ls?.closedColumnGroups, n: s.n, events: s.events }))
  await shot('16-before-reload')
  // reload keeping storage
  await page.evaluate(() => sessionStorage.setItem('__keep', '1'))
  await page.reload(); await page.waitForSelector('.ssg-col-group-cell'); await page.waitForTimeout(500)
  s = await st()
  console.log('after reload', JSON.stringify({ closed: s.state.closedColumnGroups, n: s.n ?? 0, events: s.events, closedDom: await page.$$eval('.ssg-col-group-cell--closed', (els) => els.map(e => e.getAttribute('data-ssg-col-group'))) }))
  await shot('16-after-reload')
  // open all via applyState then restore saved via applyState
  await page.click('[data-testid=open-all]'); await page.waitForTimeout(300)
  s = await st()
  console.log('after open-all', JSON.stringify({ closed: s.state.closedColumnGroups, lsClosed: s.ls?.closedColumnGroups, events: s.events }))
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
