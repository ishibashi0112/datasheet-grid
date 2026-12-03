// axe-core: 通常・各エディタを開いた状態
const { open, selectCell, shot } = require('./lib.cjs')
const fs = require('fs')
const path = require('path')
const axeSrc = fs.readFileSync(path.join(__dirname, '..', 'node_modules', 'axe-core', 'axe.min.js'), 'utf8')
;(async () => {
  const { browser, page, logs } = await open({ url: 'http://localhost:5654/?failEvery=0' })
  const k = page.keyboard
  await page.addScriptTag({ content: axeSrc })
  const run = async (label) => {
    const res = await page.evaluate(async () => {
      const r = await window.axe.run(document, { resultTypes: ['violations'] })
      return r.violations.map(v => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 4).map(n => ({ target: n.target.join(' '), html: n.html.slice(0, 160), summary: n.failureSummary?.slice(0, 300) })) , count: v.nodes.length }))
    })
    console.log(`##### ${label}: ${res.length} violations`)
    for (const v of res) {
      console.log(`- [${v.impact}] ${v.id} (${v.count}) ${v.help}`)
      for (const n of v.nodes) console.log(`    ${n.target} :: ${n.html}\n      ${n.summary?.replace(/\n/g, ' / ')}`)
    }
  }
  await run('通常')
  const cases = [['S0003', 'select'], ['S0004', 'multi'], ['S0012', 'multi-search'], ['S0005', 'date calendar'], ['S0006', 'time'], ['S0015', 'time list'], ['S0007', 'datetime + timeInput']]
  for (const [id, label] of cases) {
    await selectCell(page, id, 'value')
    await k.press('Enter'); await page.waitForTimeout(400)
    await run(label)
    await k.press('Escape'); await page.waitForTimeout(150)
  }
  // 読めない文字の知らせ(time / date calendar)
  await selectCell(page, 'S0006', 'value'); await k.type('abc'); await k.press('Enter'); await page.waitForTimeout(250)
  await run('time 読めない文字')
  await k.press('Escape'); await page.waitForTimeout(150)
  await selectCell(page, 'S0005', 'value'); await k.type('xyz'); await k.press('Enter'); await page.waitForTimeout(250)
  await run('date calendar 読めない文字')
  await shot(page, '15-date-invalid')
  await k.press('Escape'); await page.waitForTimeout(150)
  await browser.close()
})()
