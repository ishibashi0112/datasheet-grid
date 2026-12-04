const { open, shot, ask, save } = require('./lib.cjs')
;(async () => {
  const { browser, page, consoleLog } = await open()
  const out = {}
  const ex = (name, input) => page.evaluate(([n, i]) => window.__at3.agentTools.execute(n, i), [name, input])
  const row = (k) => page.evaluate((key) => JSON.parse(JSON.stringify(window.__at3.rows().find((r) => r.id === key) ?? null)), k)
  const changes = () => page.evaluate(() => { const c = window.__at3.grid().getChanges(); return { rowCount: c.rowCount, cellCount: c.cellCount, rows: c.rows.map((r) => [r.rowKey, r.columnKeys]), added: c.added?.map((a) => ({ k: a.rowKey, name: a.row.name, hours: a.row.hours, parentId: a.row.parentId })), removed: c.removedCount } })
  await page.evaluate(() => window.__at3.setAskBeforeWrite(false))
  await page.getByRole('button', { name: 'すべて開く' }).click()
  await page.waitForTimeout(300)
  // 選んだ行の工程の下に足す: TK0005 を選ぶ
  await page.locator('.ssg-body-cell').filter({ hasText: '関係部署との合意 5' }).first().click()
  // 入力行へ
  await page.getByRole('button', { name: '作業を追加' }).click()
  await page.waitForTimeout(300)
  await page.keyboard.type('新しい作業A')
  await page.keyboard.press('Tab') // エディタを確定(下書きのまま右へ)
  await page.waitForTimeout(200)
  out.rowsLen0 = await page.evaluate(() => window.__at3.rows().length)
  out.draftRowMark = await page.evaluate(() => document.querySelector('[data-ssg-new-row]')?.getAttribute('data-ssg-new-row'))
  out.shotDraft = await shot(page, '11-draft')
  // AI が今の見え方を読む
  const gv = await ex('tasks_get_view', {})
  out.getView = { rowCounts: gv.rowCounts, activeCell: gv.activeCell, selection: gv.selection }
  const lastIdx = await page.evaluate(() => { const g = window.__at3.grid(); let n = 0; while (g.getRowKey(n) !== null) n++; return n })
  out.lastVisibleIdx = lastIdx
  out.getRowKeyDraft = await page.evaluate((i) => window.__at3.grid().getRowKey(i), lastIdx)
  out.readLast = await ex('tasks_read_rows', { start: 1998, count: 5, columns: ['name', 'hours'] })
  out.gotoDraft = await ex('tasks_go_to_row', { rowKey: 'NEW001', index: null, column: null })
  out.gotoDraftIdx = await ex('tasks_go_to_row', { rowKey: null, index: 2000, column: null })
  // 下書きがあるまま、AI が別の行に書く
  out.writeOther = await ex('tasks_set_cells', { edits: [{ rowKey: 'TK0006', column: 'hours', value: 99 }] })
  await page.waitForTimeout(200)
  out.rowsLen1 = await page.evaluate(() => window.__at3.rows().length)
  out.draftMarkAfter = await page.evaluate(() => document.querySelector('[data-ssg-new-row]')?.getAttribute('data-ssg-new-row'))
  out.draftText = await page.evaluate(() => document.querySelector('[data-ssg-new-row]')?.textContent?.slice(0, 80))
  out.changesAfterOther = await changes()
  // 下書きの行に AI が書く
  out.writeDraft = await ex('tasks_set_cells', { edits: [{ rowKey: 'NEW001', column: 'hours', value: 8 }] })
  out.shotAfter = await shot(page, '11-after-ai')
  // 行にする
  out.commit = await page.evaluate(() => window.__at3.grid().commitNewRow())
  await page.waitForTimeout(200)
  out.newRow = await row('NEW001')
  out.changesAfterCommit = await changes()
  // 足した行に AI が書く
  out.writeAdded = await ex('tasks_set_cells', { edits: [{ rowKey: 'NEW001', column: 'hours', value: 8 }, { rowKey: 'NEW001', column: 'assignees', value: ['佐藤 花子'] }] })
  await page.waitForTimeout(200)
  out.newRow2 = await row('NEW001')
  out.changesAfterAddedWrite = await changes()
  // 保存
  await page.getByRole('button', { name: '保存' }).click()
  await page.waitForTimeout(500)
  out.saveLog = await page.locator('[data-testid=save-log]').innerText()
  out.changesAfterSave = await changes()
  out.console = consoleLog.filter((l) => !l.includes('[vite]')).map((l) => l.slice(0, 200))
  save('t11-newrow', out)
  console.log(JSON.stringify(out, null, 1))
  await browser.close()
})()
