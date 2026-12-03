const { open, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open()
  await page.locator('[role=columnheader][data-ssg-col-key="labels"]').hover()
  await page.locator('[aria-label="ラベル の列メニュー"]').click()
  await page.locator('[role=menu] [role^=menuitem]', { hasText: 'すべての列の幅を自動調整' }).first().click()
  await page.waitForTimeout(3000)
  const cut = await page.evaluate(() => {
    const out = []
    for (const k of ['labels', 'assignees', 'updatedAt']) {
      for (const c of document.querySelectorAll(`[data-pane=center] [data-ssg-col-key="${k}"]`)) { const w = c.querySelector('.ssg-multi-select-chips') || c.querySelector('.ssg-cell-value') || c; if (w.scrollWidth > w.clientWidth + 1) out.push([k, c.closest('[data-row-key]').getAttribute('data-row-key'), w.className, w.scrollWidth, w.clientWidth, c.innerText.slice(0, 60)]) }
    }
    return out
  })
  console.log(cut)
  await browser.close()
})()
