// 下書きのまま Ctrl+Z で足された行が追跡に入るか
const { setup } = require('./lib.cjs')
const label = process.argv[2] || 'min-undo2'
const base = process.argv[3] || 'http://localhost:5646/'
;(async () => {
  const t = await setup({ label, base, scale: 2 })
  const { page, wait, key, step, go, ev, newRowCellSel, clickCell, clickSel, shot, logs } = t
  t.info = {}
  const full = () => ev(() => {
    const g = window.__e6.grids.min
    const c = g.getChanges()
    return {
      rows: window.__e6.app.minRows().map((r) => `${r.id}:${r.qty}`),
      changes: { cellCount: c.cellCount, rowKeys: c.rows.map((r) => r.rowKey ?? r.key ?? Object.keys(r)), added: (c.added ?? []).map((a) => a.rowKey ?? JSON.stringify(a).slice(0, 80)), addedCount: c.addedCount, removedCount: c.removedCount },
      addedMarks: [...document.querySelectorAll('.ssg-row-header-cell--added')].map((e) => e.closest('[data-row-key]')?.getAttribute('data-row-key') ?? e.textContent),
      unsavedCells: document.querySelectorAll('.ssg-body-cell--unsaved').length,
      bar: document.querySelector('.ssg-bar--bottom')?.innerText.replace(/\s+/g, ' ') ?? null,
    }
  })
  step('A 下書きのまま Ctrl+Z(rows 追跡)')
  await go('min?tr=rows', 'min')
  await clickCell('min', 'a', 'qty')
  await page.keyboard.type('41')
  await key('Enter')
  await clickSel(newRowCellSel('qty'))
  await page.keyboard.type('42')
  await key('Tab')
  t.info.A0 = await full()
  await key('Control+z')
  await wait(300)
  t.info.A1 = await full()
  await shot('A1-after-undo')
  // ふつうに足した行との比較
  step('B ふつうに Enter で足す(rows 追跡)')
  await go('min?tr=rows', 'min')
  await clickSel(newRowCellSel('qty'))
  await page.keyboard.type('42')
  await key('Enter')
  await wait(300)
  t.info.B1 = await full()
  // 下書きのまま別の行を押して足す(アクティブセルが出る)
  step('C 下書きのまま別の行を押す(rows 追跡)')
  await go('min?tr=rows', 'min')
  await clickSel(newRowCellSel('qty'))
  await page.keyboard.type('42')
  await key('Tab')
  await clickCell('min', 'a', 'qty')
  await wait(300)
  t.info.C1 = await full()
  // 前の編集があって、別の行を押して足す
  step('D 前の編集 → 下書き → 別の行を押す(rows 追跡)')
  await go('min?tr=rows', 'min')
  await clickCell('min', 'a', 'qty')
  await page.keyboard.type('41')
  await key('Enter')
  await clickSel(newRowCellSel('qty'))
  await page.keyboard.type('42')
  await key('Tab')
  await clickCell('min', 'b', 'qty')
  await wait(300)
  t.info.D1 = await full()
  await key('Control+z')
  await wait(300)
  t.info.D2 = await full()
  await key('Control+y')
  await wait(300)
  t.info.D3 = await full()
  t.info.log = await logs()
  await t.finish({ info: t.info })
})().catch((e) => { console.error('SCRIPT ERROR', e); process.exit(1) })
