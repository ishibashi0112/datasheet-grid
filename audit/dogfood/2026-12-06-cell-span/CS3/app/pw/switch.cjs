const { open, shot, st, cellCenter, logLen, logSince } = require('./lib.cjs')
const out = (...a) => console.log(...a.map(x => typeof x === 'string' ? x : JSON.stringify(x)))
;(async () => {
  const { browser, page, logs } = await open('?n=30000')
  for (const m of ['group', 'label', 'page', 'detail', 'tree', 'drag', 'plain', 'tree', 'label']) {
    await page.selectOption('[data-testid="mode"]', m)
    await page.waitForTimeout(900)
    const n = await page.evaluate(() => document.querySelectorAll('.ssg-body-cell--spanned').length)
    out(m, 'spanned cells', n)
  }
  // 結合を切り替え
  await page.click('[data-testid="span"]'); await page.waitForTimeout(500)
  out('span off', await page.evaluate(() => document.querySelectorAll('.ssg-body-cell--spanned').length))
  await page.click('[data-testid="span"]'); await page.waitForTimeout(500)
  out('span on', await page.evaluate(() => document.querySelectorAll('.ssg-body-cell--spanned').length))
  // ツリー: 子の顧客の結合を直す
  await page.selectOption('[data-testid="mode"]', 'tree'); await page.waitForTimeout(900)
  await page.evaluate(() => { document.querySelector('.ssg-scroll-container').scrollLeft = 0 })
  const c = await cellCenter(page, 3, 'customer')
  await page.mouse.click(c.x, c.y)
  out('tree sel', (await st(page)).sel)
  const n0 = await logLen(page)
  await page.keyboard.press('F2'); await page.keyboard.press('End'); await page.keyboard.type('(本社)'); await page.keyboard.press('Enter')
  await page.waitForTimeout(400)
  out('tree write', (await logSince(page, n0)).map(l => l.changedKeys))
  // 親を閉じる → 開く
  await page.evaluate(() => window.__grid.setTreeRowOpen('O:ORD-000001', false)); await page.waitForTimeout(400)
  await shot(page, 'tree-closed')
  out('after close spans', await page.evaluate(() => [...document.querySelectorAll('.ssg-body-cell--spanned')].slice(0, 4).map(c => c.closest('[data-row-key]').getAttribute('data-row-key') + ':' + c.getAttribute('data-ssg-col-key') + ':' + c.getAttribute('data-ssg-row-span'))))
  await page.evaluate(() => window.__grid.setTreeRowOpen('O:ORD-000001', true)); await page.waitForTimeout(400)
  out(logs.filter(l => !l.includes('[vite]') && !l.includes('DevTools')))
  await browser.close()
})()
