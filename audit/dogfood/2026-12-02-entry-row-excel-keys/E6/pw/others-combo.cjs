// 売上(rowGroup)/ 見積(labelRow)/ 在庫(SSRM)× 入力行 / Excel のキー
const { setup } = require('./lib.cjs')
const label = process.argv[2] || 'others-dev'
const base = process.argv[3] || 'http://localhost:5646/'
;(async () => {
  const t = await setup({ label, base })
  const { page, wait, key, step, go, ev, newRowCellSel, clickCell, clickSel, shot, logs, consoleMsgs } = t
  t.info = {}
  // ---------- 売上 ----------
  step('G1 行のグループ化: 入力行を出さない')
  await go('group', 'group')
  t.info.G1 = { newRow: await ev(() => !!document.querySelector('.ssg-body-row--new')), focusNewRow: await ev(() => window.__e6.grids.group.focusNewRow()) }
  await shot('G1-group')
  step('G2 グループの最初の葉で Ctrl+D(上はグループ行)')
  // 最初のグループの最初の葉を探す
  const firstLeaf = await ev(() => {
    const rows = [...document.querySelectorAll('.ssg-body-row[data-row-key]')].map((r) => r.getAttribute('data-row-key'))
    return rows.filter((k) => /^s-/.test(k)).slice(0, 3)
  })
  t.info.G2leaves = firstLeaf
  const rowsNow = () => ev(() => window.__e6.app.groupRows())
  if (firstLeaf[0]) {
    const before = (await rowsNow()).find((r) => r.id === firstLeaf[0])
    await clickCell('group', firstLeaf[0], 'product')
    await key('Control+d')
    const after = (await rowsNow()).find((r) => r.id === firstLeaf[0])
    t.info.G2 = { before: before.product, after: after.product, log: (await logs()).map((l) => l.name) }
    // 何の行の値を写したか
    t.info.G2view = await ev((k) => { const g = window.__e6.grids.group; const vi = g.getViewRowIndex(k); return { vi } }, firstLeaf[0])
  }
  step('G3 範囲(グループ行をまたぐ)の Ctrl+D')
  {
    const keys = await ev(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].map((r) => r.getAttribute('data-row-key')).slice(0, 12))
    t.info.G3keys = keys
    const leafKeys = keys.filter((k) => k && /^s-/.test(k))
    const firstGroupEnd = keys.findIndex((k, i) => i > 2 && k && !/^s-/.test(k))
    t.info.G3firstGroupEnd = firstGroupEnd
  }
  await shot('G3-before')

  // ---------- 見積 ----------
  step('L1 ラベル行と入力行・合計行')
  await go('label', 'label')
  await ev(() => window.__e6.grids.label.scrollToBottom())
  await wait(300)
  t.info.L1 = await ev(() => {
    const nr = document.querySelector('.ssg-body-row--new')?.getBoundingClientRect()
    const total = document.querySelector('[class*="total-row"]')?.getBoundingClientRect()
    const sticky = [...document.querySelectorAll('[class*="label-row"]')].map((e) => ({ cls: e.className.slice(0, 80), top: Math.round(e.getBoundingClientRect().top), text: e.innerText.slice(0, 20) })).slice(0, 6)
    return { nrTop: nr && Math.round(nr.top), nrBottom: nr && Math.round(nr.bottom), totalTop: total && Math.round(total.top), sticky }
  })
  await shot('L1-bottom')
  step('L2 入力行で足す → 最後の節に入る')
  await clickSel(newRowCellSel('code'))
  await page.keyboard.type('E-013')
  await key('Tab')
  await page.keyboard.press('F2')
  await page.keyboard.type('設備工事 追加')
  await key('Tab')
  await page.keyboard.type('2')
  await key('Enter')
  await wait(300)
  t.info.L2 = { last: await ev(() => window.__e6.app.labelRows().at(-1)), changes: await ev(() => { const c = window.__e6.grids.label.getChanges(); return { added: c.addedCount } }), total: await ev(() => document.querySelector('[class*="total-row"]')?.innerText.replace(/\s+/g, ' ')) }
  await shot('L2-added')
  step('L3 ラベル行の次の行で Ctrl+D')
  await clickCell('label', 'q-2-1', 'name')
  const q112 = await ev(() => window.__e6.app.labelRows().find((r) => r.id === 'q-1-12').name)
  await key('Control+d')
  t.info.L3 = { q112, q21: await ev(() => window.__e6.app.labelRows().find((r) => r.id === 'q-2-1').name), label2: await ev(() => window.__e6.app.labelRows().find((r) => r.id === 'label-2').name) }
  await key('Control+z')
  step('L4 ラベル行をまたぐ範囲の Ctrl+D')
  await clickCell('label', 'q-1-11', 'qty')
  await clickCell('label', 'q-2-2', 'qty', { shift: true })
  await key('Control+d')
  t.info.L4 = await ev(() => window.__e6.app.labelRows().filter((r) => ['q-1-11', 'q-1-12', 'label-2', 'q-2-1', 'q-2-2'].includes(r.id)).map((r) => `${r.id}:${r.qty}:${r.name}`))
  await key('Control+z')
  step('L5 Ctrl+Space → Delete(ラベル行の名前は?)')
  await clickCell('label', 'q-1-3', 'name')
  await key('Control+Space')
  t.info.L5sel = await ev(() => window.__e6.grids.label.getSelection())
  await key('Delete')
  t.info.L5 = await ev(() => window.__e6.app.labelRows().filter((r) => r.kind === 'label').map((r) => `${r.id}:${r.name}`))
  t.info.L5names = await ev(() => window.__e6.app.labelRows().filter((r) => r.kind !== 'label').slice(0, 3).map((r) => `${r.id}:${r.name}`))
  await key('Control+z')
  step('L6 ラベル行を含む切り取り → 入力行へ貼る')
  await clickCell('label', 'q-1-12', 'code')
  await clickCell('label', 'q-2-1', 'name', { shift: true })
  await key('Control+x')
  const clip = await ev(() => navigator.clipboard.readText())
  t.info.L6clip = clip
  await ev(() => window.__e6.grids.label.scrollToBottom())
  await wait(250)
  await clickSel(newRowCellSel('code'))
  await key('Control+v')
  await wait(300)
  t.info.L6 = { tail: await ev(() => window.__e6.app.labelRows().slice(-4).map((r) => `${r.id}:${r.kind ?? ''}:${r.code}:${r.name}`)), src: await ev(() => window.__e6.app.labelRows().filter((r) => ['q-1-12', 'label-2', 'q-2-1'].includes(r.id)).map((r) => `${r.id}:${r.code}:${r.name}`)) }
  await shot('L6-cut-label-into-new-row')

  // ---------- 在庫(SSRM) ----------
  step('S1 SSRM: 入力行なし・警告')
  await go('ssrm', 'ssrm')
  await wait(500)
  t.info.S1 = { newRow: await ev(() => !!document.querySelector('.ssg-body-row--new')), warnings: consoleMsgs.filter((m) => m.startsWith('S1')).map((m) => m.slice(0, 160)) }
  step('S2 SSRM: 3 行の Ctrl+D は updateRows 1 回')
  await clickCell('ssrm', 3, 'name')
  await clickCell('ssrm', 5, 'name', { shift: true })
  await key('Control+d')
  await wait(600)
  t.info.S2 = (await logs()).map((l) => `${l.name} ${JSON.stringify(l.data)}`)
  step('S3 SSRM: 切り取り → 貼り付け')
  await clickCell('ssrm', 10, 'qty')
  await key('Control+x')
  await clickCell('ssrm', 12, 'qty')
  await key('Control+v')
  await wait(600)
  t.info.S3 = (await logs()).map((l) => `${l.name} ${JSON.stringify(l.data)}`)
  t.info.S3cells = await ev(() => [10, 12].map((k) => document.querySelector(`.ssg-body-row[data-row-key="${k}"] [data-ssg-col-key="qty"]`)?.innerText))
  step('S4 SSRM: 切り取り → 貼り付けが失敗')
  await ev(() => { window.__e6.app.serverConfig.failSsrmWrite = true })
  await clickCell('ssrm', 20, 'qty')
  const q20 = await ev(() => document.querySelector('.ssg-body-row[data-row-key="20"] [data-ssg-col-key="qty"]')?.innerText)
  const q22 = await ev(() => document.querySelector('.ssg-body-row[data-row-key="22"] [data-ssg-col-key="qty"]')?.innerText)
  await key('Control+x')
  await clickCell('ssrm', 22, 'qty')
  await key('Control+v')
  await wait(900)
  t.info.S4 = { before: [q20, q22], after: await ev(() => [20, 22].map((k) => document.querySelector(`.ssg-body-row[data-row-key="${k}"] [data-ssg-col-key="qty"]`)?.innerText)), log: (await logs()).map((l) => `${l.name} ${JSON.stringify(l.data)}`) }
  await shot('S4-cut-fail')
  await ev(() => { window.__e6.app.serverConfig.failSsrmWrite = false })
  step('S5 SSRM: Ctrl+Enter 一括入力')
  await clickCell('ssrm', 30, 'status')
  await clickCell('ssrm', 33, 'status', { shift: true })
  await page.keyboard.press('Enter')
  await wait(200)
  t.info.S5editor = await ev(() => document.activeElement?.tagName + ':' + (document.activeElement?.getAttribute('role') ?? ''))
  await key('Escape')
  // 打ち始めは text 列で
  await clickCell('ssrm', 30, 'name')
  await clickCell('ssrm', 33, 'name', { shift: true })
  await page.keyboard.type('一括')
  await page.keyboard.press('Control+Enter')
  await wait(600)
  t.info.S5 = { log: (await logs()).map((l) => `${l.name} ${JSON.stringify(l.data)}`), names: await ev(() => [30, 31, 32, 33].map((k) => document.querySelector(`.ssg-body-row[data-row-key="${k}"] [data-ssg-col-key="name"]`)?.innerText)) }
  await t.finish({ info: t.info })
})().catch((e) => { console.error('SCRIPT ERROR', e); process.exit(1) })
