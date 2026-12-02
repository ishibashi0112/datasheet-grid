// 編集の間に外から行の種類が替わる
const { open, shot, selectCell, rowById } = require('./lib.cjs')
const { dumpEditor } = require('./dump.cjs')
;(async () => {
  const { browser, page, logs } = await open({ url: 'http://localhost:5654/?failEvery=0' })
  const k = page.keyboard
  const run = async (id, newKind, typed, label, sameKindChange) => {
    await selectCell(page, id, 'value')
    await k.press('F2'); await page.waitForTimeout(200)
    if (typed) { await k.press('Control+a'); await k.type(typed) }
    await page.waitForTimeout(100)
    await page.evaluate(({ id, newKind, sameKindChange }) => {
      window.__grid.current.applyRows((prev) => prev.map((r) => r.id === id ? (sameKindChange ? { ...r, name: r.name + '*' } : { ...r, kind: newKind }) : r), { undoable: false })
    }, { id, newKind, sameKindChange })
    await page.waitForTimeout(250)
    const d = await dumpEditor(page)
    const editing = await page.evaluate(() => !!document.querySelector('.ssg-cell-editor'))
    await shot(page, `11-ext-${label}`)
    if (editing) { await k.press('Enter'); await page.waitForTimeout(200) }
    const r = await rowById(page, id)
    console.log(`${label}: editingAfterExternal=${editing} active=${d.active?.class} → row=${JSON.stringify({ kind: r.kind, value: r.value, name: r.name })} popups=${d.popups.length}`)
  }
  await run('S0002', 'checkbox', '77', 'number→checkbox 編集中', false)
  await run('S0010', 'time', '1830', 'time→time(名前だけ変わる)', true)
  await run('S0005', 'datetime', '12/31', 'date→datetime 編集中', false)
  await run('S0004', 'multi', null, 'multi→multi(同じ)', true)
  // number(min/max 違い)→ number: 同じ種類だが別の editor オブジェクト
  await selectCell(page, 'S0011', 'value'); await k.press('F2'); await k.press('Control+a'); await k.type('99')
  await page.evaluate(() => window.__grid.current.applyRows((prev) => prev.map((r) => r.id === 'S0011' ? { ...r, min: 100, max: 200 } : r), { undoable: false }))
  await page.waitForTimeout(250)
  const editing = await page.evaluate(() => !!document.querySelector('.ssg-cell-editor'))
  if (editing) { await k.press('Enter'); await page.waitForTimeout(200) }
  console.log('number(範囲だけ替わる): editing=', editing, JSON.stringify(await rowById(page, 'S0011').then(r => r.value)), JSON.stringify(await page.evaluate(() => window.__grid.current.getInvalidCells().filter(c => c.rowKey === 'S0011'))))
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
