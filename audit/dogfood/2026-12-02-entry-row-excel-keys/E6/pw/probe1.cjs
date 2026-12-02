// 受注明細: 気になった所を個別に確かめる
const { setup } = require('./lib.cjs')
const label = process.argv[2] || 'probe1'
const base = process.argv[3] || 'http://localhost:5646/'

;(async () => {
  const t = await setup({ label, base })
  const { page, wait, key, step, check, go, ev, box, newRowCellSel, clickCell, clickSel, shot, logs } = t
  t.info = {}
  const clickNew = async (col, opts) => {
    await ev(() => window.__e6.grids.orders.scrollToBottom())
    await wait(250)
    await clickSel(newRowCellSel(col), opts)
  }
  const st = () =>
    ev(() => ({
      state: document.querySelector('.ssg-body-row--new')?.getAttribute('data-ssg-new-row') ?? null,
      len: window.__e6.app.ordersRows().length,
      last: (({ id, qty, note, customer }) => ({ id, qty, note, customer }))(window.__e6.app.ordersRows().at(-1)),
      active: window.__e6.grids.orders.getActiveCell(),
      editor: !!document.querySelector('[role="group"][aria-label$="を編集"]'),
      undo: window.__e6.grids.orders.getUndoRedoState?.() ?? null,
    }))

  // ---- a. 入力行のフィルハンドル ----
  step('a 入力行のフィルハンドル')
  await go('orders', 'orders')
  await clickNew('qty')
  await page.keyboard.type('12')
  await key('Tab')
  await clickNew('qty')
  t.info.a0 = await st()
  const fh = await box('.ssg-fill-handle').catch(() => null)
  t.info.aHandle = fh
  if (fh) {
    await page.mouse.move(fh.x + fh.width / 2, fh.y + fh.height / 2)
    await page.mouse.down()
    for (let i = 1; i <= 8; i += 1) await page.mouse.move(fh.x + fh.width / 2, fh.y + fh.height / 2 - (36 * 3 * i) / 8)
    await shot('a-fill-up-from-new-row', { wait: 150 })
    await page.mouse.up()
    await wait(400)
    t.info.aUp = await st()
    t.info.aUpRows = await ev(() => window.__e6.app.ordersRows().slice(-4).map((r) => `${r.id}:${r.qty}`))
    await logs()
  }
  await key('Escape')
  await key('Escape')
  // データの行から入力行へ下へ引く
  await clickCell('orders', 'o-299', 'qty')
  await clickCell('orders', 'o-300', 'qty', { shift: true })
  const fh2 = await box('.ssg-fill-handle')
  await page.mouse.move(fh2.x + fh2.width / 2, fh2.y + fh2.height / 2)
  await page.mouse.down()
  for (let i = 1; i <= 8; i += 1) await page.mouse.move(fh2.x + fh2.width / 2, fh2.y + fh2.height / 2 + (36 * 2 * i) / 8)
  await shot('a-fill-down-into-new-row', { wait: 150 })
  await page.mouse.up()
  await wait(400)
  t.info.aDown = await st()
  t.info.aDownRows = await ev(() => window.__e6.app.ordersRows().slice(-3).map((r) => `${r.id}:${r.qty}`))

  // ---- c. 下書きのまま Ctrl+F ----
  step('c 下書きのまま Ctrl+F')
  await go('orders', 'orders')
  await clickNew('qty')
  await page.keyboard.type('77')
  await key('Tab')
  t.info.c0 = await st()
  await page.keyboard.press('Control+f')
  await wait(300)
  t.info.c1AfterCtrlF = await st()
  await page.keyboard.type('77')
  await wait(300)
  t.info.c2AfterType = { ...(await st()), bar: await ev(() => document.querySelector('.ssg-find-bar')?.innerText.replace(/\s+/g, ' ')) }
  await shot('c-find-with-draft')
  await key('Escape')
  t.info.c3AfterEsc = await st()

  // ---- d. 下書きのまま readOnly ----
  step('d 下書きのまま readOnly')
  await go('orders', 'orders')
  await clickNew('qty')
  await page.keyboard.type('31')
  await key('Tab')
  t.info.d0 = await st()
  await clickSel('[data-testid="readonly"]')
  await wait(300)
  t.info.d1On = await st()
  await shot('d-readonly-on')
  await clickSel('[data-testid="readonly"]')
  await wait(300)
  t.info.d2Off = await st()
  t.info.d2OffQtyText = await ev(() => document.querySelector('.ssg-body-row--new [data-ssg-col-key="qty"]')?.innerText ?? null)
  await shot('d-readonly-off')
  // エディタを開いたまま readOnly
  await clickNew('note')
  await page.keyboard.type('typing')
  await clickSel('[data-testid="readonly"]')
  await wait(300)
  t.info.d3OnWhileEditing = await st()
  await clickSel('[data-testid="readonly"]')
  await wait(300)
  t.info.d4Off = await st()

  // ---- h. 下書きがあるまま Ctrl+Z ----
  step('h 下書きのまま Ctrl+Z')
  await go('orders', 'orders')
  await clickCell('orders', 'o-1', 'qty')
  await page.keyboard.type('41')
  await key('Enter')
  await clickNew('qty')
  await page.keyboard.type('42')
  await key('Tab')
  t.info.h0 = await st()
  await key('Control+z')
  t.info.h1 = { ...(await st()), o1qty: await ev(() => window.__e6.app.ordersRows()[0].qty) }
  await shot('h-undo-with-draft')
  await key('Control+y')
  t.info.h2 = { ...(await st()), o1qty: await ev(() => window.__e6.app.ordersRows()[0].qty) }

  // ---- j. 検査(validate)と下書き ----
  step('j 検査と下書き')
  await go('orders', 'orders')
  await clickNew('qty')
  await page.keyboard.type('0')
  await key('Tab')
  t.info.j0 = { ...(await st()), invalid: await ev(() => window.__e6.grids.orders.getInvalidCells().length), mark: await ev(() => document.querySelectorAll('.ssg-body-row--new .ssg-body-cell--invalid').length) }
  await shot('j-invalid-draft')
  await key('Tab')
  await key('Tab')
  await key('Tab')
  await key('Tab')
  await key('Tab')
  await key('Tab')
  t.info.j1 = { ...(await st()), invalid: await ev(() => window.__e6.grids.orders.getInvalidCells().map((c) => `${c.rowKey}:${c.columnKey}`)) }

  // ---- e. 1 セルの切り取りの点線(拡大) ----
  step('e 1 セルの切り取りの見た目')
  await go('orders', 'orders')
  await clickCell('orders', 'o-3', 'note')
  await key('Control+x')
  const b = await box('.ssg-body-row[data-row-key="o-3"] [data-ssg-col-key="note"]')
  await shot('e-cut-single', { clip: { x: b.x - 20, y: b.y - 20, width: b.width + 40, height: b.height + 40 } })
  await key('ArrowDown')
  await shot('e-cut-single-moved', { clip: { x: b.x - 20, y: b.y - 20, width: b.width + 40, height: b.height * 2 + 40 } })
  await key('Escape')
  await clickCell('orders', 'o-3', 'note')
  await key('Control+c')
  await shot('e-copy-single', { clip: { x: b.x - 20, y: b.y - 20, width: b.width + 40, height: b.height + 40 } })
  // 範囲の切り取り
  await key('Escape')
  await clickCell('orders', 'o-3', 'customer')
  await clickCell('orders', 'o-5', 'product', { shift: true })
  await key('Control+x')
  const b2 = await box('.ssg-body-row[data-row-key="o-3"] [data-ssg-col-key="customer"]')
  await shot('e-cut-range', { clip: { x: b2.x - 20, y: b2.y - 20, width: b2.width * 2 + 60, height: b2.height * 3 + 40 } })

  // ---- g. Escape の順番 ----
  step('g Escape の順番')
  await go('orders', 'orders')
  await clickNew('qty')
  await page.keyboard.type('55')
  await key('Tab')
  await page.keyboard.type('1000') // 単価を編集中
  t.info.g0 = await st()
  await key('Escape')
  t.info.g1 = await st()
  await key('Escape')
  t.info.g2 = await st()

  // ---- k. 1 行選択の Shift+Space → Ctrl+X → 別の行で Ctrl+V(行ごと移す) ----
  step('k 行ごと切り取り')
  await go('orders', 'orders')
  await clickCell('orders', 'o-6', 'customer')
  await key('Shift+Space')
  await key('Control+x')
  const before6 = await ev(() => window.__e6.app.ordersRows()[5])
  await clickCell('orders', 'o-8', 'customer')
  await key('Shift+Space')
  await key('Control+v')
  await wait(200)
  t.info.kRowMove = await ev(() => ({ o6: window.__e6.app.ordersRows()[5], o8: window.__e6.app.ordersRows()[7] }))
  t.info.kBefore6 = before6
  // 行ごと入力行へ
  await clickCell('orders', 'o-9', 'customer')
  await key('Shift+Space')
  await key('Control+x')
  await clickNew('customer')
  await key('Control+v')
  await wait(200)
  t.info.kRowToNew = await ev(() => ({ o9: window.__e6.app.ordersRows()[8], last: window.__e6.app.ordersRows().at(-1), len: window.__e6.app.ordersRows().length, ch: window.__e6.grids.orders.getChanges() }))

  await t.finish({ info: t.info })
})().catch((e) => {
  console.error('SCRIPT ERROR', e)
  process.exit(1)
})
