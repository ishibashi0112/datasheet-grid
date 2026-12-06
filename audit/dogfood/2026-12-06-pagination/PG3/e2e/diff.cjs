const { open, waitLoaded, pageInfo, visibleRows, cellBox, SHOTS } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('?fail=0&delay=300')
  await waitLoaded(page)
  // 3 ページ目にいる状態で取り込む
  await page.click('.ssg-pager-button--page[aria-label="ページ 3"]')
  await page.waitForTimeout(200)
  const t0 = Date.now()
  await page.click('button:has-text("価格表を取り込む")')
  await page.waitForTimeout(100)
  console.log('during import loading', await page.evaluate(() => !!document.querySelector('.ssg-root--loading')))
  await page.waitForFunction(() => !document.querySelector('.ssg-root--loading'), null, { timeout: 30000 })
  await page.waitForFunction(() => !/比べています/.test(document.querySelector('.ssg-bottom-bar, [class*="bottom-bar"]')?.textContent || ''), null, { timeout: 30000 })
  console.log('import+diff', Date.now() - t0, 'ms page', JSON.stringify(await pageInfo(page)))
  const chips = await page.evaluate(() => document.querySelector('.ssg-bar-chip--diff')?.textContent)
  console.log('chip', chips, JSON.stringify(await page.evaluate(() => window.__app.changes)))
  await page.screenshot({ path: SHOTS + 'diff-after-import.png' })
  // ▼ を 5 回
  const nav = await page.$$('.ssg-bar-diff-nav-btn')
  console.log('nav buttons', nav.length, await Promise.all(nav.map((n) => n.getAttribute('aria-label'))))
  const next = nav[1], prev = nav[0]
  for (let i = 0; i < 6; i++) {
    const t = Date.now()
    await next.click()
    await page.waitForTimeout(150)
    console.log('▼', i, Date.now() - t, 'ms', JSON.stringify(await pageInfo(page)), 'active', JSON.stringify(await page.evaluate(() => window.__grid.getActiveCell())))
  }
  // 1 ページ目へ戻り ▲ で最後の変更(末尾の新商品)へ
  await page.click('.ssg-pager-button--page[aria-label="ページ 1"]')
  await page.waitForTimeout(200)
  const before = await page.evaluate(() => window.__grid.getActiveCell())
  const t2 = Date.now()
  await prev.click()
  await page.waitForTimeout(200)
  console.log('▲ from page1 active', JSON.stringify(before), '->', JSON.stringify(await page.evaluate(() => window.__grid.getActiveCell())), JSON.stringify(await pageInfo(page)), Date.now() - t2, 'ms')
  await page.screenshot({ path: SHOTS + 'diff-prev-wrap.png' })
  // 廃番の行も出す
  await page.click('label:has-text("廃番の行も出す")')
  await page.waitForTimeout(1500)
  console.log('showRemoved page', JSON.stringify(await pageInfo(page)))
  // 削除の行を ▼ で回る(ハンドルで)
  let found = 0
  for (let i = 0; i < 400 && found < 2; i++) {
    await page.evaluate(() => window.__grid.goToNextChange())
    const t = await page.evaluate(() => { const r = document.querySelector('.ssg-body-row--change-target'); return r ? { key: r.getAttribute('data-row-key'), idx: r.getAttribute('aria-rowindex') } : null })
    if (t) { found++; console.log('removed target', JSON.stringify(t), JSON.stringify(await pageInfo(page))); await page.screenshot({ path: SHOTS + 'diff-removed-target-' + found + '.png' }) }
  }
  console.log('LOGS', logs.join('\n'))
  await browser.close()
})()
