// 欄を足した在庫表を開いて、欄の段の DOM と見た目を見る
const { chromium } = require('playwright')
;(async () => {
  const q = process.argv[2] || 'scene=client&hf=1&fc=2'
  const name = process.argv[3] || 'hf-load'
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1 })
  const msgs = []
  page.on('console', (m) => msgs.push(`[${m.type()}] ${m.text()}`))
  page.on('pageerror', (e) => msgs.push(`[pageerror] ${e.message}`))
  await page.goto('http://localhost:5786/?' + q)
  await page.waitForSelector('.ssg-body-row[data-row-key]')
  await page.waitForTimeout(1000)
  await page.screenshot({ path: `/tmp/dogfood-hf/HF6/runs/hf/${name}.png` })
  const info = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.ssg-header-filter-row')]
    return rows.map((r) => ({
      pane: r.getAttribute('data-pane'),
      role: r.getAttribute('role'),
      rowindex: r.getAttribute('aria-rowindex'),
      cells: [...r.querySelectorAll('.ssg-header-filter-cell')].map((c) => `${c.getAttribute('data-ssg-header-filter-key')}:${c.getAttribute('role')}:${c.getAttribute('aria-colindex')}:${[...c.querySelectorAll('input,button')].map((e) => `${e.tagName}[${e.getAttribute('aria-label')}|${e.getAttribute('placeholder') ?? ''}|${e.textContent}|ti=${e.getAttribute('tabindex')}]`).join(',')}`),
    }))
  })
  console.log(JSON.stringify(info, null, 1))
  const aria = await page.locator('[role="grid"]').first().ariaSnapshot()
  console.log(aria.split('\n').slice(0, 40).join('\n'))
  console.log(msgs.join('\n'))
  await browser.close()
})()
