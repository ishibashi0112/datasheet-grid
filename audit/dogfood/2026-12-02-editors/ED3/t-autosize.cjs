const { open, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open(process.argv[2] || 'http://localhost:5653/')
  const log = (...a) => console.log(...a)
  const widths = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[role=columnheader][data-ssg-col-key]')].map(h => [h.getAttribute('data-ssg-col-key'), Math.round(h.getBoundingClientRect().width)])))
  log('before', await widths())
  await page.locator('[role=columnheader][data-ssg-col-key="labels"]').hover()
  await page.locator('[aria-label="ラベル の列メニュー"]').click()
  const t0 = Date.now()
  await page.locator('[role=menu] [role^=menuitem]', { hasText: 'すべての列の幅を自動調整' }).first().click()
  await page.waitForTimeout(3000)
  log('autosize ms(approx incl wait)', Date.now() - t0)
  log('after', await widths())
  // 見えている行で、チップが切れているセル
  const cut = await page.evaluate(() => {
    const out = {}
    for (const k of ['labels', 'assignees', 'reviewers', 'updatedAt', 'due']) {
      const cells = [...document.querySelectorAll(`[data-pane=center] [data-ssg-col-key="${k}"]`)]
      let n = 0
      for (const c of cells) { const w = c.querySelector('.ssg-multi-select-chips') || c.querySelector('.ssg-cell-value') || c; if (w.scrollWidth > w.clientWidth + 1) n++ }
      out[k] = `${n}/${cells.length}`
    }
    return out
  })
  log('cut cells (visible)', cut)
  // 最長のラベル(候補 12 のうち 4 つ + legacy)を持つ行を探して、そこまでスクロールして切れているか
  const longest = await page.evaluate(() => {
    const rows = window.__app.rows()
    let best = null
    for (const r of rows) if (!best || r.labels.length > best.labels.length || (r.labels.length === best.labels.length && r.labels.join('').length > best.labels.join('').length)) best = r
    return { id: best.id, labels: best.labels }
  })
  log('longest labels row', longest)
  await page.evaluate((id) => { const g = window.__app.grid(); g.scrollToRow(g.getViewRowIndex(id), { align: 'center' }) }, longest.id)
  await page.waitForTimeout(500)
  const c = await page.evaluate((id) => { const cell = document.querySelector(`[data-pane=center][data-row-key="${id}"] [data-ssg-col-key="labels"]`); const w = cell.querySelector('.ssg-multi-select-chips'); return { sw: w.scrollWidth, cw: w.clientWidth, cell: cell.getBoundingClientRect().width } }, longest.id)
  log('longest cell', c)
  await shot(page, 'autosize')
  log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
