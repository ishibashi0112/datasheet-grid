const { chromium } = require('playwright')
const mode = process.argv[2] || 'new'
;(async () => {
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: 1400, height: 900 } })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://localhost:5653' })
  const page = await context.newPage()
  await page.goto('http://localhost:5653/' + (mode === 'text' ? '?mode=text' : ''))
  await page.waitForSelector('[data-ssg-col-key="labels"].ssg-body-cell')
  await page.waitForTimeout(1000)
  const g = (fn, arg) => page.evaluate(fn, arg)
  // 範囲 0..9999 行 × ラベル〜レビュアー
  const ci = await g(() => [window.__app.grid().getColIndex('labels'), window.__app.grid().getColIndex('reviewers')])
  await g(({ ci }) => window.__app.grid().selectRange({ start: { row: 0, col: ci[0] }, end: { row: 9999, col: ci[1] } }), { ci })
  await page.locator('.ssg-root [tabindex="0"]').first().focus().catch(() => {})
  await g(() => window.__app.grid().focus())
  let t = Date.now()
  await page.keyboard.press('Control+c'); await page.waitForTimeout(100)
  const len = await g(() => navigator.clipboard.readText().then((s) => s.length))
  const copyMs = Date.now() - t
  await g(({ ci }) => { const gr = window.__app.grid(); gr.selectCell(20000, ci[0]); gr.focus() }, { ci })
  const before = await g(() => window.__app.rowsChangeCount ?? 0)
  t = Date.now()
  await page.evaluate(() => { window.__pasteStart = performance.now() })
  const waitP = page.evaluate(async () => {
    const s = window.__pasteStart
    return await new Promise((res) => { const check = () => { const r = window.__app.rows(); const row = r.find((x) => x.id === 20001); if (JSON.stringify(row.labels) === JSON.stringify(r.find((x) => x.id === 1).labels)) res(performance.now() - s); else requestAnimationFrame(check) }; setTimeout(check, 0); setTimeout(() => res(-1), 20000) })
  })
  await page.keyboard.press('Control+v')
  const pasteMs = await waitP
  console.log(JSON.stringify({ mode, clipLen: len, copyMs, pasteMs: Math.round(pasteMs) }))
  await browser.close()
})()
