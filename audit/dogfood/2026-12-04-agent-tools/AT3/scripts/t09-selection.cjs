const { open, shot, save } = require('./lib.cjs')
;(async () => {
  const { browser, page, consoleLog } = await open()
  const out = {}
  const ex = (name, input) => page.evaluate(([n, i]) => window.__at3.agentTools.execute(n, i), [name, input])
  const sum = (r) => r.ok ? { selection: r.selection, columns: r.columns, nRows: r.rows.length, first: r.rows.slice(0, 3), truncated: r.truncated, activeCell: r.activeCell } : r
  // 人が名前の列でフィルターしたときの状態の形を見て、社外秘メモに当てる
  await ex('tasks_set_view', { mode: 'replace', filters: [{ column: 'name', op: 'contains', value: '設計', values: null, to: null }], sort: null, search: null, hide: [], show: [] })
  const st = await page.evaluate(() => window.__at3.grid().getState().filters)
  out.filterShape = st
  const f = st.columnFilters.name
  await page.evaluate((fv) => window.__at3.grid().applyState({ filters: { globalText: '', columnFilters: { secretMemo: { ...fv, value: '値引き', text: '値引き' } } } }), f)
  await page.waitForTimeout(300)
  out.humanSecretFilterState = await page.evaluate(() => window.__at3.grid().getState().filters)
  const gv = await ex('tasks_get_view', {})
  out.getViewWithHumanSecretFilter = { view: gv.view, rowCounts: gv.rowCounts }
  await page.evaluate(() => window.__at3.grid().applyState({ filters: { globalText: '', columnFilters: {} } }))
  await page.getByRole('button', { name: 'すべて開く' }).click()
  await page.waitForTimeout(300)
  // 1) 列ごと: 列見出し「工数」を押す
  await page.locator('.ssg-header-cell, [role=columnheader]').filter({ hasText: '工数' }).first().click()
  await page.waitForTimeout(200)
  out.colSel = sum(await ex('tasks_read_selection', {}))
  out.colSelView = (await ex('tasks_get_view', {})).selection
  await shot(page, '09-col-select')
  // 2) 列ごと: 社外秘メモの見出し
  await page.locator('.ssg-header-cell, [role=columnheader]').filter({ hasText: '社外秘メモ' }).first().click()
  await page.waitForTimeout(200)
  out.secretColSel = sum(await ex('tasks_read_selection', {}))
  // 3) 行ごと: 行番号 3 を押す
  await page.locator('.ssg-row-header-cell').filter({ hasText: /^3$/ }).first().click()
  await page.waitForTimeout(200)
  out.rowSel = sum(await ex('tasks_read_selection', {}))
  await shot(page, '09-row-select')
  // 4) すべて: Ctrl+A
  await page.locator('.ssg-body-cell').filter({ hasText: '現状業務のヒアリング 1' }).first().click()
  await page.keyboard.press('Control+a')
  await page.waitForTimeout(200)
  out.allSel = sum(await ex('tasks_read_selection', {}))
  out.allSelView = (await ex('tasks_get_view', {})).selection
  // 5) 範囲: 作業名〜社外秘メモ 3 行(Shift+クリック)
  await page.locator('.ssg-body-cell').filter({ hasText: '現状業務のヒアリング 1' }).first().click()
  await page.locator('.ssg-body-cell').filter({ hasText: /^見積り単価/ }).first().click({ modifiers: ['Shift'] })
  await page.waitForTimeout(200)
  out.rangeSel = sum(await ex('tasks_read_selection', {}))
  await shot(page, '09-range-select')
  // 6) 閉じた親の行を選んだとき
  await page.getByRole('button', { name: 'すべて閉じる' }).click()
  await page.waitForTimeout(300)
  await page.locator('.ssg-row-header-cell').filter({ hasText: /^1$/ }).first().click()
  await page.locator('.ssg-row-header-cell').filter({ hasText: /^3$/ }).first().click({ modifiers: ['Shift'] })
  await page.waitForTimeout(200)
  out.collapsedRowsSel = sum(await ex('tasks_read_selection', {}))
  await shot(page, '09-collapsed-select')
  out.console = consoleLog.filter((l) => !l.includes('[vite]')).map((l) => l.slice(0, 300))
  save('t09-selection', out)
  console.log(JSON.stringify(out, null, 1))
  await browser.close()
})()
