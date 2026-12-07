const { open, filterInput, state, counts } = require('./common.cjs')
;(async () => {
  const { browser, page, logs } = await open('?structure=tree')
  await page.waitForTimeout(500)
  const apply = async (key, text) => {
    const inp = await filterInput(page, key)
    await inp.click(); await page.keyboard.press('Control+A'); await page.keyboard.type(text); await page.keyboard.press('Enter'); await page.waitForTimeout(900)
  }
  const report = async (tag, pred) => {
    const exp = await page.evaluate((src) => {
      const f = new Function('r', 'return ' + src)
      const rows = window.__rows
      const leaves = rows.filter((r) => r.kind !== 'voucher' && f(r))
      const parents = new Set(leaves.map((r) => r.parentId))
      const matchedParents = rows.filter((r) => r.kind === 'voucher' && f(r))
      return { leaves: leaves.length, parents: parents.size, matchedParents: matchedParents.length }
    }, pred)
    const c = await counts(page)
    const ex = await page.evaluate(() => window.__app.grid().getExportData({ scope: 'view' }).rows.length)
    console.log(tag, JSON.stringify(c), 'export(view) rows', ex, 'expect', JSON.stringify(exp))
  }
  await apply('memo', '新幹線')
  await report('memo 新幹線', "r.memo.includes('新幹線')")
  await apply('amount', '>1000000')
  await report('+ amount >1000000', "r.memo.includes('新幹線') && r.amount != null && r.amount > 1000000")
  await apply('amount', '')
  await report('amount cleared', "r.memo.includes('新幹線')")
  console.log(JSON.stringify((await state(page)).columnFilters))
  console.log(logs.join('\n'))
  await browser.close()
})()
