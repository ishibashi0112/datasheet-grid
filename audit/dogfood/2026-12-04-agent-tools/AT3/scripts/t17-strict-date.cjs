// 本番ビルド: date の strict + reject で、AI の読めない日付が書かれないか(既定と比べる)
const { chromium } = require('playwright')
const { save } = require('./lib.cjs')
;(async () => {
  const browser = await chromium.launch()
  const out = {}
  for (const q of ['', '?strict']) {
    const page = await browser.newPage()
    const logs = []
    page.on('console', (m) => logs.push(m.text()))
    await page.goto(`http://127.0.0.1:5683/${q}`)
    await page.waitForSelector('.ssg-body-cell')
    const r = await page.evaluate(async () => {
      window.__at3.setAskBeforeWrite(false)
      await new Promise((r) => setTimeout(r, 50))
      const edits = [
        { rowKey: 'PJ01-1', column: 'startDate', value: '2026年12月5日' },
        { rowKey: 'PJ01-2', column: 'startDate', value: 'あした' },
        { rowKey: 'PJ01-3', column: 'startDate', value: '2026-13-40' },
        { rowKey: 'PJ01-4', column: 'startDate', value: 20261205 },
        { rowKey: 'PJ02-1', column: 'startDate', value: '2026/12/5' },
        { rowKey: 'PJ02-2', column: 'name', value: true },
      ]
      const res = await window.__at3.agentTools.execute('tasks_set_cells', { edits })
      const rows = window.__at3.rows()
      return { res, values: ['PJ01-1', 'PJ01-2', 'PJ01-3', 'PJ01-4', 'PJ02-1', 'PJ02-2'].map((k) => { const x = rows.find((y) => y.id === k); return [k, x.startDate, x.name] }) }
    })
    out[q || 'default'] = { ...r, logs }
    await page.close()
  }
  save('t17-strict-date', out)
  console.log(JSON.stringify(out, null, 1))
  await browser.close()
})()
