const L = require('./lib.cjs')
;(async () => {
  const { browser, page, logs, shot } = await L.open('http://localhost:5606/', { wait: 1500 })
  const clip = { x: 0, y: 40, width: 1400, height: 260 }
  const toggle = async (key) => { const r = await L.rectOf(page, L.groupSel(key) + ' .ssg-col-group-toggle'); console.log('toggle rect', key, r && [r.x, r.y, r.w, r.h].map(Math.round)); await page.mouse.click(r.cx, r.cy); await page.waitForTimeout(400) }
  // アクティブセルを d5 (w2) 行 2 に
  await L.clickCell(page, 2, 'd5')
  // Shift で d10 まで広げる
  await page.keyboard.down('Shift'); await L.clickCell(page, 4, 'd10'); await page.keyboard.up('Shift')
  await page.waitForTimeout(200)
  let st = await L.state(page)
  console.log('before', JSON.stringify({ active: st.active, sel: st.sel, closed: st.closedColumnGroups }))
  const mountsBefore = (await L.groupInfo(page)).map((g) => g.key + ':' + g.mount).join(' ')
  await toggle('w2')
  st = await L.state(page)
  console.log('after close w2', JSON.stringify({ active: st.active, sel: st.sel, closed: st.closedColumnGroups }))
  console.log('headers', (await L.visibleHeaders(page)).join(','))
  console.log('groups', JSON.stringify(await L.groupInfo(page)))
  console.log('mounts before', mountsBefore)
  console.log('log', JSON.stringify(await page.evaluate(() => window.__g6.groupOpenLog)), await page.textContent('[data-testid=last-event]'))
  await shot('06-closed-w2', { clip })
  // バーの表示
  console.log('bottom bar', (await page.textContent('.ssg-bottom-bar').catch(() => '')) )
  // w1 (1 列だけ) を閉じる
  await toggle('w1')
  st = await L.state(page)
  console.log('after close w1', JSON.stringify({ closed: st.closedColumnGroups }), (await L.visibleHeaders(page)).slice(0, 8).join(','))
  await shot('06-closed-w1', { clip })
  // 開き直す
  await toggle('w2')
  st = await L.state(page)
  console.log('after reopen w2', JSON.stringify({ active: st.active, sel: st.sel, closed: st.closedColumnGroups }))
  console.log('groups', JSON.stringify((await L.groupInfo(page)).map((g) => g.key + ':' + g.mount + (g.closed ? '(closed)' : ''))))
  await shot('06-reopen-w2', { clip })
  console.log('renderHeaderCalls', await page.evaluate(() => window.__g6.renderHeaderCalls))
  console.log(logs.filter((l) => !l.includes('[debug]')).join('\n'))
  await browser.close()
})()
