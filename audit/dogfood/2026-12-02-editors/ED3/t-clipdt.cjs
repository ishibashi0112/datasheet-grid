const { open, getRow, cell, show } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open()
  const cases = ['2026/12/5 9:30:00', '2026/12/5 9:30:15', '2026/12/5 9:30 PM', '2026/12/05 21:30', '12/5/2026 9:30', '2026-12-05 9時30分', '2026-12-05　09:30', 'Dec 5, 2026 9:30']
  let id = 1
  await page.evaluate((t) => navigator.clipboard.writeText(t), cases.join('\r\n') + '\r\n')
  await cell(page, 1, 'updatedAt').click(); await page.keyboard.press('Control+v'); await page.waitForTimeout(400)
  for (const c of cases) { console.log(JSON.stringify(c), '→', JSON.stringify((await getRow(page, id)).updatedAt)); id++ }
  console.log('row9 untouched', (await getRow(page, 9)).updatedAt)
  await browser.close()
})()
