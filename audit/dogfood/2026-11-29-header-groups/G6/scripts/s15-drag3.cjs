const L = require('./lib.cjs')
const url = process.argv[2] || 'http://localhost:5606/'
;(async () => {
  const { browser, page, logs, shot } = await L.open(url, { wait: 1500 })
  const order = () => page.evaluate(() => window.__g6.cols().map((c) => c.key + (c.pinned ? '@' + c.pinned[0] : '') + (c.visible === false ? '(h)' : '')).join(' '))
  const clipBig = { x: 0, y: 40, width: 1400, height: 300 }
  // 第2週を閉じてから、閉じた第2週を第4週の後ろへ
  await page.evaluate(() => window.__g6.grid().setColumnGroupOpen('w2', false)); await page.waitForTimeout(300)
  let g = await L.hoverAndGrip(page, L.groupSel('w2'))
  console.log('closed w2 grip', g && [g.x, g.w])
  await shot('15-closed-w2-hover', { clip: { x: 0, y: 85, width: 700, height: 70 } })
  const w4 = await L.rectOf(page, L.groupSel('w4'))
  await L.drag(page, { x: g.cx, y: g.cy }, { x: w4.x + w4.w - 8, y: w4.cy }, { steps: 12, beforeUp: () => shot('15-closed-w2-drag-mid', { clip: clipBig }) })
  console.log('after closed w2 -> after w4', await order())
  console.log('closed', JSON.stringify((await L.state(page)).closedColumnGroups), JSON.stringify((await L.groupInfo(page)).map((x) => x.key + (x.closed ? '(c)' : '') + ':' + x.colindex + '+' + x.colspan)))
  await page.evaluate(() => window.__g6.grid().setColumnGroupOpen('w2', true)); await page.waitForTimeout(300)
  console.log('reopen w2 headers', (await L.visibleHeaders(page)).join(','))
  await shot('15-after-reopen', { clip: clipBig })
  // 集計(右固定)を中央の 第1週 の前へ
  g = await L.hoverAndGrip(page, L.groupSel('summary'))
  console.log('summary grip', g && [g.x, g.w])
  const w1 = await L.rectOf(page, L.groupSel('w1'))
  if (g) await L.drag(page, { x: g.cx, y: g.cy }, { x: w1.x + 3, y: w1.cy + 30 }, { steps: 12, beforeUp: () => shot('15-summary-drag-mid', { clip: clipBig }) })
  console.log('after summary -> center', await order())
  await shot('15-after-summary', { clip: clipBig })
  console.log(logs.filter((l) => !l.includes('[debug]') && !/what it means|agent repair|deeper evidence/.test(l)).join('\n'))
  await browser.close()
})()
