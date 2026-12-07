// set の画面を「閉じる」で閉じた後、ホバーの印と行の並びを時間で追う
const { chromium } = require('playwright')
const { openFilter } = require('./lib.cjs')
;(async () => {
  const port = process.argv[2]
  const n = Number(process.argv[3] || 4)
  const scene = process.argv[4] || 'manual'
  const browser = await chromium.launch()
  for (let i = 0; i < n; i++) {
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
    await page.goto(`http://localhost:${port}/?scene=${scene}`)
    await page.waitForSelector('.ssg-body-row[data-row-key]')
    await page.waitForTimeout(800)
    const p = await openFilter(page, 'category', scene === 'client' ? '1' : undefined)
    await p.locator('.ssg-filter-option, label', { hasText: /^梱包材$/ }).locator('input').first().click()
    await page.evaluate(() => {
      window.__trace = []
      const t0 = performance.now()
      const root = document.querySelector('.ssg-root')
      for (const ev of ['pointerover', 'pointermove', 'pointerleave', 'pointerout', 'mouseover']) {
        document.addEventListener(ev, (e) => window.__trace.push(`${Math.round(performance.now() - t0)} ${ev} ${e.target.className?.toString().slice(0, 30)}`), true)
      }
      const obs = new MutationObserver(() => {
        const h = document.querySelector('.ssg-row-header-cell.ssg-header-cell--hovered')
        const k = h ? h.closest('[data-row-key]')?.getAttribute('data-row-key') : null
        const last = window.__lastH
        if (k !== last) { window.__trace.push(`${Math.round(performance.now() - t0)} hover=${k}`); window.__lastH = k }
      })
      obs.observe(root, { subtree: true, attributes: true, attributeFilter: ['class'], childList: true })
    })
    const box = await p.getByRole('button', { name: '閉じる' }).boundingBox()
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await page.waitForTimeout(700)
    const tr = await page.evaluate(() => window.__trace)
    console.log(`#${i} final=${await page.evaluate(() => document.querySelectorAll('[class*="hovered"]').length)} :: ${tr.filter((l) => !/pointermove|mouseover/.test(l) || true).slice(0, 14).join(' | ')}`)
    await page.close()
  }
  await browser.close()
})()
