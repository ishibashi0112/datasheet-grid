// コピー・貼り付け・Delete・Ctrl+D・Ctrl+;・Ctrl+Enter を種類の違う行にまたがって
const { open, shot, selectCell, rowById } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open({ url: 'http://localhost:5654/?failEvery=0' })
  const k = page.keyboard
  const vals = (ids) => page.evaluate((ids) => ids.map(id => { const r = window.__rows().find(x => x.id === id); return `${id}(${r.kind})=${JSON.stringify(r.value)}` }), ids)
  const ids = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => `S${String(a + i).padStart(4, '0')}`)
  // 1) S0001..S0020 の値をコピー → クリップボード
  await selectCell(page, 'S0001', 'value')
  for (let i = 0; i < 19; i++) await k.press('Shift+ArrowDown')
  await k.press('Control+c'); await page.waitForTimeout(200)
  const clip = await page.evaluate(() => navigator.clipboard.readText())
  console.log('TSV:\n' + clip.split('\n').map((l, i) => `${i + 1}: ${JSON.stringify(l)}`).join('\n'))
  // 2) 同じ並びの S0021..S0040 へ貼る(往復)
  const before = await vals(ids(21, 40))
  await selectCell(page, 'S0021', 'value'); await k.press('Control+v'); await page.waitForTimeout(300)
  const after = await vals(ids(21, 40))
  const src = await vals(ids(1, 20))
  console.log('round trip:')
  for (let i = 0; i < 20; i++) console.log('  ', src[i].replace(/^S\d+/, ''), '→', after[i])
  // 3) 1 行ずらして S0042..S0061 へ(種類が合わない)
  await selectCell(page, 'S0042', 'value'); await k.press('Control+v'); await page.waitForTimeout(300)
  const shifted = await vals(ids(42, 61))
  console.log('shifted paste:')
  for (let i = 0; i < 20; i++) console.log('  ', src[i].replace(/^S\d+/, ''), '→', shifted[i])
  console.log('invalid:', JSON.stringify(await page.evaluate(() => window.__grid.current.getInvalidCells().filter(c => c.columnKey === 'value').map(c => c.rowKey + ':' + c.message))))
  // 4) Delete を S0061..S0080
  await selectCell(page, 'S0061', 'value')
  for (let i = 0; i < 19; i++) await k.press('Shift+ArrowDown')
  await k.press('Delete'); await page.waitForTimeout(200)
  console.log('Delete:', (await vals(ids(61, 80))).join(' | '))
  // 5) Ctrl+D: S0081(text) から S0082..S0088 へ
  await selectCell(page, 'S0081', 'value')
  for (let i = 0; i < 7; i++) await k.press('Shift+ArrowDown')
  await k.press('Control+d'); await page.waitForTimeout(200)
  console.log('Ctrl+D from text:', (await vals(ids(81, 88))).join(' | '))
  // Ctrl+D: S0104 (multi) から S0105..S0108
  await selectCell(page, 'S0104', 'value')
  for (let i = 0; i < 4; i++) await k.press('Shift+ArrowDown')
  await k.press('Control+d'); await page.waitForTimeout(200)
  console.log('Ctrl+D from multi:', (await vals(ids(104, 108))).join(' | '))
  // Ctrl+D: S0126 (time 1 行) → 上の行 S0125 (date) を写す
  await selectCell(page, 'S0126', 'value'); await k.press('Control+d'); await page.waitForTimeout(200)
  console.log('Ctrl+D 1 行(上は date):', (await vals(ids(125, 126))).join(' | '))
  // 6) Ctrl+; を種類ごとに
  const semi = []
  for (const id of ids(141, 160)) { await selectCell(page, id, 'value'); await k.press('Control+;'); await page.waitForTimeout(80) }
  console.log('Ctrl+; :', (await vals(ids(141, 160))).join(' | '))
  // 7) Ctrl+Enter 一括: S0165..S0167 (date,time,datetime) を選んで "12/24" を打つ
  await selectCell(page, 'S0165', 'value'); await k.press('Shift+ArrowDown'); await k.press('Shift+ArrowDown')
  await k.type('12/24'); await k.press('Control+Enter'); await page.waitForTimeout(250)
  console.log('Ctrl+Enter 12/24 :', (await vals(ids(165, 167))).join(' | '))
  // 一括: S0186..S0187 (time strict, datetime) に 9:30 を
  await selectCell(page, 'S0186', 'value'); await k.press('Shift+ArrowDown')
  await k.type('9:30'); await k.press('Control+Enter'); await page.waitForTimeout(250)
  console.log('Ctrl+Enter 9:30 :', (await vals(ids(186, 187))).join(' | '))
  // multi の一括: S0184(multi channel) S0189? -> S0184..S0185 は multi/date; 複数選択の行どうし S0204 と S0209(weekday) は離れているので、範囲 S0204..S0205
  await selectCell(page, 'S0204', 'value'); await k.press('Shift+ArrowDown')
  await k.press('Enter'); await page.waitForTimeout(200)
  await k.press('Home'); await k.press('Space'); await k.press('Control+Enter'); await page.waitForTimeout(250)
  console.log('multi Ctrl+Enter :', (await vals(ids(204, 205))).join(' | '))
  await shot(page, '12-clip')
  // 元に戻すを 1 回ずつ
  await k.press('Control+z'); await page.waitForTimeout(150)
  console.log('undo multi Ctrl+Enter :', (await vals(ids(204, 205))).join(' | '))
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
