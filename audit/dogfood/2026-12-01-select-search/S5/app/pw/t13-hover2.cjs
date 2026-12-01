// 一覧がマウスの下に開く(行 160 の一覧は上に開き、行 156 に置いたマウスの下に来る)
const { open, clickCell, listState, rowData, shot, REACT_DEV } = require('./lib.cjs')
const which = process.argv[2] ?? 'solid'
;(async () => {
  const { browser, page } = which === 'react' ? await open(REACT_DEV.url, { dist: REACT_DEV.dist }) : await open('http://localhost:5615/')
  const cdp = await page.context().newCDPSession(page)
  for (const wait of [0, 30, 100, 300]) {
    for (const how of ['ime', 'ascii', 'F2']) {
      await clickCell(page, 156, 'staffId')
      for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowDown')
      if (how === 'ime') { await cdp.send('Input.imeSetComposition', { text: 'いとう', selectionStart: 3, selectionEnd: 3 }); await cdp.send('Input.insertText', { text: 'いとう' }) }
      else if (how === 'ascii') await page.keyboard.type('E00', { delay: 0 })
      else await page.keyboard.press('F2')
      if (wait) await page.waitForTimeout(wait)
      const s = await listState(page)
      await page.keyboard.press('Escape')
      await page.waitForTimeout(100)
      console.log(which, `wait=${wait}`, how.padEnd(5), 'highlight:', s.activeText, '| first:', s.first[0])
    }
  }
  // 一覧の上でマウスを動かさずに打ち直したとき
  await browser.close()
})()
