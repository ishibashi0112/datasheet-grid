// 探し方: 空白・半角カナ・大文字小文字
const { open, clickCell, listState } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open('http://localhost:5615/')
  const cdp = await page.context().newCDPSession(page)
  for (const q of ['山田翔太', '山田 翔太', '山田　翔太', 'ﾔﾏﾀﾞ', 'ヤマダ ショウタ', 'やまだしょうた', 'e0001', 'Ｅ０００１', 'しょうた', '看護部']) {
    await clickCell(page, 157, 'staffId')
    await cdp.send('Input.imeSetComposition', { text: q, selectionStart: q.length, selectionEnd: q.length })
    await cdp.send('Input.insertText', { text: q })
    await page.waitForTimeout(120)
    const s = await listState(page)
    console.log(JSON.stringify(q), '→', s.count ? `${s.count} 件表示, 先頭 ${s.first.slice(0, 2).join(' / ')}` : s.status.join(','))
    await page.keyboard.press('Escape')
  }
  await browser.close()
})()
