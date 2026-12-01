// スクロールで行の要素を使い回しても印が正しい行と列に付き続けるか
const L = require('./lib.cjs')
const mode = process.argv[2] || 'signal'
;(async () => {
  const { browser, page, logs } = await L.launch()
  await L.open(page, `?fail=none&rows=${mode}`)
  // 実際の入力で何か所か直す
  await L.pickShift(page, 1, 'd2', '夜')
  await L.pickShift(page, 4, 'd5', '有')
  await L.typeText(page, 3, 'note', '研修')
  // 貼り付け(5 行 × 3 列)
  await L.clickCell(page, 8, 'd3')
  await page.evaluate(() => navigator.clipboard.writeText('夜\t明\t休\n夜\t明\t休\n早\t早\t早\n遅\t遅\t遅\n有\t有\t有'))
  await page.keyboard.press('ControlOrMeta+V')
  await page.waitForTimeout(200)
  await L.checkMarks(page, '貼り付け後')
  // 遠い行もハンドルの applyRows で直す(グリッドが出した変更として追う)
  await page.evaluate(() => {
    const g = window.__app.grid
    g.applyRows((prev) => prev.map((r) => (r.id % 37 === 0 ? { ...r, d20: r.d20 === 'N' ? 'D' : 'N', d31: 'P' } : r)))
  })
  await page.waitForTimeout(200)
  let r = await L.checkMarks(page, 'applyRows 後')
  let ng = 0
  const body = await page.locator('.ssg-body-row[data-pane="center"]').first().boundingBox()
  const mx = body.x + 300, my = body.y + 200
  await page.mouse.move(mx, my)
  // 縦に少しずつ
  for (let i = 0; i < 25; i++) {
    await page.mouse.wheel(0, 90)
    await page.waitForTimeout(60)
    r = await L.checkMarks(page, `縦 +90 × ${i + 1}`)
    if (!r.ok) ng++
  }
  // 縦に大きく
  for (const dy of [3000, 2500, -4000, 6000, -9000, 9000]) {
    await page.mouse.wheel(0, dy)
    await page.waitForTimeout(150)
    r = await L.checkMarks(page, `縦 ${dy}`)
    if (!r.ok) ng++
  }
  // 横に少しずつ
  await page.keyboard.press('ControlOrMeta+Home')
  await page.waitForTimeout(200)
  for (let i = 0; i < 20; i++) {
    await page.mouse.wheel(70, 0)
    await page.waitForTimeout(60)
    r = await L.checkMarks(page, `横 +70 × ${i + 1}`)
    if (!r.ok) ng++
  }
  // 横に大きく・縦も
  for (const [dx, dy] of [[-3000, 0], [3000, 0], [-1500, 1500], [2000, 2000], [-5000, -5000], [800, 5000]]) {
    await page.mouse.wheel(dx, dy)
    await page.waitForTimeout(150)
    r = await L.checkMarks(page, `横 ${dx} 縦 ${dy}`)
    if (!r.ok) ng++
  }
  // キーボードで遠くへ
  for (const key of ['ControlOrMeta+End', 'ControlOrMeta+Home', 'PageDown', 'PageDown', 'PageDown', 'ControlOrMeta+ArrowRight', 'ControlOrMeta+ArrowDown', 'ControlOrMeta+ArrowLeft']) {
    await page.keyboard.press(key)
    await page.waitForTimeout(200)
    r = await L.checkMarks(page, key)
    if (!r.ok) ng++
  }
  console.log('NG の回数', ng)
  console.log(logs.join('\n'))
  await browser.close()
})()
