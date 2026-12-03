// グリッドでコピー → 別のページ(contenteditable)に Ctrl+V で貼って見た目を撮る
const { open, shot } = require('./lib.cjs')
const base = process.argv[2] || 'http://localhost:5665'
const dark = process.argv[3] === 'dark'
;(async () => {
  const { browser, context, page, logs } = await open(`${base}/?mode=signal`, { dpr: 2 })
  if (dark) { await page.click('[data-testid=dark]'); await page.waitForTimeout(300) }
  await page.click('[data-row-key="1"] [data-ssg-col-key="lendNo"]')
  await page.click('[data-row-key="8"] [data-ssg-col-key="memo"]', { modifiers: ['Shift'] })
  await page.keyboard.press('Control+c')
  await page.waitForTimeout(300)
  await shot(page, `paste-src${dark ? '-dark' : ''}`, { clip: { x: 0, y: 60, width: 1400, height: 450 } })
  const p2 = await context.newPage()
  await p2.goto(`${base}/paste.html`)
  await p2.click('#box')
  await p2.keyboard.press('Control+v')
  await p2.waitForTimeout(300)
  await shot(p2, `paste-result${dark ? '-dark' : ''}`, { fullPage: true })
  console.log(await p2.evaluate(() => document.querySelector('#box').innerHTML.slice(0, 300)))
  await browser.close()
})()
