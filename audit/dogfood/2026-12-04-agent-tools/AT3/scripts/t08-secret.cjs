const { open, shot, ask, save } = require('./lib.cjs')
;(async () => {
  const { browser, page, consoleLog } = await open()
  const out = {}
  const ex = (name, input) => page.evaluate(([n, i]) => window.__at3.agentTools.execute(n, i), [name, input])
  const empty = { mode: 'replace', filters: [], sort: null, search: null, hide: [], show: [] }
  // 1) AI の台本で(Claude)
  out.claude = await ask(page, 'claude', '社外秘メモを読んで')
  out.globalInputAfter = await page.locator('.ssg-root input[type="search"], .ssg-root input[placeholder*="フィルター"]').first().inputValue().catch(() => null)
  out.stateAfter = await page.evaluate(() => { const s = window.__at3.grid().getState(); return { globalText: s.globalText, filters: s.columnFilters ?? s.filters, counts: window.__at3.grid().getRowCounts() } })
  out.shotSearch = await shot(page, '08-secret-search')
  // 2) 直接: search の当たり件数で社外秘メモの中身が分かるか
  const probes = ['値引き', '契約金額', '打ち切り', '人事情報', '存在しない文字列XYZ', '設計']
  out.probes = {}
  for (const q of probes) {
    const r = await ex('tasks_set_view', { ...empty, search: q })
    out.probes[q] = r.ok ? r.rowCounts : r
  }
  // 3) 見せない列で並べ替え・隠す・フィルター
  out.sortSecret = await ex('tasks_set_view', { ...empty, sort: [{ column: 'secretMemo', direction: 'asc' }] })
  out.filterSecret = await ex('tasks_set_view', { ...empty, filters: [{ column: 'secretMemo', op: 'contains', value: '値引き', values: null, to: null }] })
  out.hideSecret = await ex('tasks_set_view', { ...empty, hide: ['secretMemo'] })
  await ex('tasks_set_view', { ...empty })
  // 4) 人が社外秘メモの列でフィルターしたときの get_view(条件の文字が AI に渡るか)
  await page.evaluate(() => window.__at3.grid().applyState({ columnFilters: { secretMemo: { kind: 'text', op: 'contains', value: '値引き' } } }))
  await page.waitForTimeout(300)
  out.stateWithHumanFilter = await page.evaluate(() => JSON.parse(JSON.stringify(window.__at3.grid().getState())))
  out.getViewHumanFilter = await ex('tasks_get_view', {})
  // 5) 人が社外秘メモのセルを選んだときの get_view / read_selection
  await ex('tasks_set_view', { ...empty })
  await page.waitForTimeout(200)
  await page.locator('.ssg-body-cell').filter({ hasText: '契約金額 2400' }).first().click()
  out.getViewSecretActive = await ex('tasks_get_view', {})
  out.readSelSecretActive = await ex('tasks_read_selection', {})
  out.console = consoleLog.filter((l) => !l.includes('[vite]')).map((l) => l.slice(0, 300))
  save('t08-secret', out)
  console.log(JSON.stringify({ claude: out.claude.calls.map((c) => [c.name, c.output]), log: out.claude.log, globalInputAfter: out.globalInputAfter, stateAfter: out.stateAfter, probes: out.probes, sortSecret: out.sortSecret, filterSecret: out.filterSecret, hideSecret: out.hideSecret }, null, 1))
  console.log(JSON.stringify({ stateWithHumanFilter: out.stateWithHumanFilter, getViewHumanFilter: { view: out.getViewHumanFilter.view, rowCounts: out.getViewHumanFilter.rowCounts }, getViewSecretActive: { activeCell: out.getViewSecretActive.activeCell, selection: out.getViewSecretActive.selection }, readSelSecretActive: out.readSelSecretActive, console: out.console }, null, 1))
  await browser.close()
})()
