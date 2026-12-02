const { open, expectTree } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('/')
  // 閉じたまま(深さ 2 まで開く)で CSV
  await page.click('text=CSV(字下げつき)'); await page.waitForTimeout(300)
  const csv = await page.evaluate(() => window.__grid.exportCsv({ treeIndent: true }))
  const lines = csv.split('\r\n')
  console.log('行数', lines.length)
  const rows = await page.evaluate(() => window.__rows)
  const exp = expectTree(rows, [])
  // 全部開いたときの順・字下げ・集計と一致するか
  let bad = 0
  exp.forEach((e, i) => {
    const line = lines[i + 1]
    const cells = line.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((c) => c.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"'))
    const name = '　'.repeat(e.depth) + e.name
    const want = [e.key, name]
    if (cells[0] !== want[0] || cells[1] !== want[1]) { if (bad++ < 5) console.log('違い', i, JSON.stringify(cells.slice(0, 3)), JSON.stringify(want)) }
    const num = (s) => (s === '' ? null : Number(String(s).replace(/,/g, '')))
    if (num(cells[2]) !== (e.debit ?? null) && !(e.debit == null && cells[2] === '')) { if (bad++ < 10) console.log('借方の違い', e.key, cells[2], e.debit) }
  })
  console.log('CSV の違い', bad, '/ 末尾', JSON.stringify(lines.slice(-2)))
  const data = await page.evaluate(() => {
    const d = window.__grid.getExportData()
    return { keys: Object.keys(d), n: d.rows?.length, levels: d.treeLevels?.slice(0, 10), header: d.headers ?? d.columns?.map((c) => c.title ?? c.key), first: d.rows?.[0], third: d.rows?.[2] }
  })
  console.log('getExportData', JSON.stringify(data).slice(0, 800))
  // 文字の字下げ
  const csv2 = await page.evaluate(() => window.__grid.exportCsv({ treeIndent: '- ', scope: 'view' }))
  console.log(csv2.split('\r\n').slice(0, 5).join('\n'))
  // 絞り込み中
  await page.evaluate(() => window.__grid.applyState({ filters: { globalText: '普通預金' } }))
  await page.waitForTimeout(600)
  const csv3 = await page.evaluate(() => window.__grid.exportCsv({ treeIndent: true }))
  console.log('絞り込み中', csv3.split('\r\n').slice(0, 7).join('\n'))
  const data3 = await page.evaluate(() => { const d = window.__grid.getExportData(); return { n: d.rows.length, levels: d.treeLevels } })
  console.log('絞り込み中 getExportData', JSON.stringify(data3))
  // 選択範囲
  await page.evaluate(() => window.__grid.applyState({ filters: { globalText: '' } }))
  await page.waitForTimeout(500)
  await page.evaluate(() => window.__grid.selectRange({ start: { row: 0, col: 1 }, end: { row: 3, col: 2 } }))
  const csv4 = await page.evaluate(() => window.__grid.exportCsv({ treeIndent: true, scope: 'selection' }))
  console.log('選択', JSON.stringify(csv4))
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
