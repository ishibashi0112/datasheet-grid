const { open, active } = require('./common.cjs')
;(async () => {
  for (const q of ['?pinned', '?structure=tree', '?structure=label&pagination']) {
    const { browser, page, logs } = await open(q)
    await page.locator('.ssg-body-row:not(.ssg-pinned-row) .ssg-body-cell[data-ssg-col-key=amount]').first().click()
    const ri = await page.evaluate(() => document.querySelector('[aria-selected=true]')?.closest('[aria-rowindex]')?.getAttribute('aria-rowindex'))
    await page.keyboard.press('ArrowUp')
    const a = await active(page)
    await page.keyboard.press('ArrowDown')
    const ri2 = await page.evaluate(() => document.querySelector('[aria-selected=true]')?.closest('[aria-rowindex]')?.getAttribute('aria-rowindex'))
    console.log(q, 'clicked ri', ri, '↑ →', a.hf ? '欄[' + a.hf + ']' : a.tag + '.' + a.cls, '↓ → ri', ri2, logs.join(' | '))
    await browser.close()
  }
})()
