const { open, clickCell, rowOf } = require('./lib.cjs')
const pre = process.argv[2] || 'none'
;(async () => {
  const { browser, page } = await open('', {})
  if (pre.includes('del')) { await clickCell(page, 'b26', 'attendees'); await page.keyboard.press('Delete'); await page.waitForTimeout(200) }
  if (pre.includes('ctrld')) { await clickCell(page, 'b20', 'attendees'); await page.keyboard.down('Shift'); await clickCell(page, 'b23', 'attendees'); await page.keyboard.up('Shift'); await page.keyboard.press('Control+d'); await page.waitForTimeout(300) }
  if (pre.includes('semi')) { await clickCell(page, 'b24', 'date'); await page.keyboard.press('Control+;'); await page.waitForTimeout(250) }
  if (pre.includes('copy')) { await clickCell(page, 'b1', 'attendees'); await page.keyboard.press('Control+c'); await page.waitForTimeout(250) }
  if (pre.includes('paste')) { await page.evaluate(() => navigator.clipboard.writeText('佐藤 太郎')); await clickCell(page, 'b3', 'attendees'); await page.keyboard.press('Control+v'); await page.waitForTimeout(300) }
  const s0 = (await rowOf(page, 'b30')).attendees
  await clickCell(page, 'b30', 'attendees'); await page.keyboard.press('Control+x'); await page.waitForTimeout(150)
  await clickCell(page, 'b32', 'attendees'); await page.keyboard.press('Control+v'); await page.waitForTimeout(400)
  console.log(pre, 'src', JSON.stringify(s0), '→', JSON.stringify((await rowOf(page, 'b30')).attendees), 'dst', JSON.stringify((await rowOf(page, 'b32')).attendees))
  await browser.close()
})()
