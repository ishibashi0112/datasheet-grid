const { open, shot, cellCenter } = require('./lib.cjs')
const fs = require('fs')
;(async () => {
  const tag = process.argv[2]
  const res = {}
  for (const mode of ['plain', 'group', 'label', 'detail', 'tree', 'page', 'drag']) {
    const { browser, page, logs } = await open(`?span=0&mode=${mode}&n=20000`)
    if (mode === 'detail') { await page.evaluate(() => window.__grid.setDetailRowExpanded('ORD-000001-003', true)); await page.waitForTimeout(400) }
    const c = await cellCenter(page, 2, 'product')
    await page.mouse.click(c.x, c.y)
    await page.keyboard.press('Shift+ArrowDown')
    await page.waitForTimeout(300)
    res[mode] = await page.evaluate(() => {
      const root = document.querySelector('.ssg-root')
      const clone = root.cloneNode(true)
      return clone.outerHTML.replace(/ssg-[a-z0-9]{5,}-\d+/g, 'ID').replace(/:r[0-9a-z]+:/g, ':rID:')
    })
    res[mode + '_state'] = await page.evaluate(() => JSON.stringify({ a: window.__grid.getActiveCell(), s: window.__grid.getSelection(), st: window.__grid.getState(), csv: window.__grid.exportCsv().slice(0, 600) }))
    res[mode + '_logs'] = logs.filter(l => !l.includes('DevTools'))
    await shot(page, `cmp-${tag}-${mode}`)
    await browser.close()
  }
  fs.writeFileSync(`${__dirname}/../shots/dom-${tag}.json`, JSON.stringify(res, null, 1))
  console.log('ok', Object.keys(res).length)
})()
