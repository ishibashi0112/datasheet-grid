// 下書き → グリッドの外のボタン
const { setup } = require('./lib.cjs')
const label = process.argv[2] || 'min-focus'
const base = process.argv[3] || 'http://localhost:5646/'
;(async () => {
  const t = await setup({ label, base, scale: 1 })
  const { page, wait, key, step, go, ev, newRowCellSel, clickSel, logs } = t
  t.info = {}
  const st = () => ev(() => ({
    state: document.querySelector('.ssg-body-row--new')?.getAttribute('data-ssg-new-row') ?? null,
    rows: window.__e6.app.minRows().map((r) => `${r.id}:${r.qty}`),
  }))
  for (const [name, sel] of [['noop', '[data-testid="min-noop"]'], ['save', '[data-testid="min-save"]'], ['checkbox', '[data-testid="min-ro"]']]) {
    step(name)
    await go('min', 'min')
    await clickSel(newRowCellSel('qty'))
    await page.keyboard.type('31')
    await key('Tab')
    await clickSel(sel)
    await wait(800)
    t.info[name] = { ...(await st()), log: await logs() }
  }
  // 編集中(Tab を押さず)にボタン
  for (const [name, sel] of [['noop-editing', '[data-testid="min-noop"]'], ['save-editing', '[data-testid="min-save"]']]) {
    step(name)
    await go('min', 'min')
    await clickSel(newRowCellSel('qty'))
    await page.keyboard.type('31')
    await clickSel(sel)
    await wait(800)
    t.info[name] = { ...(await st()), log: await logs() }
  }
  // データの行の編集中に「保存」(比較)
  step('data-editing-save')
  await go('min', 'min')
  await page.locator('.ssg-body-row[data-row-key="b"] [data-ssg-col-key="qty"]').first().click()
  await page.keyboard.type('99')
  await clickSel('[data-testid="min-save"]')
  await wait(800)
  t.info['data-editing-save'] = { ...(await st()), log: await logs() }
  await t.finish({ info: t.info })
})().catch((e) => { console.error('SCRIPT ERROR', e); process.exit(1) })
