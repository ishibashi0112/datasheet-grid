// "newRow" の警告: アクティブセルの有無で比べる
const { open, save } = require('./lib.cjs')
;(async () => {
  const out = {}
  for (const variant of ['no-active-cell', 'click-PJ03', 'click-PJ01']) {
    const { browser, page, consoleLog } = await open()
    if (variant === 'click-PJ03') await page.locator('.ssg-body-cell').filter({ hasText: '社内ポータル刷新' }).first().click()
    if (variant === 'click-PJ01') await page.locator('.ssg-body-cell').filter({ hasText: '新基幹システム導入' }).first().click()
    await page.waitForTimeout(200)
    const n0 = consoleLog.length
    await page.getByRole('button', { name: 'すべて開く' }).click()
    await page.waitForTimeout(400)
    out[variant] = { active: await page.evaluate(() => window.__at3.grid().getActiveCell()), warnings: consoleLog.slice(n0).filter((l) => l.includes('EFFECT_')).map((l) => l.slice(0, 80)) }
    await browser.close()
  }
  save('t19-newrow-warning2', out)
  console.log(JSON.stringify(out, null, 1))
})()
