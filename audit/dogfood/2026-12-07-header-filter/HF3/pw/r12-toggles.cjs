// dev(React 18 StrictMode): 欄に条件を入れたまま切り替えを順に入れる / 外す。コンソールと条件・件数
const { open, filterInput, state, counts } = require('./common.cjs')
;(async () => {
  const { browser, page, logs } = await open('?rows=50000')
  const desc = async () => JSON.stringify((await state(page)).columnFilters)
  const fields = async () => page.evaluate(() => [...document.querySelectorAll('.ssg-header-filter-cell')].map((c) => (c.getAttribute('data-ssg-header-filter-key') ?? '?') + '=' + (c.querySelector('input')?.value ?? c.textContent)).join(', '))
  await (await filterInput(page, 'amount')).click(); await page.keyboard.type('>=300000'); await page.keyboard.press('Enter')
  await (await filterInput(page, 'memo')).click(); await page.keyboard.type('東京'); await page.keyboard.press('Enter')
  await page.waitForTimeout(400)
  const base = await desc()
  const exp = await page.evaluate(() => window.__rows.filter((r) => r.kind == null && r.amount != null && r.amount >= 300000 && r.memo.includes('東京')).length)
  console.log('start', base, (await counts(page)).shown, 'exp', exp)
  const toggles = ['ページ送り', '部門でグループ', '固定行と合計行', '摘要を折り返す', '条件のボタン', 'ダーク']
  for (const t of toggles) {
    await page.getByLabel(t).check(); await page.waitForTimeout(700)
    const d = await desc()
    console.log(`+${t}: same=${d === base} shown=${(await counts(page)).shown} 欄: ${await fields()}`)
  }
  for (const s of ['label', 'tree', 'flat']) {
    await page.getByLabel('構造').selectOption(s); await page.waitForTimeout(1200)
    console.log(`構造=${s}: same=${(await desc()) === base} shown=${(await counts(page)).shown}`)
  }
  for (const t of toggles) { await page.getByLabel(t).uncheck(); await page.waitForTimeout(500) }
  console.log('全部外す: same=', (await desc()) === base, 'shown', (await counts(page)).shown, '欄', await fields())
  await page.screenshot({ path: '../shots/r12-after-toggles.png' })
  console.log('console:', logs.length ? logs.join('\n') : '(なし)')
  await browser.close()
})()
