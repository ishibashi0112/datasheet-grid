const { open, shot } = require('./lib.cjs')
const fs = require('fs'), path = require('path')
const axeSrc = fs.readFileSync(path.join(__dirname, '..', 'node_modules', 'axe-core', 'axe.min.js'), 'utf8')
const out = (...a) => console.log(...a.map(x => typeof x === 'string' ? x : JSON.stringify(x)))
;(async () => {
  for (const q of (process.argv[2] || '?span=1,?span=0').split(',')) {
    const { browser, page } = await open(q)
    // 結合のセルを選んでおく
    await page.evaluate(() => window.__grid.scrollToRow(30, { align: 'start' }))
    await page.waitForTimeout(300)
    await page.addScriptTag({ content: axeSrc })
    const res = await page.evaluate(async () => {
      const r = await window.axe.run(document.querySelector('.ssg-root'), { resultTypes: ['violations'] })
      return r.violations.map(v => ({ id: v.id, impact: v.impact, n: v.nodes.length, help: v.help, sample: v.nodes.slice(0, 2).map(n => n.html.slice(0, 200) + ' | ' + n.failureSummary?.slice(0, 300)) }))
    })
    out(q, res)
    const aria = await page.evaluate(() => {
      const grid = document.querySelector('[role="grid"], [role="treegrid"]')
      const spanned = [...document.querySelectorAll('[aria-rowspan]')].slice(0, 3).map(e => ({ rs: e.getAttribute('aria-rowspan'), ci: e.getAttribute('aria-colindex'), rowIdx: e.closest('[role="row"]').getAttribute('aria-rowindex') }))
      // 結合で隠れた行にあるセルの数(行ごとの gridcell の数)
      const rows = [...document.querySelectorAll('[role="row"][data-row-key]')].slice(0, 12).map(r => r.getAttribute('aria-rowindex') + ':' + r.getAttribute('data-pane') + ':' + r.querySelectorAll('[role="gridcell"]').length)
      return { rowcount: grid?.getAttribute('aria-rowcount'), colcount: grid?.getAttribute('aria-colcount'), role: grid?.getAttribute('role'), spanned, rows }
    })
    out(q, aria)
    await browser.close()
  }
})()
