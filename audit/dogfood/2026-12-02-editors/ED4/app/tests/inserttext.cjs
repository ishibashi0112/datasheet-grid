// 変換なしの文字の挿入(Input.insertText だけ)で打ち始める
const { open, selectCell, rowById } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open({ url: 'http://localhost:5654/?failEvery=0' })
  const client = await page.context().newCDPSession(page)
  for (const [id, text] of [['S0001', '日本'], ['S0006', '午後3時'], ['S0006', '３時'], ['S0005', '１２月２４日'], ['S0002', '１２'], ['S0012', 'ふく']]) {
    await selectCell(page, id, 'value')
    await client.send('Input.insertText', { text })
    await page.waitForTimeout(250)
    const st = await page.evaluate(() => ({ ae: document.activeElement.className, v: document.activeElement.value }))
    await page.keyboard.press('Enter'); await page.waitForTimeout(200)
    const editing = await page.evaluate(() => !!document.querySelector('.ssg-cell-editor'))
    if (editing) { await page.keyboard.press('Escape') }
    console.log(id, JSON.stringify(text), '→ after insert:', JSON.stringify(st), 'value after Enter:', JSON.stringify((await rowById(page, id)).value))
  }
  await browser.close()
})()
