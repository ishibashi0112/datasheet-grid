// キーボードだけで速く何行も入れる
const { open, clickCell, listState, rowData, shot } = require('./lib.cjs')
const URL = process.argv[2] ?? 'http://localhost:5615/'
const delay = Number(process.argv[3] ?? 0)
;(async () => {
  const { browser, page, logs } = await open(URL)
  const cdp = await page.context().newCDPSession(page)
  const t0 = Date.now()
  // A) 行 155: 職員 → Tab x4 → 14 日を Tab で
  await clickCell(page, 155, 'staffId')
  await page.keyboard.type('E0042', { delay })
  await page.keyboard.press('Tab')
  for (let i = 0; i < 3; i++) await page.keyboard.press('Tab')
  const words = ['icu', '5階', 'やきん', '外来', 'OFF', 'icu', 'PAID', '3階東', 'しんや', 'icu', 'TRN', 'おそ', 'にっきん', 'OFF']
  for (const w of words) {
    if (/^[\x00-\x7f]+$/.test(w)) await page.keyboard.type(w, { delay })
    else { await cdp.send('Input.imeSetComposition', { text: w, selectionStart: w.length, selectionEnd: w.length }); await cdp.send('Input.insertText', { text: w }) }
    await page.keyboard.press('Tab')
  }
  await page.waitForTimeout(300)
  const r = await rowData(page, 154)
  console.log('A.row155', r.staffId, r.dept, r.kubun, r.wage, JSON.stringify(['d1','d2','d3','d4','d5','d6','d7','d8','d9','d10','d11','d12','d13','d14'].map((k) => r[k])))
  console.log('A.active', JSON.stringify(await page.evaluate(() => window.__app.grid().getActiveCell())), 'changes', await page.evaluate(() => window.__app.getChangeCount()), 'ms', Date.now() - t0)
  // B) 列を下へ Enter で: 行 156〜160 の d1 に icu / やきん / 5階 / 3階西 / ICU
  await clickCell(page, 156, 'd1')
  const down = ['icu', 'やきん', '5階', '3階西', 'じゅんや']
  for (const w of down) {
    if (/^[\x00-\x7f]+$/.test(w)) await page.keyboard.type(w, { delay })
    else { await cdp.send('Input.imeSetComposition', { text: w, selectionStart: w.length, selectionEnd: w.length }); await cdp.send('Input.insertText', { text: w }) }
    await page.keyboard.press('Enter')
  }
  await page.waitForTimeout(300)
  const vals = []
  for (let i = 155; i < 160; i++) vals.push((await rowData(page, i)).d1)
  console.log('B.d1 156-160', JSON.stringify(vals))
  // C) 職員を Enter で下へ 5 人(IME の読み)
  await clickCell(page, 156, 'staffId')
  const names = ['やまだ', 'さとう', 'すずき', 'たなか', 'いとう']
  for (const w of names) {
    await cdp.send('Input.imeSetComposition', { text: w, selectionStart: w.length, selectionEnd: w.length }); await cdp.send('Input.insertText', { text: w })
    await page.keyboard.press('Enter')
  }
  await page.waitForTimeout(300)
  const staff = []
  for (let i = 155; i < 160; i++) { const x = await rowData(page, i); staff.push(`${x.staffId}/${x.kubun}/${x.wage}`) }
  console.log('C.staff 156-160', JSON.stringify(staff))
  await shot(page, `70-fast-${delay}`)
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('EFFECT_RELAY')).map((l) => l.slice(0, 300)).join('\n'))
  await browser.close()
})()
