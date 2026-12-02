const { open, focusInfo, checkTree } = require('./lib.cjs')
const rowsAria = (page) => page.evaluate(() => [...document.querySelectorAll('.ssg-root [role="treegrid"] .ssg-body-row[data-pane="center"][data-row-key]')]
  .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)
  .map((r) => ({ key: r.getAttribute('data-row-key'), level: r.getAttribute('aria-level'), pos: r.getAttribute('aria-posinset'), size: r.getAttribute('aria-setsize'), exp: r.getAttribute('aria-expanded'), idx: r.getAttribute('aria-rowindex') })))
;(async () => {
  const { browser, page, logs } = await open('/')
  // (b) 並べ替えの後の posinset
  await page.evaluate(() => window.__grid.applyState({ sort: [{ columnKey: 'debit', direction: 'desc' }] }))
  await page.waitForTimeout(500)
  const a = await rowsAria(page)
  // 同じ親の中で posinset が見た目の順に 1,2,3... か
  const errs = []
  const byLevelSeq = new Map()
  const rows = await page.evaluate(() => window.__rows)
  const parent = new Map(rows.map((r) => [r.id, r.parentId]))
  const lastPos = new Map()
  for (const r of a) {
    const p = parent.get(r.key)
    const prev = lastPos.get(p) ?? 0
    if (Number(r.pos) !== prev + 1) errs.push(`${r.key} pos=${r.pos} 前=${prev}`)
    lastPos.set(p, Number(r.pos))
  }
  console.log('並べ替え後の posinset', errs.length ? errs.slice(0, 5) : 'OK', a.slice(0, 6).map((r) => `${r.key}:${r.pos}/${r.size}`).join(' '))
  // aria-rowindex が見た目の順に連続か
  const idxErr = a.filter((r, i) => i > 0 && Number(r.idx) !== Number(a[i - 1].idx) + 1).map((r) => r.key)
  console.log('aria-rowindex 連続', idxErr.length ? idxErr.slice(0, 5) : 'OK')
  await page.evaluate(() => window.__grid.applyState({ sort: [] }))
  await page.waitForTimeout(300)
  // (d) 閉じた親(111 現金及び預金)に行を足す: applyRows で
  const before = (await rowsAria(page)).find((r) => r.key === '111')
  await page.evaluate(() => {
    const g = window.__grid
    g.applyRows((prev) => [...prev, { id: '11106', code: '11106', parentId: '111', name: '外貨預金', level: '科目', debit: 1000, credit: 0, tax: '対象外', memo: '' }])
  })
  await page.waitForTimeout(400)
  const after = (await rowsAria(page)).find((r) => r.key === '111')
  console.log('閉じた親へ足す 前', JSON.stringify(before), '後', JSON.stringify(after))
  const vis = await page.evaluate(() => window.__grid.getViewRowIndex('11106'))
  console.log('足した行の表示位置(閉じた中なら -1)', vis)
  await page.evaluate(() => window.__grid.revealRow('11106')); await page.waitForTimeout(400)
  const c = await checkTree(page, { label: '足して reveal' }); console.log(c.errors.slice(0, 3))
  // 子の無い行に子を足す(11301 売買目的有価証券 の下)
  await page.evaluate(() => window.__grid.applyRows((prev) => [...prev, { id: '11301-01', code: '11301-01', parentId: '11301', name: '売買目的有価証券(A 社株)', level: '科目', debit: 500, credit: 0, tax: '非課税売上', memo: '' }]))
  await page.waitForTimeout(400)
  await page.evaluate(() => window.__grid.revealRow('11301')); await page.waitForTimeout(400)
  const r3 = (await rowsAria(page)).filter((r) => r.key.startsWith('11301'))
  console.log('葉に子を足した', JSON.stringify(r3))
  const vals = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"][data-row-key="11301"] [data-ssg-col-key]')].map((c) => c.getAttribute('data-ssg-col-key') + '=' + c.textContent).join(' '))
  console.log('新しい親の行', vals)
  const c2 = await checkTree(page, { label: '葉に子' }); console.log(c2.errors.slice(0, 3))
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
