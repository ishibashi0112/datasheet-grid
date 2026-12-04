const { open, shot, save } = require('./lib.cjs')
;(async () => {
  const { browser, page, consoleLog } = await open()
  const out = {}
  const ex = (name, input) => page.evaluate(([n, i]) => window.__at3.agentTools.execute(n, i), [name, input])
  const row = (k) => page.evaluate((key) => JSON.parse(JSON.stringify(window.__at3.rows().find((r) => r.id === key) ?? null)), k)
  const rc = () => page.evaluate(() => window.__at3.rowsChanges.length)
  await page.evaluate(() => window.__at3.setAskBeforeWrite(false))
  await page.getByRole('button', { name: 'すべて開く' }).click()
  await page.waitForTimeout(300)
  const rc0 = await rc()
  out.batch = await ex('tasks_set_cells', { edits: [
    { rowKey: 'TK0020', column: 'assignees', value: ['佐藤 花子', '存在しない人'] },
    { rowKey: 'TK0021', column: 'assignees', value: ['u03', 'u01'] },
    { rowKey: 'TK0022', column: 'assignees', value: '佐藤 花子、鈴木 一郎' },
    { rowKey: 'TK0023', column: 'assignees', value: [] },
    { rowKey: 'TK0024', column: 'assignees', value: null },
    { rowKey: 'TK0025', column: 'startDate', value: '2026/12/05' },
    { rowKey: 'TK0026', column: 'startDate', value: '12/5' },
    { rowKey: 'TK0027', column: 'startDate', value: '2026-13-40' },
    { rowKey: 'TK0028', column: 'hours', value: '-3' },
    { rowKey: 'TK0029', column: 'hours', value: '１,２００' },
    { rowKey: 'TK0030', column: 'hours', value: 'abc' },
    { rowKey: 'TK0031', column: 'progress', value: 'レビュー中' },
    { rowKey: 'TK0032', column: 'progress', value: '保留' },
    { rowKey: 'TK0033', column: 'secretMemo', value: 'AI が書いた' },
    { rowKey: 'TK0034', column: 'nope', value: 'x' },
    { rowKey: 123, column: 'name', value: 'x' },
    { rowKey: 'TK0035', column: 'name', value: '一回目' },
    { rowKey: 'TK0035', column: 'name', value: '二回目' },
    { rowKey: 'TK0036', column: 'hours', value: 7.5 },
    { rowKey: 'TK0037', column: 'name', value: true },
    { rowKey: 'TK0038', column: 'name', value: null },
  ] })
  await page.waitForTimeout(200)
  out.rowsChangesBatch = (await rc()) - rc0
  out.rows = {}
  for (const k of ['TK0020','TK0021','TK0022','TK0023','TK0024','TK0025','TK0026','TK0027','TK0028','TK0029','TK0030','TK0031','TK0032','TK0033','TK0035','TK0036','TK0037','TK0038']) {
    const r = await row(k); out.rows[k] = { assignees: r.assignees, startDate: r.startDate, hours: r.hours, progress: r.progress, name: r.name, secretMemo: r.secretMemo }
  }
  out.invalidCells = await page.evaluate(() => window.__at3.grid().getInvalidCells?.().length)
  out.shot = await shot(page, '06-setcells')
  // 1 回の Ctrl+Z で戻るか
  await page.locator('.ssg-body-cell').filter({ hasText: '課題の洗い出し 2' }).first().click()
  await page.keyboard.press('Control+z')
  await page.waitForTimeout(300)
  out.afterUndo = {}
  for (const k of ['TK0021','TK0029','TK0031','TK0035','TK0037','TK0038']) { const r = await row(k); out.afterUndo[k] = [r.assignees, r.hours, r.progress, r.name] }
  out.changesAfterUndo = await page.evaluate(() => window.__at3.grid().getChanges().cellCount)
  // 入力の誤り
  out.e_noEdits = await ex('tasks_set_cells', {})
  out.e_editsNotArray = await ex('tasks_set_cells', { edits: 'x' })
  out.e_empty = await ex('tasks_set_cells', { edits: [] })
  out.e_badJson = await ex('tasks_set_cells', '{"edits": [')
  out.e_unknownTool = await ex('tasks_delete_everything', {})
  out.e_string = await ex('tasks_set_cells', JSON.stringify({ edits: [{ rowKey: 'TK0040', column: 'name', value: 'JSON の文字で' }] }))
  out.e_extraField = await ex('tasks_set_cells', { edits: [{ rowKey: 'TK0041', column: 'name', value: '余計な欄', extra: 1 }], foo: 1 })
  const many = Array.from({ length: 501 }, (_, i) => ({ rowKey: `TK${String(i + 100).padStart(4, '0')}`, column: 'name', value: `多すぎ ${i}` }))
  out.e_tooMany = await ex('tasks_set_cells', { edits: many })
  // 閉じた親の中の行へ書く
  await page.getByRole('button', { name: 'すべて閉じる' }).click()
  await page.waitForTimeout(300)
  out.closedWrite = await ex('tasks_set_cells', { edits: [{ rowKey: 'TK0300', column: 'name', value: '閉じた中に書く' }] })
  out.tk300 = (await row('TK0300')).name
  out.closedRead = await ex('tasks_read_rows', { start: 0, count: 3, columns: ['name'] })
  out.console = consoleLog.filter((l) => !l.includes('[vite]')).map((l) => l.slice(0, 300))
  save('t06-setcells', out)
  console.log(JSON.stringify(out, null, 1))
  await browser.close()
})()
