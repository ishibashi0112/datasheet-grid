// キーボードだけで各種類の値を直し、保存に送る値を確かめる
const { open, shot, rowById } = require('./lib.cjs')
const { dumpEditor } = require('./dump.cjs')
;(async () => {
  const { browser, page, logs } = await open({ url: 'http://localhost:5654/?failEvery=0' })
  const k = page.keyboard
  // Tab で表へ
  for (let i = 0; i < 7; i++) await k.press('Tab')
  await k.press('ArrowDown') // 先頭のセルに止まる
  const goto = async (row, colRight = 3) => {
    await k.press('Control+Home')
    for (let i = 0; i < colRight; i++) await k.press('ArrowRight')
    for (let i = 1; i < row; i++) await k.press('ArrowDown')
    await page.waitForTimeout(80)
  }
  const v = async (id) => (await rowById(page, id)).value
  const results = []
  const check = (label, got, want) => {
    const ok = JSON.stringify(got) === JSON.stringify(want)
    results.push(`${ok ? 'OK ' : 'NG '} ${label}: got=${JSON.stringify(got)} want=${JSON.stringify(want)}`)
  }
  // 1 text: F2 で末尾に足す
  await goto(1); await k.press('F2'); await k.type(' (更新)'); await k.press('Enter'); await page.waitForTimeout(100)
  check('text F2 追記', await v('S0001'), 'noreply@example.co.jp (更新)')
  // 2 number: 打ち始め
  await goto(2); await k.type('45'); await k.press('Enter'); await page.waitForTimeout(100)
  check('number 打ち始め', await v('S0002'), 45)
  // 2 number 範囲外 → 印
  await goto(2); await k.type('2000'); await k.press('Enter'); await page.waitForTimeout(100)
  check('number 範囲外(印)', await v('S0002'), 2000)
  const inv = await page.evaluate(() => window.__grid.current.getInvalidCells())
  results.push('invalid cells: ' + JSON.stringify(inv))
  await goto(2); await k.type('45'); await k.press('Enter'); await page.waitForTimeout(100)
  // 3 select: Enter → ↓ → Enter(今は auto = 3 番目、↑ でダーク)
  await goto(3); await k.press('Enter'); await page.waitForTimeout(200); await k.press('ArrowUp'); await k.press('Enter'); await page.waitForTimeout(100)
  check('select ↑ Enter', await v('S0003'), 'dark')
  // 4 multi: Enter → (ハイライトはメール) ↓ Slack Space → ↓↓ プッシュ Space(外す) → Enter
  await goto(4); await k.press('Enter'); await page.waitForTimeout(200)
  await k.press('ArrowDown'); await k.press('Space'); await k.press('ArrowDown'); await k.press('ArrowDown'); await k.press('Space'); await k.press('Enter'); await page.waitForTimeout(100)
  check('multi Space Enter', await v('S0004'), ['mail', 'slack'])
  // 4 multi: Escape で取り消し
  await goto(4); await k.press('Enter'); await page.waitForTimeout(200); await k.press('Space'); await k.press('Escape'); await page.waitForTimeout(100)
  check('multi Escape', await v('S0004'), ['mail', 'slack'])
  // 4 multi: Backspace で最後を外す、End で末尾、Space
  await goto(4); await k.press('Enter'); await page.waitForTimeout(200); await k.press('Backspace'); await k.press('End'); await k.press('Space'); await k.press('Enter'); await page.waitForTimeout(100)
  check('multi Backspace+End+Space', await v('S0004'), ['mail', 'teams'])
  // 5 date calendar: 打ち始め 1224
  await goto(5); await k.type('1224'); await page.waitForTimeout(150); await shot(page, '04-date-typed'); await k.press('Enter'); await page.waitForTimeout(100)
  check('date 1224', await v('S0005'), '2026-12-24')
  // 5 date: F2 → ↑ 2 回
  await goto(5); await k.press('F2'); await k.press('ArrowUp'); await k.press('ArrowUp'); await k.press('Enter'); await page.waitForTimeout(100)
  check('date ↑↑', await v('S0005'), '2026-12-26')
  // 6 time strict: 打ち始め 930
  await goto(6); await k.type('930'); await k.press('Enter'); await page.waitForTimeout(100)
  check('time 930', await v('S0006'), '09:30')
  await goto(6); await k.type('午後3時'); await k.press('Enter'); await page.waitForTimeout(100)
  check('time 午後3時', await v('S0006'), '15:00')
  await goto(6); await k.press('Enter'); await k.press('ArrowUp'); await k.press('ArrowUp'); await k.press('Enter'); await page.waitForTimeout(100)
  check('time ↑↑ (15分)', await v('S0006'), '15:30')
  // 読めない文字
  await goto(6); await k.type('25:00'); await k.press('Enter'); await page.waitForTimeout(200)
  await shot(page, '05-time-invalid')
  const d = await dumpEditor(page)
  results.push('time invalid editor: ' + JSON.stringify({ active: d.active, refs: d.activeRefs, alerts: await page.evaluate(() => [...document.querySelectorAll('[role=alert],[role=status],.ssg-cell-editor-message, [class*=invalid], [class*=message]')].map(e => e.className + ' role=' + e.getAttribute('role') + ' :: ' + e.textContent)) }))
  await k.press('Escape'); await page.waitForTimeout(100)
  check('time 25:00 は書かない', await v('S0006'), '15:30')
  // 7 datetime: 打ち始め "12/5 9:30"
  await goto(7); await k.type('12/5 9:30'); await k.press('Enter'); await page.waitForTimeout(100)
  check('datetime 12/5 9:30', await v('S0007'), '2026-12-05T09:30')
  // 時刻だけ
  await goto(7); await k.type('13:15'); await k.press('Enter'); await page.waitForTimeout(100)
  check('datetime 13:15', await v('S0007'), '2026-12-05T13:15')
  // 日付だけ → defaultTime 09:00
  await goto(7); await k.type('2026年12月20日'); await k.press('Enter'); await page.waitForTimeout(100)
  check('datetime 日付だけ', await v('S0007'), '2026-12-20T09:00')
  // 8 checkbox: Space
  await goto(8); await k.press('Space'); await page.waitForTimeout(100)
  check('checkbox Space', await v('S0008'), true)
  // 12 multi search: 打ち始め "ふく" → 福岡 → Enter?
  await goto(12); await k.type('ふく'); await page.waitForTimeout(300); await shot(page, '06-multi-search-typed')
  const ds = await dumpEditor(page)
  results.push('multi search after typing: active=' + JSON.stringify(ds.active) + ' popup=' + JSON.stringify(ds.popups.map(p => p.text)))
  await k.press('ArrowDown'); await k.press('Space'); await k.press('Enter'); await page.waitForTimeout(100)
  check('multi search ふく ↓ Space', await v('S0012'), ['osaka', 'fukuoka', 'sapporo', 'naha'])
  // 15 time list: Enter → ↓ → Enter
  await goto(15); await k.press('Enter'); await page.waitForTimeout(200); await k.press('ArrowDown'); await page.waitForTimeout(80)
  const dl = await dumpEditor(page)
  results.push('time list after ↓: ' + JSON.stringify(dl.activeRefs.activedescendant))
  await k.press('Enter'); await page.waitForTimeout(100)
  results.push('time list ↓ Enter → ' + JSON.stringify(await v('S0015')))
  // 15 打ち始め 8 → 08:00
  await goto(15); await k.type('8'); await page.waitForTimeout(150); await shot(page, '07-time-list-typed'); await k.press('Enter'); await page.waitForTimeout(100)
  check('time list 8', await v('S0015'), '08:00')
  // 16 datetime 空: Enter → 何も打たず Enter → 書かない
  await goto(16); await k.press('Enter'); await page.waitForTimeout(150); await k.press('Enter'); await page.waitForTimeout(100)
  check('datetime 空 Enter', await v('S0016'), null)
  // 16 datetime 空: ↑ → 今日 + ?
  await goto(16); await k.press('Enter'); await page.waitForTimeout(150); await k.press('ArrowUp'); await page.waitForTimeout(80)
  results.push('datetime empty ↑ input=' + (await dumpEditor(page)).active.value)
  await k.press('Escape')
  // Tab で確定して右へ
  await goto(6); await k.type('1745'); await k.press('Tab'); await page.waitForTimeout(100)
  check('time Tab 確定', await v('S0006'), '17:45')
  results.push('after Tab active: ' + await page.evaluate(() => document.getElementById(document.querySelector('.ssg-shell').getAttribute('aria-activedescendant'))?.getAttribute('aria-colindex')))
  console.log(results.join('\n'))
  const ch = await page.evaluate(() => { const c = window.__grid.current.getChanges(); return { rowCount: c.rowCount, cellCount: c.cellCount, rows: c.rows.map(r => ({ k: r.rowKey, cols: r.columnKeys, v: r.row.value, o: r.original.value })) } })
  console.log('getChanges', JSON.stringify(ch, null, 0))
  console.log(await page.textContent('[data-testid=unsaved]'))
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
