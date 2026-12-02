// IME で確定した日本語でのタイプアヘッド(検索の無い複数選択 / 1 つ選ぶ select)
const { open, clickCell } = require('./lib.cjs')
;(async () => {
  const { browser, page, context } = await open(process.argv[2] || '')
  const cdp = await context.newCDPSession(page)
  const hl = () => page.evaluate(() => { const e = document.querySelector('.ssg-select-editor-option--highlighted'); return e && e.textContent })
  const ime = async (text) => {
    await cdp.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length })
    await page.waitForTimeout(100)
    await cdp.send('Input.insertText', { text })
    await page.waitForTimeout(250)
  }
  for (const [label, id, col, open, text] of [
    ['single select 会議室 (F2)', 'b1', 'room', 'F2', '大'],
    ['single select 種別 (F2)', 'b1', 'kind', 'F2', '定'],
    ['multi 設備 no search (Enter)', 'b1', 'equipment', 'Enter', 'マ'],
    ['multi 詳細 来客 no search (Enter)', 'b19', 'detail', 'Enter', '駐'],
    ['multi 参加者 search (Enter)', 'b1', 'attendees', 'Enter', '鈴木'],
  ]) {
    await clickCell(page, id, col); await page.keyboard.press(open); await page.waitForTimeout(300)
    const focus = await page.evaluate(() => { const a = document.activeElement; return a.tagName + '.' + a.className.split(' ')[0] + ' role=' + a.getAttribute('role') + ' editable=' + (a.isContentEditable || a.tagName === 'INPUT') })
    const before = await hl()
    await ime(text)
    console.log(`${label.padEnd(34)} focus=${focus} highlight ${JSON.stringify(before)} → after IME「${text}」 ${JSON.stringify(await hl())}`)
    await page.keyboard.press('Escape'); await page.waitForTimeout(150)
  }
  // セルを選んだだけ(エディタを閉じたまま)で IME の確定: imeDirectInput は付けていない
  await browser.close()
})()
