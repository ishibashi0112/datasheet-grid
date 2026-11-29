const L = require('./lib.cjs')
const url = process.argv[2] || 'http://localhost:5606/'
;(async () => {
  const { browser, page, logs, shot } = await L.open(url, { wait: 1500 })
  const order = () => page.evaluate(() => window.__g6.cols().map((c) => c.key + (c.pinned ? '@' + c.pinned[0] : '') + (c.visible === false ? '(h)' : '')).join(' '))
  const clip = { x: 0, y: 85, width: 1400, height: 120 }
  console.log('initial', await order())
  // 1. w3 のグループの掴み手で w2 の前へ
  let g = await L.hoverAndGrip(page, L.groupSel('w3'))
  console.log('grip w3', g && [g.x, g.y, g.w, g.h].map(Math.round))
  await shot('13-grip-hover', { clip })
  const w2 = await L.rectOf(page, L.groupSel('w2'))
  await L.drag(page, { x: g.cx, y: g.cy }, { x: w2.x + 10, y: w2.cy }, { beforeUp: () => shot('13-drag-w3-mid', { clip: { x: 0, y: 40, width: 1400, height: 400 } }) })
  console.log('after w3->before w2', await order())
  console.log('groups', JSON.stringify((await L.groupInfo(page)).map((x) => x.key + ':' + x.colindex + '+' + x.colspan)))
  await shot('13-after-w3-move', { clip })
  // 2. 日の列 d10 を d12 の後ろへ(週の中)
  let hd = await L.hoverAndGrip(page, L.headSel('d10'))
  const d12 = await L.rectOf(page, L.headSel('d12'))
  await L.drag(page, { x: hd.cx, y: hd.cy }, { x: d12.x + d12.w - 5, y: d12.cy })
  console.log('after d10->after d12', await order())
  // 3. d10 を週の外(第4週の d18)へ
  hd = await L.hoverAndGrip(page, L.headSel('d10'))
  const d18 = await L.rectOf(page, L.headSel('d18'))
  await L.drag(page, { x: hd.cx, y: hd.cy }, { x: d18.cx, y: d18.cy }, { beforeUp: () => shot('13-drag-out-mid', { clip: { x: 0, y: 40, width: 1400, height: 400 } }) })
  console.log('after d10->d18 (outside)', await order())
  // 4. Esc で取り消し
  hd = await L.hoverAndGrip(page, L.headSel('d16'))
  const d20 = await L.rectOf(page, L.headSel('d20'))
  await L.drag(page, { x: hd.cx, y: hd.cy }, { x: d20.cx, y: d20.cy }, { beforeUp: async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(200) } })
  console.log('after Esc', await order())
  console.log(logs.filter((l) => !l.includes('[debug]') && !/what it means|agent repair|deeper evidence/.test(l)).join('\n'))
  await browser.close()
})()
