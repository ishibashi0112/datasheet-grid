const { open, selectCell, rowById, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open({ url: 'http://localhost:5654/?failEvery=0' })
  const k = page.keyboard
  const st = () => page.evaluate(() => { const a = document.activeElement; const ad = a.getAttribute('aria-activedescendant'); return { cls: a.className.split(' ').slice(-1)[0], v: a.value, caret: a.selectionStart, hl: ad ? document.getElementById(ad)?.textContent : null, scrollTop: document.querySelector('.ssg-scroll-container').scrollTop } })
  // date calendar: F2 → Home → End
  await selectCell(page, 'S0005', 'value'); await k.press('F2'); await page.waitForTimeout(200)
  console.log('date F2', JSON.stringify(await st())); await k.press('Home'); console.log('date Home', JSON.stringify(await st())); await k.press('End'); console.log('date End', JSON.stringify(await st()))
  await k.press('PageDown'); console.log('date PageDown', JSON.stringify(await st()))
  await k.press('Escape')
  // time list: Enter → PageDown ×2 → Home → End
  await selectCell(page, 'S0015', 'value'); await k.press('Enter'); await page.waitForTimeout(200)
  console.log('tl open', JSON.stringify(await st()))
  await k.press('PageDown'); console.log('tl PageDown', JSON.stringify(await st()))
  await k.press('PageUp'); await k.press('PageUp'); console.log('tl PageUp×2', JSON.stringify(await st()))
  await k.press('Home'); console.log('tl Home', JSON.stringify(await st()))
  await k.press('End'); console.log('tl End', JSON.stringify(await st()))
  await k.press('Escape')
  // time 空 ↑ / ↓
  await selectCell(page, 'S0035', 'value'); await k.press('Enter'); await page.waitForTimeout(150)
  await k.press('ArrowUp'); console.log('time(empty, list) ↑', JSON.stringify(await st())); await k.press('Escape')
  await selectCell(page, 'S0026', 'value'); await k.press('Delete'); await page.waitForTimeout(100); await k.press('Enter'); await page.waitForTimeout(150)
  await k.press('ArrowUp'); console.log('time(empty, strict) ↑', JSON.stringify(await st())); await k.press('Escape')
  // datetime + timeInput: カレンダーの時刻の入力欄へキーボードで行けるか
  await selectCell(page, 'S0007', 'value'); await k.press('Enter'); await page.waitForTimeout(250)
  await k.press('Tab'); await page.waitForTimeout(150)
  console.log('datetime Tab →', JSON.stringify(await st()), 'editing=', await page.evaluate(() => !!document.querySelector('.ssg-cell-editor')))
  // Shift+Tab で左へ
  await selectCell(page, 'S0006', 'value'); await k.type('7'); await k.press('Shift+Tab'); await page.waitForTimeout(150)
  console.log('time Shift+Tab →', JSON.stringify((await rowById(page, 'S0006')).value), await page.evaluate(() => document.getElementById(document.querySelector('.ssg-shell').getAttribute('aria-activedescendant'))?.textContent))
  // checkbox の行で Enter / F2
  await selectCell(page, 'S0008', 'value'); await k.press('Enter'); await page.waitForTimeout(150)
  console.log('checkbox Enter → editing=', await page.evaluate(() => !!document.querySelector('.ssg-cell-editor')), 'value', JSON.stringify((await rowById(page, 'S0008')).value))
  // multi(検索なし)で打ち始め "s" → ハイライト
  await selectCell(page, 'S0004', 'value'); await k.type('s'); await page.waitForTimeout(200)
  console.log('multi typeahead s →', JSON.stringify(await st())); await k.press('Space'); await k.press('Enter'); await page.waitForTimeout(150)
  console.log('  value', JSON.stringify((await rowById(page, 'S0004')).value))
  // multi(検索あり)で × を押さずに Backspace
  await selectCell(page, 'S0012', 'value'); await k.press('Enter'); await page.waitForTimeout(200); await k.press('Backspace'); await k.press('Backspace'); await k.press('Enter'); await page.waitForTimeout(150)
  console.log('multi search Backspace×2 →', JSON.stringify((await rowById(page, 'S0012')).value))
  await browser.close()
})()
