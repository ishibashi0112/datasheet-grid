// 「すべて開く」の後のアクティブセル: 入力行 / activeCellFollows の有無で比べる
const { chromium } = require('playwright')
const { save } = require('./lib.cjs')
const path = require('path')
;(async () => {
  const browser = await chromium.launch()
  const out = {}
  const cases = [
    ['', 'expandAll'], ['?nonew', 'expandAll'], ['?nofollow', 'expandAll'], ['?nonew&nofollow', 'expandAll'],
    ['', 'toggle'], ['', 'collapseAll'],
  ]
  for (const [q, how] of cases) {
    const page = await browser.newPage({ viewport: { width: 1500, height: 900 } })
    const logs = []
    page.on('console', (m) => logs.push(m.text()))
    await page.goto(`http://127.0.0.1:5683/${q}`)
    await page.waitForSelector('.ssg-body-cell')
    await page.waitForTimeout(200)
    if (how === 'collapseAll') {
      await page.getByRole('button', { name: 'すべて開く' }).click()
      await page.waitForTimeout(300)
      await page.evaluate(() => window.__at3.grid().revealRow('PJ03', { columnKey: 'progress' }))
      await page.waitForTimeout(300)
      await page.locator('.ssg-body-row[data-row-key="PJ03"] .ssg-body-cell').nth(2).click()
    } else {
      await page.locator('.ssg-body-cell').filter({ hasText: '社内ポータル刷新' }).first().click()
    }
    await page.waitForTimeout(200)
    const before = await page.evaluate(() => { const g = window.__at3.grid(); const a = g.getActiveCell(); return { a, key: a ? g.getRowKey(a.row) : null } })
    const n0 = logs.length
    if (how === 'expandAll') await page.getByRole('button', { name: 'すべて開く' }).click()
    if (how === 'collapseAll') await page.getByRole('button', { name: 'すべて閉じる' }).click()
    if (how === 'toggle') await page.locator('.ssg-body-row[data-row-key="PJ01-1"] .ssg-tree-toggle').first().click()
    await page.waitForTimeout(500)
    const after = await page.evaluate(() => {
      const g = window.__at3.grid(); const a = g.getActiveCell()
      const activeEl = document.querySelector('[data-ssg-active-cell], .ssg-body-cell--active')
      return { a, key: a ? g.getRowKey(a.row) : null, sel: g.getState().selection ?? null, scrollTop: document.querySelector('.ssg-scroll, [data-ssg-scroll]')?.scrollTop ?? null }
    })
    const name = `20-follow-${(q || 'default').replace(/[?&]/g, '_')}-${how}`
    await page.screenshot({ path: path.join(__dirname, '..', 'shots', `${name}.png`) })
    out[`${q || 'default'} ${how}`] = { before, after, warnings: logs.slice(n0).filter((l) => l.includes('EFFECT_')).map((l) => l.slice(0, 70)), shot: `shots/${name}.png` }
    await page.close()
  }
  save('t20-follow', out)
  console.log(JSON.stringify(out, null, 1))
  await browser.close()
})()
