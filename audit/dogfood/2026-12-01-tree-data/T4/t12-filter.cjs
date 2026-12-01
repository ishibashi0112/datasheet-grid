const { open, shot } = require('./lib.cjs')
const read = (page) => page.evaluate(() => {
  const rows = [...document.querySelectorAll('.ssg-root [role="treegrid"] .ssg-body-row[data-pane="center"][data-row-key]')].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)
  return rows.map((r) => {
    const t = (k) => r.querySelector(`[data-ssg-col-key="${k}"]`)?.textContent
    return `${r.getAttribute('data-row-key').padEnd(9)} L${r.getAttribute('aria-level')} exp=${r.getAttribute('aria-expanded')} ${r.getAttribute('aria-posinset')}/${r.getAttribute('aria-setsize')} ${r.classList.contains('ssg-body-row--tree-unmatched') ? '[薄]' : '    '} ${t('name')} | ${t('debit')} | ${t('credit')} | ${t('balance')}`
  })
})
const bar = (page) => page.evaluate(() => [...document.querySelectorAll('.ssg-bottom-bar, .ssg-bar')].map((b) => b.textContent.replace(/\s+/g, ' ').trim()).join(' || '))
const total = (page) => page.evaluate(() => {
  const cells = [...document.querySelectorAll('[data-ssg-col-key]')].filter((e) => e.closest('[class*="total"]'))
  return cells.map((c) => c.getAttribute('data-ssg-col-key') + '=' + c.textContent).join(' ')
})
;(async () => {
  const { browser, page, logs } = await open('/?depth=all')
  for (const q of ['流動資産', '普通預金']) {
    await page.fill('.ssg-bar-input', q)
    await page.waitForTimeout(700)
    console.log(`== 全体フィルター「${q}」`)
    console.log((await read(page)).slice(0, 25).join('\n'))
    console.log('合計:', await total(page))
    console.log('バー:', await bar(page))
    console.log('closedTreeRows:', JSON.stringify(await page.evaluate(() => window.__grid.getState().closedTreeRows)))
    await shot(page, '12-filter-' + q)
  }
  await page.fill('.ssg-bar-input', '')
  await page.waitForTimeout(500)
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
