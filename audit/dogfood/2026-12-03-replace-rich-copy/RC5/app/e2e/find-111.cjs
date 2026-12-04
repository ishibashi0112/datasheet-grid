// 1.11.0 と比べる: 検索の印が付いた日付のセルが切れるか / 表を外したときの onFindChange
const { open, shot } = require('./lib.cjs')
const base = process.argv[2] || 'http://localhost:5665'
const tag = process.argv[3] || 'x'
;(async () => {
  const { browser, page } = await open(`${base}/?mode=signal`, { dpr: 2 })
  const app = (fn, arg) => page.evaluate(fn, arg)
  await page.click('[data-row-key="1"] [data-ssg-col-key="item"]')
  await page.keyboard.press('Control+f'); await page.keyboard.type('0'); await page.waitForTimeout(500)
  const cut = await app(() => [...document.querySelectorAll('[data-row-key="2"] [data-ssg-col-key="lentAt"], [data-row-key="2"] [data-ssg-col-key="dueAt"], [data-row-key="3"] [data-ssg-col-key="lentAt"]')].map((c) => { const t = c.querySelector('.ssg-find-mark')?.parentElement ?? c; return { text: c.textContent, marks: c.querySelectorAll('.ssg-find-mark').length, cellW: c.clientWidth, inner: [...c.querySelectorAll('*')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => `${e.className}:${e.scrollWidth}>${e.clientWidth}`) } }))
  console.log('日付のセル', JSON.stringify(cut))
  const r = await app(() => document.querySelector('[data-row-key="2"] [data-ssg-col-key="lentAt"]').getBoundingClientRect().toJSON())
  await shot(page, `find111-${tag}`, { clip: { x: Math.max(0, r.x - 10), y: r.y - 10, width: 420, height: 120 } })
  console.log('開いている', JSON.stringify(await app(() => window.__app.findState())))
  await page.click('[data-testid=toggle-grid]'); await page.waitForTimeout(400)
  console.log('表を外した後', JSON.stringify(await app(() => window.__app.findState())))
  await browser.close()
})()
