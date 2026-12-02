// 1.9.0(末尾の空の行の書き方)で同じ操作をしたとき
const { setup } = require('./lib.cjs')
;(async () => {
  const t = await setup({ label: 'v190-compare' })
  const { page, wait, key, step, go, ev, clickCell, clickSel, logs } = t
  t.info = {}
  const st = () => ev(() => ({ len: window.__e6.app.ordersRows().length, msg: document.querySelector('[data-testid="message"]')?.textContent, last2: window.__e6.app.ordersRows().slice(-2).map((r) => `${r.id}:${r.orderNo}:${r.qty}`) }))
  for (const mode of ['editing', 'tab']) {
    step(`空の行に打って保存 (${mode})`)
    await go('orders', 'orders')
    const blank = await ev(() => window.__e6.app.ordersRows().at(-1).id)
    await clickCell('orders', blank, 'qty')
    await page.keyboard.type('5')
    if (mode === 'tab') await key('Tab')
    await clickSel('[data-testid="save"]')
    await wait(1500)
    t.info[`save-${mode}`] = { blank, ...(await st()), log: (await logs()).map((l) => l.name).join(' ') }
  }
  step('データの行の打ちかけのまま readOnly(プログラム)')
  await go('orders', 'orders')
  await clickCell('orders', 'o-2', 'note')
  await page.keyboard.type('typing')
  await ev(() => window.__e6.app.setReadOnly(true))
  await wait(300)
  t.info.ro = { note: await ev(() => window.__e6.app.ordersRows()[1].note), log: (await logs()).map((l) => l.name).join(' ') }
  step('前の編集 → 空の行に打つ(Tab)→ Ctrl+Z')
  await go('orders', 'orders')
  await clickCell('orders', 'o-1', 'qty')
  await page.keyboard.type('41')
  await key('Enter')
  const blank = await ev(() => window.__e6.app.ordersRows().at(-1).id)
  await clickCell('orders', blank, 'qty')
  await page.keyboard.type('42')
  await key('Tab')
  await key('Control+z')
  t.info.undo = { o1: await ev(() => window.__e6.app.ordersRows()[0].qty), last2: (await st()).last2 }
  await key('Control+y')
  t.info.redo = { o1: await ev(() => window.__e6.app.ordersRows()[0].qty), last2: (await st()).last2 }
  await t.finish({ info: t.info })
})().catch((e) => { console.error('SCRIPT ERROR', e); process.exit(1) })
