// ↓ を押してからフォーカスが表へ移るまでの時間と、その間に打った文字の行き先
const { chromium } = require('playwright')
const URL = process.argv[2]
const key = process.argv[3] || 'name'
;(async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  await page.goto(URL)
  await page.waitForSelector('.ssg-header-filter-row')
  await page.waitForTimeout(2500)
  for (let i = 0; i < 3; i++) {
    await page.locator(`.ssg-header-filter-cell[data-ssg-header-filter-key="${key}"] input`).click()
    await page.evaluate(() => {
      window.__trace = []
      const t0 = performance.now()
      const tick = () => {
        const a = document.activeElement
        window.__trace.push(Math.round(performance.now() - t0) + ':' + (a?.closest('.ssg-header-filter-cell') ? 'F' : 'T'))
        if (performance.now() - t0 < 400) requestAnimationFrame(tick)
      }
      document.addEventListener('keydown', function h(e) { if (e.key === 'ArrowDown') { document.removeEventListener('keydown', h, true); requestAnimationFrame(tick); setTimeout(() => window.__trace.push('t0:' + (document.activeElement?.closest('.ssg-header-filter-cell') ? 'F' : 'T')), 0) } }, true)
    })
    await page.keyboard.press('ArrowDown')
    await page.waitForTimeout(500)
    const tr = await page.evaluate(() => window.__trace)
    // 最初に T になった時刻
    console.log(i, tr.slice(0, 12).join(' '))
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('Escape')
  }
  // 30ms / 60ms / 100ms 後に打つ
  for (const gap of [0, 20, 40, 80, 120]) {
    await page.locator(`.ssg-header-filter-cell[data-ssg-header-filter-key="${key}"] input`).click()
    await page.keyboard.press('ArrowDown')
    await page.waitForTimeout(gap)
    await page.keyboard.type('Z')
    await page.waitForTimeout(150)
    const r = await page.evaluate(() => (document.activeElement?.closest('.ssg-header-filter-cell') ? 'FIELD' : document.activeElement?.className.slice(0, 25)) + ' val=' + JSON.stringify(document.activeElement?.value ?? null))
    console.log(`gap ${gap}ms → Z went to`, r)
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await page.locator(`.ssg-header-filter-cell[data-ssg-header-filter-key="${key}"] input`).fill('')
    await page.locator(`.ssg-header-filter-cell[data-ssg-header-filter-key="${key}"] input`).press('Enter')
    await page.waitForTimeout(800)
  }
  await browser.close()
})()
