// 「閉じる」の後: 条件の通知・行の差し替え・ホバーの付き外しの順番
const { chromium } = require('playwright')
const { openFilter } = require('./lib.cjs')
;(async () => {
  const port = process.argv[2]
  const n = Number(process.argv[3] || 6)
  const browser = await chromium.launch()
  const summary = {}
  for (let i = 0; i < n; i++) {
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
    await page.goto(`http://localhost:${port}/?scene=manual`)
    await page.waitForSelector('.ssg-body-row[data-row-key]')
    await page.waitForTimeout(800)
    const p = await openFilter(page, 'category')
    await p.locator('.ssg-filter-option, label', { hasText: /^梱包材$/ }).locator('input').first().click()
    await page.evaluate(() => {
      window.__t = []
      const t0 = performance.now()
      const at = (s) => window.__t.push(`${Math.round(performance.now() - t0)}:${s}`)
      const origPush = window.__log.push.bind(window.__log)
      window.__log.push = (e) => { if (e.type === 'filters') at('filters'); return origPush(e) }
      const root = document.querySelector('.ssg-root')
      let lastText = document.querySelector('[data-testid="manual-count"]').textContent
      let lastH = null
      new MutationObserver(() => {
        const t = document.querySelector('[data-testid="manual-count"]').textContent
        if (t !== lastText) { at('rows'); lastText = t }
        const h = document.querySelector('.ssg-row-header-cell.ssg-header-cell--hovered')?.closest('[data-row-key]')?.getAttribute('data-row-key') ?? null
        if (h !== lastH) { at('hover=' + h); lastH = h }
        if (!document.querySelector('.ssg-filter-popover') && !window.__closed) { window.__closed = 1; at('popoverGone') }
      }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'], characterData: true })
      document.addEventListener('pointerover', (e) => { if (!window.__po && e.target.closest?.('.ssg-body-row')) { window.__po = 1; at('pointerover-row') } }, true)
    })
    const box = await p.getByRole('button', { name: '閉じる' }).boundingBox()
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await page.waitForTimeout(700)
    const tr = await page.evaluate(() => window.__t)
    const final = await page.evaluate(() => document.querySelectorAll('.ssg-header-cell--hovered').length)
    const order = tr.map((x) => x.split(':')[1].replace(/=\d+/, '=K')).join(' > ')
    summary[order + ` | final=${final}`] = (summary[order + ` | final=${final}`] ?? 0) + 1
    console.log(`#${i} final=${final} ${tr.join('  ')}`)
    await page.close()
  }
  console.log(JSON.stringify(summary, null, 1))
  await browser.close()
})()
