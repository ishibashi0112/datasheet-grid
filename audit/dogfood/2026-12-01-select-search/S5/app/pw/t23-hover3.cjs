const { open, clickCell, listState, REACT_DEV } = require('./lib.cjs')
const which = process.argv[2] ?? 'solid'
;(async () => {
  const { browser, page } = which === 'react' ? await open(REACT_DEV.url, { dist: REACT_DEV.dist }) : await open('http://localhost:5615/')
  for (const keys of ['E', 'E0', 'E00', 'icu']) {
    const col = keys === 'icu' ? 'd1' : 'staffId'
    await clickCell(page, 7, col)
    for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowUp')
    await page.keyboard.type(keys, { delay: 120 })
    await page.waitForTimeout(400)
    const s = await listState(page)
    await page.keyboard.press('Escape')
    console.log(which, JSON.stringify(keys), 'highlight:', s.activeText, '| first:', s.first[0], s.activeText === s.first[0] ? 'OK' : 'JUMPED')
  }
  await browser.close()
})()
