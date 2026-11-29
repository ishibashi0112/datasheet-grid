const L = require('./lib.cjs')
const url = process.argv[2] || 'http://localhost:5606/'
;(async () => {
  const { browser, page, logs, shot } = await L.open(url, { wait: 1500 })
  const order = () => page.evaluate(() => window.__g6.cols().map((c) => c.key + (c.pinned ? '@' + c.pinned[0] : '') + (c.visible === false ? '(h)' : '')).join(' '))
  const clipBig = { x: 0, y: 40, width: 1400, height: 400 }
  // d4 (第2週) を 第3週 の d11 へ(中央のペインの中で週の外へ)
  let hd = await L.hoverAndGrip(page, L.headSel('d4'))
  const d11 = await L.rectOf(page, L.headSel('d11'))
  await L.drag(page, { x: hd.cx, y: hd.cy }, { x: d11.cx + 5, y: d11.cy }, { beforeUp: () => shot('14-d4-to-w3-mid', { clip: clipBig }) })
  console.log('after d4 -> d11 (other week)', await order())
  // d4 を 第1週(1 列)の前 = 月のグループの先頭へ
  hd = await L.hoverAndGrip(page, L.headSel('d5'))
  const d1 = await L.rectOf(page, L.headSel('d1'))
  await L.drag(page, { x: hd.cx, y: hd.cy }, { x: d1.x + 3, y: d1.cy }, { beforeUp: () => shot('14-d5-to-d1-mid', { clip: clipBig }) })
  console.log('after d5 -> before d1', await order())
  // d6 を左固定のペイン(部署の上)へ
  hd = await L.hoverAndGrip(page, L.headSel('d6'))
  const dept = await L.rectOf(page, L.headSel('dept'))
  await L.drag(page, { x: hd.cx, y: hd.cy }, { x: dept.cx, y: dept.cy }, { beforeUp: () => shot('14-d6-to-left-mid', { clip: clipBig }) })
  console.log('after d6 -> left pane', await order())
  await shot('14-after-d6-left', { clip: clipBig })
  console.log('groups', JSON.stringify((await L.groupInfo(page)).map((x) => x.key + ':' + x.colindex + '+' + x.colspan + '@' + x.x)))
  console.log(logs.filter((l) => !l.includes('[debug]') && !/what it means|agent repair|deeper evidence/.test(l)).join('\n'))
  await browser.close()
})()
