// 印の見た目とツールチップ
const L = require('./lib.cjs')
const theme = process.argv[2] || 'light'
;(async () => {
  const { browser, page, logs } = await L.launch({ dsf: 2, colorScheme: theme })
  await L.open(page, `?fail=none&theme=${theme}`)
  // row 2: d2 null?(元データを見る)
  const nulls = await page.evaluate(() => window.__app.rows().slice(0, 12).flatMap((r) => Object.entries(r).filter(([k, v]) => k.startsWith('d') && v === null).map(([k]) => r.id + '/' + k)))
  console.log('null cells', nulls.slice(0, 10))
  const [nk, nc] = nulls[0].split('/')
  // null のセルを Delete
  await L.clickCell(page, Number(nk), nc)
  await page.keyboard.press('Delete')
  await page.waitForTimeout(150)
  let ch = await L.changes(page)
  console.log('null セルを Delete した後', JSON.stringify(ch.rows))
  // チェックボックス
  await L.clickCell(page, 3, 'nightOk', { dx: 6 })
  await page.keyboard.press('Space')
  // 氏名を空に(入力エラー + 未保存)
  await L.clickCell(page, 4, 'name')
  await page.keyboard.press('Delete')
  // 夜勤のチップのセルを別の値に / 別の値からチップへ
  await L.pickShift(page, 5, 'd1', '夜')
  await L.pickShift(page, 6, 'd2', '有')
  // 範囲を選んで、その中に未保存
  await L.clickCell(page, 5, 'd1')
  await page.keyboard.press('Shift+ArrowDown')
  await page.keyboard.press('Shift+ArrowRight')
  await page.waitForTimeout(200)
  await L.checkMarks(page, 'look')
  const tip = async (rowKey, colKey) => {
    const box = await page.locator(L.cellSel(rowKey, colKey)).first().boundingBox()
    await page.mouse.move(box.x + 4, box.y + 4)
    await page.waitForTimeout(150)
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 3 })
    await page.waitForTimeout(1200)
    const t = await page.evaluate(() => [...document.querySelectorAll('.ssg-tooltip')].filter((e) => getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).opacity !== '0').map((e) => e.textContent).join(' | '))
    return t
  }
  for (const [k, c] of [[Number(nk), nc], [3, 'nightOk'], [4, 'name'], [5, 'd1'], [6, 'd2']]) {
    console.log(`tooltip ${k}/${c}:`, JSON.stringify(await tip(k, c)), '| aria:', await page.locator(L.cellSel(k, c)).first().getAttribute('aria-description'))
  }
  await page.mouse.move(L.cellSel ? 700 : 0, 700)
  await page.waitForTimeout(300)
  const box = await page.locator('.ssg-root').boundingBox()
  await page.screenshot({ path: `${L.SHOTS}/look-${theme}.png`, clip: { x: box.x, y: box.y + 30, width: 760, height: 260 } })
  // hover 中のツールチップの写真(氏名のエラー)
  const nb = await page.locator(L.cellSel(4, 'name')).first().boundingBox()
  await page.mouse.move(nb.x + nb.width / 2, nb.y + nb.height / 2)
  await page.waitForTimeout(1200)
  await page.screenshot({ path: `${L.SHOTS}/look-tip-${theme}.png`, clip: { x: box.x, y: box.y + 30, width: 600, height: 260 } })
  // 下部バー
  const bar = await page.locator('.ssg-bar-chip--unsaved').boundingBox()
  await page.screenshot({ path: `${L.SHOTS}/look-bar-${theme}.png`, clip: { x: box.x, y: bar.y - 10, width: box.width, height: 40 } })
  console.log(logs.join('\n'))
  await browser.close()
})()
