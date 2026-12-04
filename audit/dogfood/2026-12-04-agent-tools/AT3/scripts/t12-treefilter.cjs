const { open, shot, save } = require('./lib.cjs')
;(async () => {
  const { browser, page, consoleLog } = await open()
  const out = {}
  const ex = (name, input) => page.evaluate(([n, i]) => window.__at3.agentTools.execute(n, i), [name, input])
  const empty = { mode: 'replace', filters: [], sort: null, search: null, hide: [], show: [] }
  // 1) 進みが「レビュー中」+ 担当に鈴木 一郎
  out.view1 = await ex('tasks_set_view', { ...empty, filters: [
    { column: 'progress', op: 'in', value: null, values: ['review'], to: null },
    { column: 'assignees', op: 'in', value: null, values: ['u02'], to: null },
  ] })
  out.read1 = await ex('tasks_read_rows', { start: 0, count: 12, columns: ['name', 'assignees', 'progress', 'hours'] })
  out.visible1 = await page.evaluate(() => { const g = window.__at3.grid(); const keys = []; for (let i = 0; i < 12; i++) keys.push(g.getRowKey(i)); return keys })
  out.unmatchedClasses = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row--tree-unmatched')].length)
  out.shot1 = await shot(page, '12-tree-filter')
  // 2) 並べ替え(工数の多い順)
  out.view2 = await ex('tasks_set_view', { ...empty, sort: [{ column: 'hours', direction: 'desc' }] })
  out.read2 = await ex('tasks_read_rows', { start: 0, count: 6, columns: ['name', 'hours'] })
  out.goto2 = await ex('tasks_go_to_row', { rowKey: null, index: 3, column: null })
  // 3) 名前で検索(set_view の search)と find の違い
  out.view3 = await ex('tasks_set_view', { ...empty, search: 'API設計' })
  out.read3 = await ex('tasks_read_rows', { start: 0, count: 6, columns: ['name'] })
  out.view3get = (await ex('tasks_get_view', {})).view
  out.console = consoleLog.filter((l) => !l.includes('[vite]')).map((l) => l.slice(0, 300))
  save('t12-treefilter', out)
  console.log(JSON.stringify(out, null, 1).slice(0, 9000))
  await browser.close()
})()
