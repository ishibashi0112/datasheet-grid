// 1 行目を打ち始めの編集中に ↑ / 2 行目で ↑(1.16 と比べる)
const { open, active, activeCell } = require('./common.cjs')
const q = process.argv[2] || ''
;(async () => {
  const { browser, page, logs } = await open(q)
  const focusDesc = async () => page.evaluate(() => { const a = document.activeElement; return `${a.tagName}.${String(a.className).split(' ')[0]} "${a.getAttribute('aria-label') ?? ''}"` })
  const cellText = (row, key) => page.evaluate(({ row, key }) => document.querySelector(`.ssg-body-row[aria-rowindex="${row}"] [data-ssg-col-key=${key}]`)?.textContent, { row, key })
  for (const n of [0, 1]) {
    await page.locator('.ssg-body-cell[data-ssg-col-key=amount]').nth(n).click()
    const ri = await page.evaluate(() => document.querySelector('.ssg-body-cell[data-ssg-col-key=amount][aria-selected=true], .ssg-body-cell--active')?.closest('[aria-rowindex]')?.getAttribute('aria-rowindex'))
    await page.keyboard.type('777')
    await page.keyboard.press('ArrowUp')
    await page.waitForTimeout(300)
    console.log(process.env.BASE, q, `row#${n} 打ち始め 777 + ↑ →`, await focusDesc(), 'activeCell', JSON.stringify(await activeCell(page)))
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape')
    await page.waitForTimeout(200)
  }
  console.log(logs.join('\n'))
  await browser.close()
})()
