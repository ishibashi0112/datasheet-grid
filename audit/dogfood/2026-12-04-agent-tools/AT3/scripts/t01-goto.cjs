const { open, shot, ask, save } = require('./lib.cjs')
;(async () => {
  const { browser, page, consoleLog } = await open()
  const out = {}
  for (const provider of ['claude', 'openai']) {
    await page.getByRole('button', { name: 'すべて閉じる' }).click()
    await page.waitForTimeout(200)
    out[provider + '_before'] = await page.evaluate(() => ({ counts: window.__at3.grid().getRowCounts(), closed: window.__at3.grid().getState().closedTreeRows?.length, viewIdx: window.__at3.grid().getViewRowIndex('TK0153') }))
    const r = await ask(page, provider, 'TK0153 へ移って')
    out[provider] = r
    out[provider + '_after'] = await page.evaluate(() => {
      const g = window.__at3.grid()
      return { active: g.getActiveCell(), closed: g.getState().closedTreeRows, viewIdx: g.getViewRowIndex('TK0153'), rowKeyAtIdx: g.getRowKey(g.getViewRowIndex('TK0153')), scroll: g.getScrollPosition?.() }
    })
    out[provider + '_shot'] = await shot(page, `01-goto-${provider}`)
  }
  out.console = consoleLog
  save('t01-goto', out)
  console.log(JSON.stringify(out, null, 1).slice(0, 6000))
  await browser.close()
})()
