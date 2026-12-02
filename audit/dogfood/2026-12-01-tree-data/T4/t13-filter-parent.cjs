const { open, focusInfo, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('/?depth=all')
  await page.fill('.ssg-bar-input', '流動資産')
  await page.waitForTimeout(700)
  const cells = await page.evaluate(() => {
    const r = document.querySelector('.ssg-body-row[data-pane="center"][data-row-key="115"]')
    return [...r.querySelectorAll('[data-ssg-col-key]')].map((c) => `${c.getAttribute('data-ssg-col-key')} ro=${c.getAttribute('aria-readonly')} cls=${c.className.replace('ssg-body-cell', '').trim()} html=${c.innerHTML.slice(0, 120)}`)
  })
  console.log(cells.join('\n'))
  // キーボードで 115 の借方へ
  await page.keyboard.press('Tab') // フィルター欄 → グリッドへ
  await page.keyboard.press('ArrowRight')
  for (const key of ['ArrowDown', 'ArrowDown', 'ArrowRight', 'ArrowRight']) await page.keyboard.press(key)
  await page.waitForTimeout(200)
  console.log(JSON.stringify(await focusInfo(page)))
  await page.keyboard.type('5000')
  await page.waitForTimeout(200)
  console.log('打った後', JSON.stringify(await focusInfo(page)))
  await page.keyboard.press('Enter')
  await page.waitForTimeout(300)
  console.log('行 115', JSON.stringify(await page.evaluate(() => window.__rows.find((r) => r.id === '115'))))
  await browser.close()
})()
