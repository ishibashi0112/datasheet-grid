// axe-core で欄の段の読み上げを検査
const { open, filterInput } = require('./common.cjs')
const fs = require('fs')
const path = require('path')
const axeSrc = fs.readFileSync(path.join(__dirname, '../node_modules/axe-core/axe.min.js'), 'utf8')
const q = process.argv[2] || ''
;(async () => {
  const { browser, page, logs } = await open(q)
  const run = async (tag) => {
    await page.evaluate(axeSrc)
    const r = await page.evaluate(async () => {
      const res = await window.axe.run(document.querySelector('.ssg-root'), { resultTypes: ['violations'] })
      return res.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, sample: v.nodes.slice(0, 2).map((n) => n.target.join(' ') + ' :: ' + n.failureSummary.split('\n').slice(0, 3).join(' / ')) }))
    })
    console.log(`[${tag}] violations ${r.length}`)
    for (const v of r) console.log(`  - ${v.id} (${v.impact}) x${v.n}\n      ${v.sample.join('\n      ')}`)
  }
  await run(`${process.env.BASE || ''}${q} 初期`)
  if (!q.includes("nohf") && !process.env.SKIP) {
    // 段の role と名前
    const info = await page.evaluate(() => {
      const grid = document.querySelector('[role=grid],[role=treegrid]')
      const rows = [...document.querySelectorAll('[role=row]')].slice(0, 5).map((r) => `${r.className.split(' ')[0]} ri=${r.getAttribute('aria-rowindex')} cells=${[...r.querySelectorAll('[role=columnheader],[role=gridcell],[role=rowheader]')].slice(0, 3).map((c) => c.getAttribute('role') + '#' + c.getAttribute('aria-colindex')).join(',')}`)
      return { role: grid.getAttribute('role'), rowcount: grid.getAttribute('aria-rowcount'), colcount: grid.getAttribute('aria-colcount'), rows }
    })
    console.log(JSON.stringify(info, null, 1))
    // 条件の掛かった欄・読めない式・要約
    const amt = await filterInput(page, 'amount')
    await amt.click(); await page.keyboard.type('>500abc'); await page.waitForTimeout(400)
    await page.evaluate(() => window.__app.grid().applyState({ filters: { globalText: '', columnFilters: { date: { kind: 'dateSet', condition: { mode: 'preset', preset: 'thisMonth' }, set: null }, memo: { kind: 'text', value: '東京', mode: 'startsWith' } } } }))
    await page.waitForTimeout(400)
    await run('読めない式 + 要約')
  }
  console.log('console:', logs.join(' | ') || '(なし)')
  await browser.close()
})()
