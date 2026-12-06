const { open, shot, st, hit } = require('./lib.cjs')
const out = (...a) => console.log(...a.map(x => typeof x === 'string' ? x : JSON.stringify(x)))
;(async () => {
  const { browser, page, logs } = await open(`?mode=label&n=${process.argv[2] || 100000}`, { dsf: 1 })
  const sc = await page.evaluate(() => { const b = document.querySelector('.ssg-scroll-container').getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height } })
  await page.mouse.move(sc.x + 600, sc.y + 300)
  for (const dy of [200, 1000]) {
    await page.mouse.wheel(0, dy)
    await page.waitForTimeout(500)
    await shot(page, 'label-scroll-' + dy)
    const info = await page.evaluate(() => {
      const band = [...document.querySelectorAll('.ssg-label-row, [class*="label-row"]')].map(e => { const b = e.getBoundingClientRect(); return e.className.slice(0, 60) + ' y=' + Math.round(b.y) + ' h=' + Math.round(b.height) })
      const contents = [...document.querySelectorAll('.ssg-cell-span-content')].map(e => { const b = e.getBoundingClientRect(); const cell = e.closest('.ssg-body-cell'); return cell.getAttribute('data-ssg-col-key') + ':' + e.textContent.slice(0, 10) + ' y=' + Math.round(b.y) + ' h=' + Math.round(b.height) + ' top=' + e.style.top }).filter(s => !s.includes('y=-'))
      return { band: band.slice(0, 6), contents: contents.slice(0, 8) }
    })
    out(dy, info)
  }
  // 帯の下のすぐの所を押す
  const h = await hit(page, sc.x + 120, sc.y + 40 + 36 + 10)
  out('hit below band', h)
  out(logs.filter(l => !l.includes('vite') && !l.includes('DevTools') && !l.includes('auto-height')))
  await browser.close()
})()
