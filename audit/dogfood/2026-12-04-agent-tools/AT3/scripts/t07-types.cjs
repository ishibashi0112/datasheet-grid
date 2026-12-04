const { open, shot, save } = require('./lib.cjs')
;(async () => {
  const { browser, context, page, consoleLog } = await open()
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://127.0.0.1:5683' })
  const out = {}
  const ex = (name, input) => page.evaluate(([n, i]) => window.__at3.agentTools.execute(n, i), [name, input])
  const row = (k) => page.evaluate((key) => JSON.parse(JSON.stringify(window.__at3.rows().find((r) => r.id === key) ?? null)), k)
  await page.evaluate(() => window.__at3.setAskBeforeWrite(false))
  await page.getByRole('button', { name: 'すべて開く' }).click()
  await page.waitForTimeout(300)
  out.set = await ex('tasks_set_cells', { edits: [
    { rowKey: 'TK0050', column: 'name', value: 12 },
    { rowKey: 'TK0051', column: 'name', value: ['a', 'b'] },
    { rowKey: 'TK0052', column: 'startDate', value: 20261205 },
    { rowKey: 'TK0053', column: 'startDate', value: true },
    { rowKey: 'TK0054', column: 'hours', value: '' },
    { rowKey: 'TK0055', column: 'progress', value: true },
    { rowKey: 'TK0056', column: 'progress', value: 3 },
    { rowKey: 'TK0057', column: 'assignees', value: 5 },
    { rowKey: 'TK0058', column: 'assignees', value: true },
    { rowKey: 'TK0059', column: 'startDate', value: '2026年12月5日' },
    { rowKey: 'TK0060', column: 'startDate', value: 'あした' },
  ] })
  out.rows = {}
  for (const [k, col] of [['TK0050','name'],['TK0051','name'],['TK0052','startDate'],['TK0053','startDate'],['TK0054','hours'],['TK0055','progress'],['TK0056','progress'],['TK0057','assignees'],['TK0058','assignees'],['TK0059','startDate'],['TK0060','startDate']]) {
    const r = await row(k); out.rows[k] = { col, value: r[col], type: Array.isArray(r[col]) ? 'array' : typeof r[col] }
  }
  // 読み戻し(AI が読む文字)
  out.readBack = await ex('tasks_read_rows', { start: await page.evaluate(() => window.__at3.grid().getViewRowIndex('TK0050')), count: 11, columns: ['name', 'startDate', 'hours', 'progress', 'assignees'] })
  // 画面
  await ex('tasks_go_to_row', { rowKey: 'TK0055', index: null, column: 'name' })
  await page.waitForTimeout(300)
  out.shot = await shot(page, '07-types')
  out.invalid = await page.evaluate(() => window.__at3.grid().getInvalidCells?.())
  // 比較: 本物の貼り付けで日付の列へ '12/5' と '2026-13-40'
  await ex('tasks_go_to_row', { rowKey: 'TK0061', index: null, column: 'startDate' })
  await page.waitForTimeout(200)
  await page.evaluate(() => navigator.clipboard.writeText('12/5\n2026-13-40'))
  const ac = page.locator('.ssg-body-cell[aria-selected="true"], .ssg-body-cell--active').first()
  await page.evaluate(() => window.__at3.grid().focus())
  await page.keyboard.press('Control+v')
  await page.waitForTimeout(300)
  out.paste = { TK0061: (await row('TK0061')).startDate, TK0062: (await row('TK0062')).startDate }
  out.console = consoleLog.filter((l) => !l.includes('[vite]')).map((l) => l.slice(0, 300))
  save('t07-types', out)
  console.log(JSON.stringify(out, null, 1))
  await browser.close()
})()
