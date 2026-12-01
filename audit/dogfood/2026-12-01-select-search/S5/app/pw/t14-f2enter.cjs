// F2 → Enter(値を変えないつもり)で、マウスの下の候補が書かれるか
const { open, clickCell, listState, rowData, shot, REACT_DEV } = require('./lib.cjs')
const which = process.argv[2] ?? 'solid'
const { SOLID160 } = require('./lib.cjs')
;(async () => {
  const { browser, page } = which === 'react' ? await open(REACT_DEV.url, { dist: REACT_DEV.dist }) : which === 'solid160' ? await open(SOLID160.url + (process.argv[3] ?? ''), { dist: SOLID160.dist }) : await open('http://localhost:5615/' + (process.argv[3] ?? ''))
  for (const col of ['d3', 'staffId']) {
    await clickCell(page, 7, col) // マウスは行 7 に残る
    for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowUp') // 行 3 へ
    const before = (await rowData(page, 2))[col]
    await page.keyboard.press('F2')
    await page.waitForTimeout(150)
    const s = await listState(page)
    await shot(page, `80-f2-hover-${which}-${col}`)
    await page.keyboard.press('Enter')
    await page.waitForTimeout(200)
    const after = (await rowData(page, 2))[col]
    console.log(which, col, 'before', before, '| input', s.inputValue, '| highlight', s.activeText, '| after Enter', after, after === before ? 'OK' : 'CHANGED')
    // 同じ所で、F2 の後に少し待たずに Enter
    await clickCell(page, 8, col)
    for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowUp')
    const b2 = (await rowData(page, 3))[col]
    await page.keyboard.press('F2')
    await page.keyboard.press('Enter')
    await page.waitForTimeout(200)
    const a2 = (await rowData(page, 3))[col]
    console.log(which, col, 'F2+Enter immediately: before', b2, 'after', a2, a2 === b2 ? 'OK' : 'CHANGED')
  }
  await browser.close()
})()
