// 種類を変えたときの値の列
const { open, shot, selectCell, rowById } = require('./lib.cjs')
const { dumpEditor } = require('./dump.cjs')
;(async () => {
  const { browser, page, logs } = await open({ url: 'http://localhost:5654/?failEvery=0' })
  const k = page.keyboard
  const out = []
  const cellText = (id, col) => page.evaluate(({ id, col }) => {
    const g = window.__grid.current
    const r = g.getViewRowIndex(id)
    const rowEl = [...document.querySelectorAll('[role=row]')].find(e => e.getAttribute('aria-rowindex') === String(r + 2) && e.querySelector('[role=gridcell]'))
    const rows = [...document.querySelectorAll(`[role=row][aria-rowindex="${r + 2}"]`)]
    const cells = rows.flatMap(rw => [...rw.querySelectorAll('[role=gridcell]')])
    const ci = g.getColIndex(col) + 1 + 1 // 行番号の列が 1
    const cell = cells.find(c => c.getAttribute('aria-colindex') === String(ci))
    return cell ? { text: cell.textContent, html: cell.innerHTML.slice(0, 300), desc: cell.getAttribute('aria-description'), invalid: cell.getAttribute('aria-invalid') } : null
  }, { id, col })
  const setKind = async (id, label) => {
    await selectCell(page, id, 'kind')
    await k.press('Enter'); await page.waitForTimeout(200)
    const idx = ['文字','数値','選択','複数選択','日付','時刻','日時','オン / オフ'].indexOf(label)
    await k.press('Home')
    for (let i = 0; i < idx; i++) await k.press('ArrowDown')
    await k.press('Enter'); await page.waitForTimeout(200)
  }
  // number(45 の代わりに 12) → オン / オフ
  await setKind('S0002', 'オン / オフ')
  out.push(['S0002 number→checkbox', await rowById(page, 'S0002').then(r => ({ kind: r.kind, value: r.value })), await cellText('S0002', 'value')])
  // text → 複数選択
  await setKind('S0001', '複数選択')
  out.push(['S0001 text→multi', await rowById(page, 'S0001').then(r => ({ kind: r.kind, value: r.value })), await cellText('S0001', 'value')])
  // multi → 文字
  await setKind('S0004', '文字')
  out.push(['S0004 multi→text', await rowById(page, 'S0004').then(r => ({ kind: r.kind, value: r.value })), await cellText('S0004', 'value')])
  // datetime → time
  await setKind('S0007', '時刻')
  out.push(['S0007 datetime→time', await rowById(page, 'S0007').then(r => ({ kind: r.kind, value: r.value })), await cellText('S0007', 'value')])
  // checkbox → date
  await setKind('S0008', '日付')
  out.push(['S0008 checkbox→date', await rowById(page, 'S0008').then(r => ({ kind: r.kind, value: r.value })), await cellText('S0008', 'value')])
  // select → number
  await setKind('S0003', '数値')
  out.push(['S0003 select→number', await rowById(page, 'S0003').then(r => ({ kind: r.kind, value: r.value })), await cellText('S0003', 'value')])
  await shot(page, '09-kind-changed')
  for (const o of out) console.log(JSON.stringify(o))
  // 古い値のまま開いて何もせず確定 → 書くか
  const openAndEnter = async (id, label) => {
    await selectCell(page, id, 'value')
    const before = (await rowById(page, id)).value
    await k.press('Enter'); await page.waitForTimeout(250)
    const d = await dumpEditor(page)
    await shot(page, `10-old-value-${id}`)
    await k.press('Enter'); await page.waitForTimeout(200)
    const after = (await rowById(page, id)).value
    console.log(`open+Enter ${id} ${label}: editor=${d.active?.class}|${d.active?.value} popups=${JSON.stringify(d.popups.map(p=>p.text.slice(0,40)))} before=${JSON.stringify(before)} after=${JSON.stringify(after)}`)
  }
  await openAndEnter('S0001', 'multi(古い値は文字)')
  await openAndEnter('S0004', 'text(古い値は配列)')
  await openAndEnter('S0007', 'time(古い値は日時)')
  await openAndEnter('S0008', 'date(古い値は真偽)')
  await openAndEnter('S0003', 'number(古い値は文字 dark)')
  // checkbox の行の Space(古い値 12)
  await selectCell(page, 'S0002', 'value'); await k.press('Space'); await page.waitForTimeout(150)
  console.log('S0002 Space →', JSON.stringify((await rowById(page, 'S0002')).value))
  // 元に戻す
  await k.press('Control+z'); await page.waitForTimeout(150)
  console.log('undo1 S0002 →', JSON.stringify(await rowById(page, 'S0002').then(r => ({ kind: r.kind, value: r.value }))))
  console.log(JSON.stringify(await page.evaluate(() => window.__grid.current.getInvalidCells())))
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
