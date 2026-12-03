const { open, cell, getRow } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open()
  for (const [id, t] of [[1, '"バグ\nUI"\r\n'], [2, 'バグ;UI'], [3, 'バグ・UI'], [4, 'バグ / UI'], [5, 'バグ、、UI'], [6, '、バグ、']]) {
    await page.evaluate((t) => navigator.clipboard.writeText(t), t)
    await cell(page, id, 'labels').click(); await page.keyboard.press('Control+v'); await page.waitForTimeout(250)
    console.log(JSON.stringify(t), '→', JSON.stringify((await getRow(page, id)).labels), '| row2 labels', id === 1 ? JSON.stringify((await getRow(page, 2)).labels) : '')
  }
  await browser.close()
})()
