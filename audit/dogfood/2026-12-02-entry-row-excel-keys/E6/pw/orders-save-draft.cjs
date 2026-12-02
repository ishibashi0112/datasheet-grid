// 受注明細: 下書きのまま「保存」を押す
const { setup } = require('./lib.cjs')
const label = process.argv[2] || 'orders-save-draft'
const base = process.argv[3] || 'http://localhost:5646/'
;(async () => {
  const t = await setup({ label, base })
  const { page, wait, key, step, go, ev, newRowCellSel, clickCell, clickSel, shot, logs } = t
  t.info = {}
  const clickNew = async (col) => { await ev(() => window.__e6.grids.orders.scrollToBottom()); await wait(250); await clickSel(newRowCellSel(col)) }
  const st = () => ev(() => ({
    state: document.querySelector('.ssg-body-row--new')?.getAttribute('data-ssg-new-row') ?? null,
    len: window.__e6.app.ordersRows().length,
    msg: document.querySelector('[data-testid="message"]')?.textContent,
    summary: document.querySelector('[data-testid="summary"]')?.textContent,
    server: window.__e6.app.serverOrders().length,
    expected: (() => { const e = window.__e6.app.expectedOrderChanges(); return { added: e.added.length, updated: e.updated.length, removed: e.removed.length } })(),
  }))
  step('1 下書きだけ(Tab で右へ)→ 保存')
  await go('orders', 'orders')
  await clickNew('qty')
  await page.keyboard.type('5')
  await key('Tab')
  await clickSel('[data-testid="save"]')
  await wait(1500)
  t.info.s1 = await st()
  t.info.s1log = (await logs()).map((l) => l.name)
  await shot('1-draft-then-save')
  step('2 セルを直す → 下書き → 保存')
  await go('orders', 'orders')
  await clickCell('orders', 'o-2', 'qty')
  await page.keyboard.type('9')
  await key('Enter')
  await clickNew('qty')
  await page.keyboard.type('6')
  await key('Tab')
  await clickSel('[data-testid="save"]')
  await wait(1500)
  t.info.s2 = await st()
  t.info.s2log = (await logs()).map((l) => (l.name === 'orders.save.changes' ? `${l.name} added=${l.data.added?.length} rows=${l.data.rows.length}` : l.name))
  step('3 入力行のエディタを開いたまま → 保存')
  await go('orders', 'orders')
  await clickNew('qty')
  await page.keyboard.type('7')
  await clickSel('[data-testid="save"]')
  await wait(1500)
  t.info.s3 = await st()
  t.info.s3log = (await logs()).map((l) => l.name)
  await t.finish({ info: t.info })
})().catch((e) => { console.error('SCRIPT ERROR', e); process.exit(1) })
