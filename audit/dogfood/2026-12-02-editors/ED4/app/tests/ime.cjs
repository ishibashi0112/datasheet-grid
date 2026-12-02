// IME オンのまま(CDP の変換)で打ち始める
const { open, shot, selectCell, rowById } = require('./lib.cjs')
const { dumpEditor } = require('./dump.cjs')
;(async () => {
  const { browser, page, logs } = await open({ url: 'http://localhost:5654/?failEvery=0' })
  const client = await page.context().newCDPSession(page)
  const k = page.keyboard
  const compose = async (steps, commit) => {
    for (const s of steps) {
      await client.send('Input.imeSetComposition', { text: s, selectionStart: s.length, selectionEnd: s.length })
      await page.waitForTimeout(60)
    }
    await client.send('Input.insertText', { text: commit })
    await page.waitForTimeout(250)
  }
  const cases = [
    ['S0001', 'text', ['て', 'てす', 'テスト'], 'テスト'],
    ['S0002', 'number', ['１', '１２'], '１２'],
    ['S0006', 'time strict', ['ご', 'ごご', '午後', '午後３', '午後３じ', '午後3時'], '午後3時'],
    ['S0010', 'time strict 全角', ['１', '１７', '１７：', '１７：３０'], '１７：３０'],
    ['S0015', 'time list', ['９', '９じ', '9時'], '9時'],
    ['S0007', 'datetime', ['１２', '１２がつ', '12月5日'], '12月5日'],
    ['S0005', 'date calendar', ['１２', '１２がつ２４にち', '12月24日'], '12月24日'],
    ['S0012', 'multi search', ['ふ', 'ふく'], 'ふく'],
    ['S0004', 'multi', ['め', 'めー', 'メール'], 'メール'],
    ['S0003', 'select', ['だ', 'だー', 'ダーク'], 'ダーク'],
  ]
  for (const [id, label, steps, commit] of cases) {
    await selectCell(page, id, 'value')
    const before = (await rowById(page, id)).value
    // 変換中の様子
    for (const s of steps.slice(0, -1)) {
      await client.send('Input.imeSetComposition', { text: s, selectionStart: s.length, selectionEnd: s.length })
      await page.waitForTimeout(60)
    }
    const mid = await dumpEditor(page)
    await shot(page, `08-ime-${id}-composing`)
    await client.send('Input.insertText', { text: commit })
    await page.waitForTimeout(350)
    const after = await dumpEditor(page)
    await shot(page, `08-ime-${id}-committed`)
    await k.press('Enter')
    await page.waitForTimeout(200)
    const val = (await rowById(page, id)).value
    const editingAfterEnter = await page.evaluate(() => !!document.querySelector('.ssg-cell-editor'))
    console.log(`== ${id} ${label}: before=${JSON.stringify(before)} composing.active=${mid.active?.class}|${mid.active?.value} committed.active=${after.active?.class}|value=${after.active?.value} popup=${JSON.stringify(after.popups.map(p => p.text.slice(0, 60)))} → after Enter value=${JSON.stringify(val)} stillEditing=${editingAfterEnter}`)
    if (editingAfterEnter) { await k.press('Escape'); await page.waitForTimeout(100) }
  }
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
