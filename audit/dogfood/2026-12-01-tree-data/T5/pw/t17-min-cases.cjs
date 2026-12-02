const { chromium } = require('playwright')
const cases = process.argv.slice(2).length ? process.argv.slice(2) : ['ok', 'childFirst', 'cycle', 'self', 'orphan', 'numKey', 'dupKey', 'badColumn', 'badDepth', 'noKey', 'lite', 'liteTree', 'combo', 'ssrm']
;(async () => {
  const browser = await chromium.launch()
  for (const c of cases) {
    const page = await browser.newPage()
    const logs = []
    page.on('console', (m) => { if (!m.text().includes('[vite]')) logs.push(`[${m.type()}] ${m.text()}`) })
    page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`))
    await page.goto(`http://localhost:5635/min.html?case=${c}`)
    await page.waitForTimeout(1500)
    const dom = await page.evaluate(() => [...document.querySelectorAll('[role="row"][data-pane="center"][data-row-key], [role="row"][data-row-key]:not([data-pane])')].filter((e, i, a) => a.findIndex((x) => x.getAttribute('data-row-key') === e.getAttribute('data-row-key')) === i).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map((e) => `${e.getAttribute('data-row-key')}:L${e.getAttribute('aria-level') ?? '-'}${e.getAttribute('aria-expanded') ? (e.getAttribute('aria-expanded') === 'true' ? '▾' : '▸') : ''}[${(e.querySelector('[data-ssg-col-key="name"]')?.textContent ?? e.textContent).slice(0, 12)}|${e.querySelector('[data-ssg-col-key="amount"]')?.textContent ?? ''}]`))
    const role = await page.evaluate(() => document.querySelector('[role="grid"],[role="treegrid"]')?.getAttribute('role'))
    const total = await page.evaluate(() => document.querySelector('.ssg-total-row [data-ssg-col-key="amount"]')?.textContent)
    console.log(`\n=== ${c} role=${role} total=${total}\n  ${dom.join(' ')}`)
    for (const l of logs) console.log('  ' + l.replace(/\n/g, '\n    '))
    await page.close()
  }
  await browser.close()
})()
