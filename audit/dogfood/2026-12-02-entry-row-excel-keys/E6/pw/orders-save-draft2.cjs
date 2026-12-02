// 受注明細: 下書きのまま「保存」を押す — どこで「追加」が消えるか
const { setup } = require('./lib.cjs')
const label = process.argv[2] || 'orders-save-draft2'
const base = process.argv[3] || 'http://localhost:5646/'
;(async () => {
  const t = await setup({ label, base })
  const { page, wait, key, step, go, ev, newRowCellSel, clickCell, clickSel, logs } = t
  t.info = {}
  const clickNew = async (col) => { await ev(() => window.__e6.grids.orders.scrollToBottom()); await wait(250); await clickSel(newRowCellSel(col)) }
  const hook = () => ev(() => {
    const g = window.__e6.grids.orders
    const sum = () => { const c = g.getChanges(); return `added=${(c.added ?? []).map((a) => a.rowKey).join(',')} rows=${c.rows.map((r) => r.rowKey).join(',')}` }
    window.__trace = []
    const ms = g.markChangesSaved.bind(g)
    g.markChangesSaved = (x) => { window.__trace.push('before mark ' + sum()); const r = ms(x); window.__trace.push('after mark ' + sum()); return r }
    const ap = g.applyRows.bind(g)
    g.applyRows = (x, o) => { window.__trace.push('before apply ' + sum()); const r = ap(x, o); window.__trace.push('after apply(sync) ' + sum()); setTimeout(() => window.__trace.push('after apply(+100ms) ' + sum()), 100); return r }
    const t0 = setInterval(() => { window.__trace.push('tick ' + sum()); }, 200)
    setTimeout(() => clearInterval(t0), 1400)
  })
  for (const variant of ['draft-then-save', 'enter-then-save']) {
    step(variant)
    await go('orders', 'orders')
    await clickCell('orders', 'o-2', 'qty')
    await page.keyboard.type('9')
    await key('Enter')
    await clickNew('qty')
    await page.keyboard.type('6')
    if (variant === 'draft-then-save') await key('Tab')
    else { await key('Enter'); await page.keyboard.press('Escape') }
    await hook()
    await clickSel('[data-testid="save"]')
    await wait(1600)
    t.info[variant] = { trace: await ev(() => window.__trace), log: (await logs()).map((l) => l.name), summary: await ev(() => document.querySelector('[data-testid="summary"]')?.textContent) }
  }
  await t.finish({ info: t.info })
})().catch((e) => { console.error('SCRIPT ERROR', e); process.exit(1) })
