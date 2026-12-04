// repro/follow.html: 親 c を押して「すべて開く」→ アクティブセルの行キー
const { chromium } = require('playwright')
const fs = require('fs')
const path = require('path')
const BASE = process.env.BASE || 'http://127.0.0.1:5683/repro/follow.html'
const TAG = process.env.TAG || 'candidate'
;(async () => {
  const browser = await chromium.launch()
  const out = {}
  for (const q of ['', '?nonew']) {
    const page = await browser.newPage()
    const logs = []
    page.on('console', (m) => logs.push(m.text()))
    await page.goto(BASE + q)
    await page.waitForSelector('.ssg-body-cell')
    await page.locator('.ssg-body-cell').filter({ hasText: '部 c' }).first().click()
    await page.waitForTimeout(200)
    const key = () => page.evaluate(() => { const g = window.follow.grid(); const a = g.getActiveCell(); return a ? { ...a, key: g.getRowKey ? g.getRowKey(a.row) : (a.row >= window.follow.rows().length ? "(入力行)" : "(データ行)") } : null })
    const before = await key()
    await page.getByRole('button', { name: 'すべて開く' }).click()
    await page.waitForTimeout(400)
    out[q || 'newRow'] = { before, after: await key(), warnings: logs.filter((l) => l.includes('EFFECT_')).map((l) => l.slice(0, 70)) }
    await page.screenshot({ path: path.join(__dirname, '..', 'shots', `21-follow-mini-${TAG}${q ? '-nonew' : ''}.png`) })
    await page.close()
  }
  fs.writeFileSync(path.join(__dirname, '..', 'logs', `t21-follow-mini-${TAG}.json`), JSON.stringify(out, null, 1))
  console.log(TAG, JSON.stringify(out))
  await browser.close()
})()
