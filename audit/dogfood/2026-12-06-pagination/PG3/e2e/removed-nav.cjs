const { open, waitLoaded, pageInfo, SHOTS } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('?fail=0&delay=300', { viewport: { width: 1600, height: 900 } })
  await waitLoaded(page)
  await page.click('button:has-text("価格表を取り込む")')
  await page.waitForFunction(() => (window.__app.changes?.cellCount ?? 0) > 1000, null, { timeout: 30000 })
  await page.click('label:has-text("廃番の行も出す")')
  await page.waitForTimeout(1500)
  console.log('page info', JSON.stringify(await pageInfo(page)), 'rowcounts', JSON.stringify(await page.evaluate(() => window.__grid.getRowCounts())))
  let steps = 0, found = null
  for (; steps < 6000; steps++) {
    const r = await page.evaluate(async () => {
      window.__grid.goToNextChange()
      await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)))
      const t = document.querySelector('.ssg-body-row--change-target')
      return t ? { key: t.getAttribute('data-row-key'), idx: t.getAttribute('aria-rowindex'), text: t.textContent.slice(0, 40) } : null
    })
    if (r) { found = r; break }
  }
  console.log('removed target after', steps, 'steps', JSON.stringify(found), JSON.stringify(await pageInfo(page)))
  await page.waitForTimeout(300)
  await page.screenshot({ path: SHOTS + 'removed-target.png' })
  // ↓ で次の行へ
  await page.keyboard.press('ArrowDown')
  await page.waitForTimeout(200)
  console.log('after ArrowDown active', JSON.stringify(await page.evaluate(() => window.__grid.getActiveCell())), JSON.stringify(await pageInfo(page)))
  console.log('LOGS', logs.join('\n'))
  await browser.close()
})()
