const { chromium } = require('playwright')
;(async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 800, height: 500 }, deviceScaleFactor: 1 })
  const logs = []
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`))
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`))
  const ex = (n, i) => page.evaluate(([n, i]) => window.mini.tools.execute(n, i), [n, i])
  const out = {}
  // 再現 1: 見せない列(人事メモ)を search で探れる
  await page.goto('http://127.0.0.1:5683/repro/mini.html')
  await page.waitForSelector('.ssg-body-cell')
  out.r1_view = await ex('grid_set_view', { mode: 'replace', filters: [], sort: null, search: '解雇', hide: [], show: [] })
  out.r1_rows = await ex('grid_read_rows', { start: 0, count: 10, columns: null })
  await page.screenshot({ path: 'shots/10-mini-search.png' })
  // 再現 3: 文字でない値を文字・日付の列へ
  await ex('grid_set_view', { mode: 'replace', filters: [], sort: null, search: null, hide: [], show: [] })
  out.r3_set = await ex('grid_set_cells', { edits: [{ rowKey: 'a2', column: 'name', value: true }, { rowKey: 'b1', column: 'due', value: 20261205 }, { rowKey: 'b2', column: 'due', value: '来週' }] })
  await page.waitForTimeout(100)
  out.r3_rows = await page.evaluate(() => window.mini.rows().map((r) => ({ id: r.id, name: r.name, due: r.due })))
  // 再現 2: ツリーで閉じた親の中の行
  await page.goto('http://127.0.0.1:5683/repro/mini.html?tree')
  await page.waitForSelector('.ssg-body-cell')
  out.r2_counts = await page.evaluate(() => window.mini.grid().getRowCounts())
  out.r2_read = await ex('grid_read_rows', { start: 0, count: 10, columns: ['name'] })
  out.r2_goto_b1 = await ex('grid_go_to_row', { rowKey: 'b1', index: null, column: null })
  out.r2_goto_idx1 = await ex('grid_go_to_row', { rowKey: null, index: 1, column: null })
  out.r2_set_b1 = await ex('grid_set_cells', { edits: [{ rowKey: 'b1', column: 'name', value: '川口(更新)' }] })
  out.r2_reveal = await page.evaluate(() => { window.mini.grid().revealRow('b1'); return true })
  await page.waitForTimeout(100)
  out.r2_after_reveal_idx = await page.evaluate(() => window.mini.grid().getViewRowIndex('b1'))
  await page.screenshot({ path: 'shots/10-mini-tree.png' })
  out.logs = logs
  require('fs').writeFileSync('logs/t10-mini.json', JSON.stringify(out, null, 1))
  console.log(JSON.stringify(out, null, 1))
  await browser.close()
})()
