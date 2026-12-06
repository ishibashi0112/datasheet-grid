const { open, verifyView } = require('./lib.cjs')
const q = process.argv[2] || 'fail=0'
;(async () => {
  const { browser, page, logs } = await open(q)
  const out = (...a) => console.log(...a)
  const colX = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.ssg-header-cell[data-ssg-col-key]')].map((h) => { const r = h.getBoundingClientRect(); return [h.getAttribute('data-ssg-col-key'), r.x + r.width / 2] })))
  const hdrY = await page.evaluate(() => { const r = document.querySelector('.ssg-header-cell[data-ssg-col-key="staff"]').getBoundingClientRect(); return r.y + r.height / 2 })
  const rowYAt = (i) => page.evaluate((i) => { const g = window.__app.grid(); const k = g.getRowKey(i); const e = document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${k}"]`); const r = e.getBoundingClientRect(); return r.y + r.height / 2 }, i)
  const lastLog = () => page.evaluate(() => { const l = window.__rowsChangeLog; const e = l[l.length - 1]; return e ? e.changedIds : [] })
  // 担当の見出しを押して並べ替え
  const sortBy = async (key, dir) => { await page.hover(`.ssg-header-cell[data-ssg-col-key="${key}"]`); await page.click(`.ssg-header-cell[data-ssg-col-key="${key}"] .ssg-icon-btn`); await page.waitForTimeout(300); await page.click(`[role^="menuitem"]:has-text("${dir}")`); await page.waitForTimeout(700) }
  await sortBy(process.argv[3] || 'date', process.argv[4] || '昇順')
  out('sort state', await page.evaluate(() => JSON.stringify(window.__app.grid().getState().sort)))
  let v = await verifyView(page); out('verify after sort:', v.checked, v.nProblems, JSON.stringify(v.problems.slice(0, 3)))
  await page.screenshot({ path: 'shots/16-sorted.png' })
  // 並べ替えた後の結合(日付)を 押して 書く: view 行 3 の日付
  const target = await page.evaluate(() => {
    const g = window.__app.grid(); const rows = window.__app.rows(); const m = new Map(rows.map((r) => [r.id, r]))
    // view 行 0..30 の中で、日付が結合している所(前後が同じ店舗・同じ日)を探す
    for (let i = 1; i < 40; i++) { const a = m.get(g.getRowKey(i - 1)), b = m.get(g.getRowKey(i)); if (a.store === b.store && a.date === b.date) { let s = i - 1, e = i; while (s > 0) { const p = m.get(g.getRowKey(s - 1)); if (p.store === a.store && p.date === a.date) s--; else break } while (true) { const n = m.get(g.getRowKey(e + 1)); if (n && n.store === a.store && n.date === a.date) e++; else break } return { s, e, keys: Array.from({ length: e - s + 1 }, (_, k) => g.getRowKey(s + k)), date: a.date } } }
    return null
  })
  out('merge after sort (by my calc):', JSON.stringify(target))
  if (target) {
    await page.mouse.click(colX.date, await rowYAt(target.e)); await page.waitForTimeout(150)
    out('  active', await page.evaluate(() => { const g = window.__app.grid(); const a = g.getActiveCell(); return g.getRowKey(a.row) }))
    await page.keyboard.type('2027/01/05'); await page.keyboard.press('Enter'); await page.waitForTimeout(400)
    const ids = await lastLog()
    out('  wrote rows:', JSON.stringify(ids), ' expected:', JSON.stringify(target.keys), ids.length === target.keys.length && ids.every((x) => target.keys.includes(x)) ? 'OK' : 'MISMATCH')
    v = await verifyView(page); out('  verify:', v.checked, v.nProblems)
    await page.keyboard.press('Control+z'); await page.waitForTimeout(300)
  }
  // 並べ替えを外す: もう 2 回押す
  await page.evaluate(() => window.__app.grid().applyState({ sort: [] })); await page.waitForTimeout(500)
  out('sort state', await page.evaluate(() => JSON.stringify(window.__app.grid().getState().sort)))
  // 全体フィルター「早番」
  await page.click('.ssg-root input[type="search"], .ssg-root input[placeholder*="フィルター"]')
  await page.keyboard.type('早番'); await page.waitForTimeout(1200)
  out('filtered count', await page.evaluate(() => JSON.stringify(window.__app.grid().getRowCounts())))
  v = await verifyView(page); out('verify after filter:', v.checked, v.nProblems, JSON.stringify(v.problems.slice(0, 3)))
  await page.screenshot({ path: 'shots/17-filtered.png' })
  // 絞り込みの中の 日付の結合を書き換え → 隠れた行(中番・遅番)に書いていないか
  const t2 = await page.evaluate(() => {
    const g = window.__app.grid(); const rows = window.__app.rows(); const m = new Map(rows.map((r) => [r.id, r]))
    for (let i = 1; i < 40; i++) { const a = m.get(g.getRowKey(i - 1)), b = m.get(g.getRowKey(i)); if (a.store === b.store && a.date === b.date) { let s = i - 1, e = i; while (true) { const n = m.get(g.getRowKey(e + 1)); if (n && n.store === a.store && n.date === a.date) e++; else break } return { s, e, keys: Array.from({ length: e - s + 1 }, (_, k) => g.getRowKey(s + k)), date: a.date, allSameDate: rows.filter((r) => r.store === a.store && r.date === a.date).map((r) => r.id) } } }
  })
  out('filtered merge:', JSON.stringify(t2))
  await page.mouse.click(colX.date, await rowYAt(t2.s)); await page.waitForTimeout(150)
  await page.keyboard.type('2027/02/01'); await page.keyboard.press('Enter'); await page.waitForTimeout(400)
  const ids2 = await lastLog()
  out('  wrote rows:', JSON.stringify(ids2), ids2.length === t2.keys.length && ids2.every((x) => t2.keys.includes(x)) ? 'OK (visible merge only)' : 'MISMATCH')
  // 店舗の結合(フィルター中)を F2 で開いて Delete... 店舗は select。Delete で消す
  await page.mouse.click(colX.store, await rowYAt(3)); await page.waitForTimeout(150)
  out('  store merge selection:', await page.evaluate(() => JSON.stringify(window.__app.grid().getSelection())))
  out(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools') && !l.includes('EFFECT_WRITES') && !l.includes('in <App>') && !l.includes('at http')).join('\n'))
  await browser.close()
})()
