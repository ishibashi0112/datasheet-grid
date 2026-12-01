// フィルハンドル: 職員の列(コード E0001)と日の列(臨時業務 TMP-1)を引く
const { open, clickCell, cellBox, listState, rowData, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('http://localhost:5615/')
  const drag = async (fromRow, fromCol, toRow, toCol) => {
    await clickCell(page, fromRow, fromCol)
    const hb = await page.locator('.ssg-fill-handle').first().boundingBox()
    const target = await cellBox(page, toRow, toCol)
    await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2)
    await page.mouse.down()
    await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 8 })
    await page.waitForTimeout(100)
    const tip = await page.evaluate(() => document.querySelector('.ssg-fill-tooltip, [class*="fill"][class*="tip"]')?.textContent)
    await page.mouse.up()
    await page.waitForTimeout(200)
    return tip
  }
  // 職員: 行 1(E0001)を行 4 まで
  const tip1 = await drag(1, 'staffId', 4, 'staffId')
  const rs = []
  for (let i = 0; i < 4; i++) { const r = await rowData(page, i); rs.push(`${r.staffId}/${r.dept}/${r.kubun}/${r.wage}`) }
  console.log('staff fill tip', tip1, JSON.stringify(rs))
  await shot(page, '95-fill-staff')
  console.log('cells', await page.evaluate(() => [1,2,3,4].map((k) => document.querySelector(`.ssg-body-row[data-row-key="${k}"] [data-ssg-col-key="staffId"]`)?.textContent)))
  await page.keyboard.press('Control+z')
  await page.waitForTimeout(150)
  // 日の列: 臨時業務 TMP-1 を作って右へ
  await page.evaluate(() => window.__app.bumpMaster())
  await clickCell(page, 20, 'd1')
  await page.keyboard.type('TMP', { delay: 30 })
  await page.waitForTimeout(150)
  await page.keyboard.press('Enter')
  await page.waitForTimeout(150)
  console.log('row20 d1', (await rowData(page, 19)).d1)
  const tip2 = await drag(20, 'd1', 20, 'd4')
  const r20 = await rowData(page, 19)
  console.log('day fill tip', tip2, JSON.stringify([r20.d1, r20.d2, r20.d3, r20.d4]))
  console.log('cells', await page.evaluate(() => ['d1','d2','d3','d4'].map((k) => document.querySelector(`.ssg-body-row[data-row-key="20"] [data-ssg-col-key="${k}"]`)?.textContent)))
  // 業務コード N-D-3E を下へ
  const tip3 = await drag(9, 'd5', 12, 'd5')
  const vals = []; for (let i = 8; i < 12; i++) vals.push((await rowData(page, i)).d5)
  console.log('d5 fill tip', tip3, JSON.stringify(vals))
  await browser.close()
})()
