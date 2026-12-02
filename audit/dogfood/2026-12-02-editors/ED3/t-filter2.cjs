const { open, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open()
  const log = (...a) => console.log(...a)
  const exp = await page.evaluate(() => {
    const rows = window.__app.rows()
    return {
      bug: rows.filter(r => r.labels.includes('bug')).length,
      bugOrUi: rows.filter(r => r.labels.includes('bug') || r.labels.includes('ui')).length,
      empty: rows.filter(r => r.labels.length === 0).length,
      onlyBug: rows.filter(r => r.labels.length === 1 && r.labels[0] === 'bug').length,
      notOnlyBugExceptEmpty: rows.filter(r => r.labels.some(v => v !== 'bug')).length,
      emptyOrSomeNonBug: rows.filter(r => r.labels.length === 0 || r.labels.some(v => v !== 'bug')).length,
      legacy: rows.filter(r => r.labels.includes('legacy-wontfix')).length,
      designReview: rows.filter(r => r.labels.includes('design-review')).length,
    }
  })
  log('expected', exp)
  const count = async () => page.evaluate(() => document.querySelector('.ssg-root').innerText.match(/行 (\d+) \/ 50000/)?.[1])
  const openFilter = async () => {
    await page.locator('[role=columnheader][data-ssg-col-key="labels"]').hover()
    await page.locator('[aria-label="ラベル の列メニュー"]').click()
    await page.getByRole('menuitem', { name: /^フィルター/ }).first().click()
    await page.waitForTimeout(500)
  }
  const pop = () => page.locator('.ssg-filter-popover, [role=dialog]').filter({ hasText: '列フィルター' }).first()
  await openFilter()
  const p = pop()
  await p.getByText('（すべて選択）').click(); await page.waitForTimeout(200)
  await p.getByText('バグ', { exact: true }).click(); await page.waitForTimeout(500)
  log('bug only count', await count())
  await p.getByText('UI', { exact: true }).click(); await page.waitForTimeout(500)
  log('bug+ui count', await count())
  await shot(page, 'filter-bug-ui')
  await p.getByText('（すべて選択）').click(); await page.waitForTimeout(300) // all on
  log('all again', await count())
  await p.getByText('バグ', { exact: true }).click(); await page.waitForTimeout(500)
  log('exclude bug count', await count())
  log('state', JSON.stringify(await page.evaluate(() => window.__app.grid().getState().filters)))
  await p.getByText('バグ', { exact: true }).click(); await page.waitForTimeout(200)
  await p.getByText('(空白)', { exact: true }).click(); await page.waitForTimeout(500)
  log('exclude empty', await count(), JSON.stringify(await page.evaluate(() => window.__app.grid().getState().filters)))
  await p.getByText('(空白)', { exact: true }).click(); await page.waitForTimeout(200)
  // 設計、レビュー待ち で検索
  await p.locator('input[type=text], input:not([type])').first().fill('設計')
  await page.waitForTimeout(300)
  log('search 設計 list', await p.innerText())
  await page.keyboard.press('Enter'); await page.waitForTimeout(500)
  log('search 設計 enter count', await count(), JSON.stringify(await page.evaluate(() => window.__app.grid().getState().filters)))
  await shot(page, 'filter-search')
  await page.keyboard.press('Escape')
  log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
