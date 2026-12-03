const { open, selectCell, rowById, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open({ url: 'http://localhost:5654/' })
  const client = await page.context().newCDPSession(page)
  const k = page.keyboard
  for (let round = 0; round < 3; round++) {
    await page.click('[data-testid=open-dialog]'); await page.waitForSelector('dialog[open] .ssg-root'); await page.waitForTimeout(300)
    await selectCell(page, 'S0006', 'value', '__dialogGrid')
    await client.send('Input.imeSetComposition', { text: '１０じ', selectionStart: 3, selectionEnd: 3 }); await client.send('Input.insertText', { text: '10時' + round }); await page.waitForTimeout(250)
    const ae = await page.evaluate(() => ({ cls: document.activeElement.className, v: document.activeElement.value, inDialog: !!document.activeElement.closest('dialog') }))
    await k.press('Enter'); await page.waitForTimeout(150)
    console.log('round', round, JSON.stringify(ae), '→', JSON.stringify((await rowById(page, 'S0006')).value))
    // 複数選択の検索(ダイアログの中)
    await selectCell(page, 'S0012', 'value', '__dialogGrid'); await k.press('Enter'); await page.waitForTimeout(250)
    await client.send('Input.imeSetComposition', { text: 'なご', selectionStart: 2, selectionEnd: 2 }); await client.send('Input.insertText', { text: 'なご' }); await page.waitForTimeout(350)
    if (round === 0) await shot(page, '23-dialog-msearch')
    await k.press('ArrowDown'); await k.press('Space'); await k.press('Enter'); await page.waitForTimeout(150)
    console.log('   multi search in dialog →', JSON.stringify((await rowById(page, 'S0012')).value))
    await page.click('[data-testid=close-dialog]'); await page.waitForTimeout(250)
  }
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n') || '(console clean)')
  await browser.close()
})()
