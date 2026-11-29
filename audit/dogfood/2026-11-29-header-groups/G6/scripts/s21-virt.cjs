const L = require('./lib.cjs')
const url = process.argv[2] || 'http://localhost:5606/'
;(async () => {
  const { browser, page, logs, shot } = await L.open(url, { wait: 1500, viewport: { width: 900, height: 700 } })
  const hdr = (label) => page.evaluate((label) => {
    const btns = [...document.querySelectorAll('.ssg-col-group-cell .need-btn')].map((b) => b.closest('.ssg-col-group-cell').dataset.ssgColGroup + '=' + b.textContent)
    const groups = [...document.querySelectorAll('.ssg-col-group-cell')].map((c) => c.dataset.ssgColGroup)
    return label + ' groupsInDOM=' + groups.join(',') + ' btns=' + btns.join(' ') + ' calls=' + window.__g6.renderHeaderCalls
  }, label).then(console.log)
  await hdr('initial')
  let b = await L.rectOf(page, L.groupSel('w2') + ' .need-btn'); await page.mouse.click(b.cx, b.cy); await page.mouse.click(b.cx, b.cy); await page.waitForTimeout(200)
  await hdr('after w2 counter x2')
  // マウスホイールで右端まで
  const body = await L.rectOf(page, '.ssg-scroll-container')
  await page.mouse.move(body.cx, body.cy)
  for (let i = 0; i < 20; i++) { await page.mouse.wheel(200, 0); await page.waitForTimeout(40) }
  await page.waitForTimeout(300)
  await hdr('scrolled right')
  for (let i = 0; i < 20; i++) { await page.mouse.wheel(-200, 0); await page.waitForTimeout(40) }
  await page.waitForTimeout(300)
  await hdr('scrolled back')
  console.log(logs.filter((l) => !l.includes('[debug]') && !/what it means|agent repair|deeper evidence/.test(l)).join('\n'))
  await browser.close()
})()
