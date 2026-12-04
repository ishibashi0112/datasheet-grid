const { open, shot, save } = require('./lib.cjs')
;(async () => {
  const { browser, page, consoleLog } = await open()
  const out = {}
  const ex = (name, input) => page.evaluate(([n, i]) => window.__at3.agentTools.execute(n, i), [name, input])
  const st = () => page.evaluate(() => { const g = window.__at3.grid(); return { active: g.getActiveCell() && { rowKey: g.getActiveCell().rowKey, columnKey: g.getActiveCell().columnKey }, idx153: g.getViewRowIndex('TK0153'), closed153parent: g.getState().closedTreeRows.includes('PJ02-3'), closedPJ02: g.getState().closedTreeRows.includes('PJ02') } })
  out.initial = await st()
  // 1) 初期(工程が閉じている)で go_to_row
  out.goto1 = await ex('tasks_go_to_row', { rowKey: 'TK0153', index: null, column: null })
  await page.waitForTimeout(300)
  out.after1 = await st()
  // 2) ハンドルの revealRow
  out.reveal = await page.evaluate(() => window.__at3.grid().revealRow('TK0160', { columnKey: 'name' }))
  await page.waitForTimeout(300)
  out.afterReveal = await page.evaluate(() => { const g = window.__at3.grid(); return { idx160: g.getViewRowIndex('TK0160'), active: g.getActiveCell() && g.getActiveCell().rowKey } })
  // 3) 親が開いた行で go_to_row
  out.goto3 = await ex('tasks_go_to_row', { rowKey: 'TK0161', index: null, column: 'hours' })
  await page.waitForTimeout(300)
  out.after3 = await page.evaluate(() => { const g = window.__at3.grid(); return { active: g.getActiveCell() && [g.getActiveCell().rowKey, g.getActiveCell().columnKey] } })
  // 4) 親(PJ05-2)だけ閉じて、その中の行(工程の中の作業)へ
  out.goto4 = await ex('tasks_go_to_row', { rowKey: 'TK0400', index: null, column: null })
  out.goto4parentClosed = await page.evaluate(() => window.__at3.grid().getState().closedTreeRows.filter((k) => k.startsWith('PJ09')))
  // 5) 行のキーの型(数の文字)/ 存在しないキー
  out.goto5 = await ex('tasks_go_to_row', { rowKey: 'NOPE', index: null, column: null })
  out.goto6 = await ex('tasks_go_to_row', { rowKey: null, index: 5, column: 'secretMemo' })
  out.goto7 = await ex('tasks_go_to_row', { rowKey: null, index: 99999, column: null })
  out.goto8 = await ex('tasks_go_to_row', { rowKey: 'PJ03', index: 3, column: null })
  out.goto9 = await ex('tasks_go_to_row', { rowKey: null, index: null, column: null })
  out.shot = await shot(page, '02-goto-min')
  out.console = consoleLog
  save('t02-goto-min', out)
  console.log(JSON.stringify(out, null, 1))
  await browser.close()
})()
