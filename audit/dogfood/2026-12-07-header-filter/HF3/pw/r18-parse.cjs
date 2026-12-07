const { open, filterInput, state } = require('./common.cjs')
;(async () => {
  const { browser, page } = await open('?rows=2000')
  const amt = await filterInput(page, 'amount')
  const date = await filterInput(page, 'date')
  const tryIt = async (inp, key, text) => {
    await inp.click(); await page.keyboard.press('Control+A'); await page.keyboard.press('Backspace'); await page.waitForTimeout(350)
    await page.keyboard.type(text); await page.keyboard.press('Enter'); await page.waitForTimeout(250)
    const inv = await inp.getAttribute('aria-invalid')
    const d = (await state(page)).columnFilters[key]
    await page.getByTestId('outside-input').click(); await page.waitForTimeout(150)
    console.log(`${key} ${JSON.stringify(text).padEnd(16)} invalid=${inv ?? '-'} → ${d ? JSON.stringify(d.parsed ?? d.condition) : 'null'} 離れた後 '${await inp.inputValue()}'`)
  }
  for (const t of ['!=0', '<>0', '10〜20', '10~20', '10..', '..20', '≧1000', '-500..-1', '-500', '1e3', ' >= 1,000 ', '1,000..2,000', '20..10', '＝５００', '０', '>', '1000円', '¥1000']) await tryIt(amt, 'amount', t)
  for (const t of ['2025-12-01', '>=12/1', '<=2026/3/31', '!=2025-12-25', '12/1..12/31', '2025/12/1〜2025/12/31', '12月1日', 'R7.12.1', '2025-13-01', '12/1..', '..12/31', '>=２０２５－１２－０１']) await tryIt(date, 'date', t)
  await browser.close()
})()
