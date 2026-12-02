// 部署(treeData)× 入力行 / Excel のキー / 行の追跡
const { setup } = require('./lib.cjs')
const label = process.argv[2] || 'tree-dev'
const base = process.argv[3] || 'http://localhost:5646/'
;(async () => {
  const t = await setup({ label, base })
  const { page, wait, key, step, check, go, ev, box, newRowCellSel, clickCell, clickSel, shot, logs } = t
  t.info = {}
  const clickNew = async (col) => { await ev(() => window.__e6.grids.tree.scrollToBottom()); await wait(250); await clickSel(newRowCellSel(col)) }
  const view = () => ev(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"], .ssg-body-row:not([data-pane])')].map((r) => `${r.getAttribute('data-row-key') ?? '(new)'}@${r.getAttribute('data-ssg-tree-level') ?? r.getAttribute('aria-level') ?? '-'}`))
  const ch = () => ev(() => { const c = window.__e6.grids.tree.getChanges(); return { added: (c.added ?? []).map((a) => `${a.rowKey}<${a.row.parentId}`), rows: c.rows.map((r) => `${r.rowKey}:${r.columnKeys}`) } })

  step('T1 入力行の見た目(親 null)')
  await go('tree', 'tree')
  await clickNew('name')
  await shot('T1-new-row-in-tree')
  t.info.T1 = await ev(() => {
    const r = document.querySelector('.ssg-body-row--new')
    return { level: r?.getAttribute('aria-level'), dataLevel: r?.getAttribute('data-ssg-tree-level'), toggle: !!r?.querySelector('.ssg-tree-toggle'), treeCell: !!r?.querySelector('.ssg-tree-cell'), text: r?.innerText.replace(/\s+/g, ' ') }
  })
  await page.keyboard.press('F2')
  await page.keyboard.type('品質保証部')
  await key('Enter')
  await wait(200)
  t.info.T1after = { rows: await ev(() => window.__e6.app.treeRows().slice(-1).map((r) => `${r.id}<${r.parentId}:${r.name}`)), ch: await ch() }
  const lastRow = await ev(() => { const k = window.__e6.app.treeRows().at(-1).id; const el = document.querySelector(`.ssg-body-row[data-row-key="${k}"]`); return { level: el?.getAttribute('aria-level'), vi: window.__e6.grids.tree.getViewRowIndex(k) } })
  t.info.T1level = lastRow
  check('親 null の行は 1 段目', lastRow.level === '1', lastRow)
  await shot('T1-after-add')

  step('T2 親を hq にした createRow')
  await go('tree?parent=hq', 'tree')
  await clickNew('name')
  await page.keyboard.press('F2')
  await page.keyboard.type('監査室')
  await key('Enter')
  await wait(250)
  {
    const k = await ev(() => window.__e6.app.treeRows().at(-1).id)
    t.info.T2 = await ev((k) => { const el = document.querySelector(`.ssg-body-row[data-row-key="${k}"]`); return { level: el?.getAttribute('aria-level'), vi: window.__e6.grids.tree.getViewRowIndex(k), active: window.__e6.grids.tree.getActiveCell(), newRowVisible: !!document.querySelector('.ssg-body-row--new') } }, k)
    t.info.T2ch = await ch()
  }
  await shot('T2-added-under-hq')

  step('T3 閉じた親の下へ足す(親 sales-1 を閉じておく)')
  await go('tree?parent=sales-1', 'tree')
  await ev(() => window.__e6.grids.tree.setTreeRowOpen('sales-1', false))
  await wait(200)
  await clickNew('name')
  await page.keyboard.press('F2')
  await page.keyboard.type('第4課')
  await key('Enter')
  await wait(300)
  {
    const k = await ev(() => window.__e6.app.treeRows().at(-1).id)
    t.info.T3 = await ev((k) => ({ row: !!document.querySelector(`.ssg-body-row[data-row-key="${k}"]`), vi: window.__e6.grids.tree.getViewRowIndex(k), active: window.__e6.grids.tree.getActiveCell(), dot: [...document.querySelectorAll('.ssg-body-row[data-row-key="sales-1"] [class*="unsaved"], .ssg-row-header-cell--unsaved')].map((e) => e.className).slice(0, 3), bar: document.querySelector('.ssg-bar--bottom')?.innerText.replace(/\s+/g, ' ') }), k)
    t.info.T3log = (await logs()).map((l) => l.name)
  }
  await shot('T3-added-under-closed-parent')

  step('T4 Ctrl+D(上の行が親 = 集計のセル)')
  await go('tree', 'tree')
  // sales-1-1 の人数: 上の行は sales-1(集計のセル)
  await clickCell('tree', 'sales-1-1', 'headcount')
  const before = await ev(() => window.__e6.app.treeRows().find((r) => r.id === 'sales-1-1').headcount)
  await key('Control+d')
  t.info.T4 = { before, after: await ev(() => window.__e6.app.treeRows().find((r) => r.id === 'sales-1-1').headcount), parentAgg: await ev(() => document.querySelector('.ssg-body-row[data-row-key="sales-1"] [data-ssg-col-key="headcount"]')?.innerText), log: (await logs()).map((l) => l.name) }
  // sales-1-2 の人数: 上は sales-1-1(葉)
  await clickCell('tree', 'sales-1-2', 'headcount')
  await key('Control+d')
  t.info.T4b = await ev(() => window.__e6.app.treeRows().filter((r) => r.id.startsWith('sales-1-')).map((r) => `${r.id}:${r.headcount}`))
  // 親(集計のセル)で Ctrl+D
  await clickCell('tree', 'sales-2', 'headcount')
  await key('Control+d')
  t.info.T4c = { log: (await logs()).map((l) => l.name), sales2: await ev(() => window.__e6.app.treeRows().find((r) => r.id === 'sales-2').headcount) }
  // 範囲 Ctrl+D: 親から子まで(sales-2 .. sales-2-3)の名前の列
  await clickCell('tree', 'sales-2', 'manager')
  await clickCell('tree', 'sales-2-3', 'manager', { shift: true })
  await key('Control+d')
  t.info.T4d = await ev(() => window.__e6.app.treeRows().filter((r) => r.id.startsWith('sales-2')).map((r) => `${r.id}:${r.manager}`))
  await key('Control+z')
  t.info.T4dUndo = await ev(() => window.__e6.app.treeRows().filter((r) => r.id.startsWith('sales-2')).map((r) => `${r.id}:${r.manager}`))

  step('T5 切り取り → 別の部署へ貼る / 入力行へ貼る')
  await go('tree', 'tree')
  await clickCell('tree', 'dev-1-3', 'name')
  await clickCell('tree', 'dev-1-3', 'budget', { shift: true })
  await key('Control+x')
  await clickNew('name')
  await key('Control+v')
  await wait(300)
  t.info.T5 = { src: await ev(() => window.__e6.app.treeRows().find((r) => r.id === 'dev-1-3')), last: await ev(() => window.__e6.app.treeRows().at(-1)), ch: await ch() }
  await shot('T5-cut-into-new-row')

  step('T6 並べ替えの間も入力行は最後 / 合計行の上')
  await go('tree', 'tree')
  await ev(() => window.__e6.grids.tree.applyState({ sort: [{ columnKey: 'budget', direction: 'desc' }] }))
  await wait(300)
  await ev(() => window.__e6.grids.tree.scrollToBottom())
  await wait(300)
  t.info.T6 = await ev(() => {
    const rows = [...document.querySelectorAll('.ssg-body-row')].filter((r) => r.getAttribute('data-pane') !== 'left')
    const nr = document.querySelector('.ssg-body-row--new')?.getBoundingClientRect()
    const total = document.querySelector('.ssg-total-row, [class*="total-row"]')?.getBoundingClientRect()
    return { newRowBottom: nr?.bottom, totalTop: total?.top, last: rows.at(-1)?.className }
  })
  await shot('T6-sorted-bottom')

  step('T7 絞り込み(部署名)と入力行')
  await go('tree?parent=hq', 'tree')
  await ev(() => window.__e6.grids.tree.applyState({ globalFilter: '営業' }))
  await wait(400)
  await clickNew('name')
  await page.keyboard.press('F2')
  await page.keyboard.type('品質保証部')
  await key('Enter')
  await wait(300)
  {
    const k = await ev(() => window.__e6.app.treeRows().at(-1).id)
    t.info.T7 = await ev((k) => ({ visible: !!document.querySelector(`.ssg-body-row[data-row-key="${k}"]`), vi: window.__e6.grids.tree.getViewRowIndex(k), bar: document.querySelector('.ssg-bar--bottom')?.innerText.replace(/\s+/g, ' ') }), k)
  }
  await shot('T7-filtered-add')
  t.info.consoleTail = t.consoleMsgs.slice(-5)
  await t.finish({ info: t.info })
})().catch((e) => { console.error('SCRIPT ERROR', e); process.exit(1) })
