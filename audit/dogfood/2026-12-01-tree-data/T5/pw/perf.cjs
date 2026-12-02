const { chromium } = require('playwright')
const { frames, cellBox } = require('./lib.cjs')
const BASE = 'http://localhost:5635'
const configs = process.argv.slice(2).length ? process.argv.slice(2) : ['tree=0', 'depth=1', 'depth=all', 'store=1&tree=0', 'store=1&depth=all']
;(async () => {
  const browser = await chromium.launch()
  for (const cfg of configs) {
    for (let run = 1; run <= 2; run++) {
      const context = await browser.newContext({ viewport: { width: 1400, height: 900 } })
      const page = await context.newPage()
      const errs = []
      page.on('console', (m) => { if (m.type() === 'warning' || m.type() === 'error') errs.push(m.text().slice(0, 200)) })
      const t0 = Date.now()
      await page.goto(`${BASE}/?persist=0&fail=0&${cfg}`)
      await page.waitForSelector('.ssg-body-row[data-row-key]')
      const load = Date.now() - t0
      const nav = await page.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; return Math.round(performance.now()) })
      await page.waitForTimeout(500)
      const r = { cfg, run, load, nav }
      // 全部開く / 閉じる
      r.expandAll = await page.evaluate(async () => { const t = performance.now(); window.grid.expandAllTreeRows(); await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))); return Math.round(performance.now() - t) })
      r.collapseAll = await page.evaluate(async () => { const t = performance.now(); window.grid.collapseAllTreeRows(); await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))); return Math.round(performance.now() - t) })
      r.expandAll2 = await page.evaluate(async () => { const t = performance.now(); window.grid.expandAllTreeRows(); await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))); return Math.round(performance.now() - t) })
      await page.waitForTimeout(300)
      // スクロールのフレーム
      await page.mouse.move(700, 500)
      await page.evaluate(() => { window.__f = []; let last = performance.now(); const loop = (t) => { window.__f.push(t - last); last = t; if (window.__f.length < 400) requestAnimationFrame(loop) }; requestAnimationFrame(loop) })
      for (let i = 0; i < 60; i++) { await page.mouse.wheel(0, 120); await page.waitForTimeout(16) }
      const f = await page.evaluate(() => { const a = window.__f.slice(5).sort((x, y) => x - y); return { p50: a[Math.floor(a.length * 0.5)].toFixed(1), p95: a[Math.floor(a.length * 0.95)].toFixed(1), max: a[a.length - 1].toFixed(1), n: a.length } })
      r.scroll = `${f.p50}/${f.p95}/${f.max}`
      // 大きく飛ぶ(10 回)
      r.jump = await page.evaluate(async () => { const t = performance.now(); for (const top of [100000, 300000, 50000, 600000, 200000, 700000, 10000, 400000, 250000, 0]) { window.grid.setScrollPosition({ top }); await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))) } return Math.round(performance.now() - t) })
      // 編集の確定(Enter から親の金額が変わるまで)
      const b = await cellBox(page, 'L000003', 'qty')
      await page.mouse.click(b.x, b.y)
      await page.keyboard.type('9')
      await page.evaluate(() => { const cell = document.querySelector('[role="row"][data-pane="center"][data-row-key="L000003"] [data-ssg-col-key="amount"]'); window.__before = cell.textContent; window.__t = null; document.addEventListener('keydown', (e) => { if (e.key === 'Enter') window.__t = performance.now() }, { capture: true, once: true }) })
      await page.keyboard.press('Enter')
      r.commit = await page.evaluate(async () => { for (let i = 0; i < 200; i++) { const cell = document.querySelector('[role="row"][data-pane="center"][data-row-key="L000003"] [data-ssg-col-key="amount"]'); if (cell.textContent !== window.__before) return Math.round(performance.now() - window.__t); await new Promise((res) => setTimeout(res, 5)) } return -1 })
      // 全体フィルター 1 文字
      const gf = await page.$('.ssg-root input[placeholder*="フィルター"]')
      await gf.click()
      await page.evaluate(() => { window.__t = null; document.addEventListener('keydown', () => { window.__t = performance.now() }, { capture: true, once: true }) })
      await page.keyboard.type('S')
      r.filter = await page.evaluate(async () => { for (let i = 0; i < 400; i++) { const m = document.querySelector('.ssg-root').textContent.match(/行 (\d+) \/ (\d+)/); if (m && m[1] !== m[2]) return Math.round(performance.now() - window.__t); await new Promise((res) => setTimeout(res, 5)) } return -1 })
      await page.keyboard.press('Backspace'); await page.waitForTimeout(500)
      const heap = await page.evaluate(() => (performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null))
      r.heap = heap
      r.warn = errs.length
      console.log(JSON.stringify(r))
      await context.close()
    }
  }
  await browser.close()
})()
