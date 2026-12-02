// 受注明細: 保存を待つ間(700ms)にセルを直す / 行を足す → prev.map の asSaved で何が残るか
const { setup } = require('./lib.cjs')
const label = process.argv[2] || 'orders-save-wait'
const base = process.argv[3] || 'http://localhost:5646/'
;(async () => {
  const t = await setup({ label, base })
  const { page, wait, key, step, go, ev, newRowCellSel, clickCell, clickSel, logs } = t
  t.info = {}
  const sum = () => ev(() => { const c = window.__e6.grids.orders.getChanges(); const e = window.__e6.app.expectedOrderChanges(); return { got: { added: (c.added ?? []).map((a) => a.rowKey), rows: c.rows.map((r) => `${r.rowKey}:${r.columnKeys}`) }, expected: { added: e.added.map((r) => r.id ?? r), updated: e.updated } } })
  step('cell during wait')
  await go('orders', 'orders')
  await clickCell('orders', 'o-2', 'qty')
  await page.keyboard.type('9')
  await key('Enter')
  await clickCell('orders', 'o-3', 'qty')
  const tSave = Date.now()
  await page.click('[data-testid="save"]')
  // すぐ直す(フォーカスをグリッドへ戻して打つ)
  await page.mouse.click(...(await (async () => { const b = await page.locator('.ssg-body-row[data-row-key="o-3"] [data-ssg-col-key="qty"]').first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2] })()))
  await page.keyboard.type('8')
  await page.keyboard.press('Enter')
  t.info.editedAfterMs = Date.now() - tSave
  await wait(1500)
  t.info.cell = { ...(await sum()), log: (await logs()).map((l) => l.name).join(' ') }
  await t.finish({ info: t.info })
})().catch((e) => { console.error('SCRIPT ERROR', e); process.exit(1) })
