const { open, selectCell, rowById } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open({ url: 'http://localhost:5654/' })
  const k = page.keyboard
  const cases = [['S0006', '1345', 'time'], ['S0005', '0101', 'date calendar'], ['S0007', '1/2 3:04', 'datetime'], ['S0015', '1515', 'time list'], ['S0006', 'abc', 'time 読めない'], ['S0005', 'zzz', 'date 読めない']]
  for (const target of ['other-cell', 'outside']) {
    for (const [id, text, label] of cases) {
      await selectCell(page, id, 'value'); const before = (await rowById(page, id)).value
      await k.type(text); await page.waitForTimeout(150)
      if (target === 'outside') await page.click('.ssg-bar-input')
      else await page.locator('[role=row][aria-rowindex="25"] [role=gridcell]').nth(1).click()
      await page.waitForTimeout(250)
      console.log(`${target} ${label}: ${JSON.stringify(before)} → ${JSON.stringify((await rowById(page, id)).value)} editing=${await page.evaluate(() => !!document.querySelector('.ssg-cell-editor'))}`)
      await page.evaluate(() => window.__grid.current.focus()); await k.press('Escape')
      // 次の回のために元へ
      await page.evaluate(({ id, before }) => window.__grid.current.applyRows((p) => p.map((r) => r.id === id ? { ...r, value: before } : r), { undoable: false }), { id, before })
      await page.waitForTimeout(100)
    }
  }
  await browser.close()
})()
