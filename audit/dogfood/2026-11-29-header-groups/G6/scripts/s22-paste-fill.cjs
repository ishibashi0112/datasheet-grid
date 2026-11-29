const L = require('./lib.cjs')
const url = process.argv[2] || 'http://localhost:5606/'
;(async () => {
  const { browser, page, logs, shot } = await L.open(url, { wait: 1500, clipboard: true, viewport: { width: 1800, height: 800 } })
  const rowStr = (i, n = 18) => page.evaluate(([i, n]) => { const r = window.__g6.rows()[i]; return Array.from({ length: n }, (_, d) => r['d' + (d + 1)] || '_').join('') + ' work=' + r.ym }, [i, n])
  const paste = async (text) => { await page.evaluate((t) => navigator.clipboard.writeText(t), text); await page.keyboard.press('Control+v'); await page.waitForTimeout(400) }
  // 1. 普通の貼り付け
  console.log('r3 before', await rowStr(3))
  await L.clickCell(page, 3, 'd5'); await paste('早\t遅\t夜\n休\t休\t休')
  console.log('r3 after ', await rowStr(3), '\nr4 after ', await rowStr(4))
  console.log('sel after paste', JSON.stringify((await L.state(page)).sel))
  // 2. 閉じたグループをまたぐ貼り付け
  await page.evaluate(() => window.__g6.grid().setColumnGroupOpen('w2', false)); await page.waitForTimeout(300)
  const r5b = await rowStr(5)
  await L.clickCell(page, 5, 'd1'); await paste('夜\t夜\t夜\t夜')
  console.log('r5 before', r5b, '\nr5 after ', await rowStr(5), '(w2 closed: d3..d8 hidden; expect d1,d2,d9,d10 = 夜)')
  await page.evaluate(() => window.__g6.grid().setColumnGroupOpen('w2', true)); await page.waitForTimeout(300)
  // 3. フィルハンドルで横に 早,遅,夜
  await L.clickCell(page, 7, 'd2'); await paste('早\t遅\t夜')
  await L.clickCell(page, 7, 'd2'); await page.keyboard.down('Shift'); await L.clickCell(page, 7, 'd4'); await page.keyboard.up('Shift'); await page.waitForTimeout(200)
  await page.evaluate(() => window.__g6.grid().setColumnGroupOpen('w3', false)); await page.waitForTimeout(300)
  const r7b = await rowStr(7, 24)
  const fh = await L.rectOf(page, '.ssg-fill-handle')
  console.log('fill handle', fh && [fh.x, fh.y, fh.w, fh.h].map(Math.round))
  const target = await L.rectOf(page, L.cellSel(7, 'd18'))
  await L.drag(page, { x: fh.cx, y: fh.cy }, { x: target.cx, y: target.cy }, { steps: 12, beforeUp: () => shot('22-fill-mid', { clip: { x: 0, y: 40, width: 1800, height: 420 } }) })
  console.log('r7 before', r7b, '\nr7 after ', await rowStr(7, 24), '(w3 closed: d10..d15 hidden)')
  await shot('22-fill-after', { clip: { x: 0, y: 40, width: 1800, height: 420 } })
  // undo
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300)
  console.log('r7 undo  ', await rowStr(7, 24))
  console.log('rowsChangeLog', JSON.stringify(await page.evaluate(() => window.__g6.rowsChangeLog)))
  console.log(logs.filter((l) => !l.includes('[debug]') && !/what it means|agent repair|deeper evidence/.test(l)).join('\n'))
  await browser.close()
})()
