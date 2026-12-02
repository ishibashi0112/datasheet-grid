// 最小の表で: 下書きがあるまま Ctrl+Z / readOnly / フィルハンドル / Ctrl+D
const { setup } = require('./lib.cjs')
const label = process.argv[2] || 'min-dev'
const base = process.argv[3] || 'http://localhost:5646/'

;(async () => {
  const t = await setup({ label, base, scale: 2 })
  const { page, wait, key, step, go, ev, box, newRowCellSel, clickCell, clickSel, shot, logs } = t
  t.info = {}
  const st = () =>
    ev(() => ({
      state: document.querySelector('.ssg-body-row--new')?.getAttribute('data-ssg-new-row') ?? null,
      rows: window.__e6.app.minRows().map((r) => `${r.id}:${r.name}:${r.qty}`),
      active: window.__e6.grids.min.getActiveCell(),
      undo: [window.__e6.grids.min.canUndo(), window.__e6.grids.min.canRedo()],
      changes: (() => { try { const c = window.__e6.grids.min.getChanges(); return { cells: c.cellCount, added: c.addedCount, rows: c.rows.length } } catch (e) { return String(e) } })(),
    }))
  for (const q of ['tr=none', 'tr=true', 'tr=rows']) {
    // 1. 前の編集 → 入力行に下書き → Ctrl+Z → Ctrl+Y
    step(`undo ${q} 前の編集あり`)
    await go(`min?${q}`, 'min')
    await clickCell('min', 'a', 'qty')
    await page.keyboard.type('41')
    await key('Enter')
    await clickSel(newRowCellSel('qty'))
    await page.keyboard.type('42')
    await key('Tab')
    const s0 = await st()
    await key('Control+z')
    const s1 = await st()
    if (q === 'tr=none') await shot('undo-after-ctrlz')
    await key('Control+y')
    const s2 = await st()
    await key('Control+z')
    const s3 = await st()
    t.info[`${q} prior`] = { s0, s1, s2, s3, log: await logs() }
    // 2. 前の編集なし(履歴が空)
    step(`undo ${q} 履歴なし`)
    await go(`min?${q}`, 'min')
    await clickSel(newRowCellSel('qty'))
    await page.keyboard.type('42')
    await key('Tab')
    const n0 = await st()
    await key('Control+z')
    const n1 = await st()
    await key('Control+y')
    const n2 = await st()
    t.info[`${q} empty`] = { n0, n1, n2, log: await logs() }
    // 3. 下書きのままメニュー的な「元に戻す」= ハンドルの undo()
    step(`undo ${q} handle.undo()`)
    await go(`min?${q}`, 'min')
    await clickCell('min', 'a', 'qty')
    await page.keyboard.type('41')
    await key('Enter')
    await clickSel(newRowCellSel('qty'))
    await page.keyboard.type('42')
    await key('Tab')
    await ev(() => window.__e6.grids.min.undo())
    await wait(200)
    const h1 = await st()
    await ev(() => window.__e6.grids.min.redo())
    await wait(200)
    const h2 = await st()
    t.info[`${q} handle`] = { h1, h2, log: await logs() }
  }
  await t.finish({ info: t.info })
})().catch((e) => {
  console.error('SCRIPT ERROR', e)
  process.exit(1)
})
