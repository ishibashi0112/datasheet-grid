const { open, clickCell, rowOf } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open('', {})
  const res = []
  let i = 40
  for (const [col, text] of [['date', '12/24'], ['date', '2026/12/24'], ['date', '2026年12月24日'], ['date', '20261224'], ['createdAt', '12/7 10:00'], ['createdAt', '2026/12/7 10:00'], ['createdAt', '2026年12月7日 10時'], ['createdAt', '2026-12-07 9:30 PM'], ['createdAt', '2026/12/07 10:00:00'], ['start', '10時'], ['start', '午後3時'], ['start', '3pm'], ['start', '10.30']]) {
    const id = 'b' + i++
    await page.evaluate((t) => navigator.clipboard.writeText(t), text)
    await clickCell(page, id, col); await page.keyboard.press('Control+v'); await page.waitForTimeout(250)
    res.push(`${col.padEnd(10)} ${JSON.stringify(text).padEnd(26)} → ${JSON.stringify((await rowOf(page, id))[col])}`)
  }
  console.log(res.join('\n'))
  await browser.close()
})()
