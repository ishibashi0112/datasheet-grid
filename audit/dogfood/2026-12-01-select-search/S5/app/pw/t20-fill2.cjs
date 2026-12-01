// フィルハンドル: 職員コードの連続データ(select の列)。候補版と 1.6.0 を比べる
const { open, clickCell, cellBox, rowData, shot, SOLID160 } = require('./lib.cjs')
const which = process.argv[2] ?? 'cand'
;(async () => {
  const { browser, page } = which === 'v160' ? await open(SOLID160.url, { dist: SOLID160.dist }) : await open('http://localhost:5615/')
  await clickCell(page, 3, 'staffId')
  await page.evaluate(() => navigator.clipboard.writeText('E0042'))
  await page.keyboard.press('Control+v')
  await page.waitForTimeout(150)
  const r0 = await rowData(page, 2)
  console.log(which, 'row3', r0.staffId, r0.dept)
  const target = await page.locator(`.ssg-body-row[data-row-key="6"] [data-ssg-col-key="staffId"]`).first().boundingBox()
  const hb = await page.locator('.ssg-fill-handle').first().boundingBox()
  console.log('handle', JSON.stringify(hb), 'target', JSON.stringify(target))
  await page.mouse.move(hb.x + 2, hb.y + 2)
  await page.mouse.down()
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 8 })
  await page.waitForTimeout(100)
  await shot(page, `96-fill-${which}`)
  await page.mouse.up()
  await page.waitForTimeout(200)
  const rs = []
  for (let i = 2; i < 6; i++) { const r = await rowData(page, i); rs.push(`${r.staffId}/${r.dept}/${r.kubun}/${r.wage}`) }
  console.log(which, 'fill', JSON.stringify(rs))
  console.log('cells', await page.evaluate(() => [3,4,5,6].map((k) => document.querySelector(`.ssg-body-row[data-row-key="${k}"] [data-ssg-col-key="staffId"]`)?.textContent)))
  await browser.close()
})()
