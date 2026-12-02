const { open, getRow, cell } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open()
  const cases = ['12/5/2026', '12/5/2026 9:30', '12/5/2026 09:30', '2026/12/5', '2026/12/5 9:30']
  await page.evaluate((t) => navigator.clipboard.writeText(t), cases.map(c => c + '\t' + c).join('\n'))
  // 期限(date)と 見積を飛ばすのは困るので、期限 → 見積 ではなく、期限と更新日時を別々に
  await page.evaluate((t) => navigator.clipboard.writeText(t), cases.join('\n'))
  await cell(page, 1, 'due').click(); await page.keyboard.press('Control+v'); await page.waitForTimeout(300)
  await cell(page, 1, 'updatedAt').click(); await page.keyboard.press('Control+v'); await page.waitForTimeout(300)
  for (let i = 1; i <= 5; i++) { const r = await getRow(page, i); console.log(JSON.stringify(cases[i - 1]), 'date →', JSON.stringify(r.due), '| datetime →', JSON.stringify(r.updatedAt)) }
  // エディタに打つ
  await cell(page, 7, 'updatedAt').click(); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  await page.keyboard.press('Control+a'); await page.keyboard.type('12/5/2026 9:30'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  console.log('editor typed 12/5/2026 9:30 →', (await getRow(page, 7)).updatedAt, 'editor open', await page.locator('.ssg-cell-editor').count())
  await page.keyboard.press('Escape')
  await cell(page, 7, 'due').click(); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  await page.keyboard.press('Control+a'); await page.keyboard.type('12/5/2026'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  console.log('editor typed date 12/5/2026 →', (await getRow(page, 7)).due, 'editor open', await page.locator('.ssg-cell-editor').count())
  await browser.close()
})()
