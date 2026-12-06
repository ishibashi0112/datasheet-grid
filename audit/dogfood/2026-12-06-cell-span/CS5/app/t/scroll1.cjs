const { open, verifyView } = require('./lib.cjs')
;(async () => {
  const q = process.argv[2] || 'fail=0'
  const { browser, page, logs } = await open(q)
  const results = []
  const sc = await page.$('.ssg-scroll-container')
  const box = await sc.boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  let r = await verifyView(page); results.push(['initial', r.checked, r.nProblems, r.problems.slice(0, 3)])
  // 少しずつ(ホイール 120px × 40)
  for (let k = 0; k < 40; k++) {
    await page.mouse.wheel(0, 120)
    await page.waitForTimeout(40)
    if (k % 5 === 4) { await page.waitForTimeout(150); r = await verifyView(page); results.push([`wheel ${k + 1}`, r.scrollTop, r.checked, r.nProblems, r.problems.slice(0, 3)]) }
  }
  await page.screenshot({ path: 'shots/02-after-wheel.png' })
  // 大きく飛ぶ
  for (const top of [9000, 17950, 18010, 54321, 100000, 179000, 3000, 0]) {
    await page.evaluate((t) => { document.querySelector('.ssg-scroll-container').scrollTop = t }, top)
    await page.waitForTimeout(350)
    r = await verifyView(page); results.push([`jump ${top}`, r.scrollTop, r.checked, r.nProblems, r.problems.slice(0, 3)])
    if (top === 17950) await page.screenshot({ path: 'shots/03-jump-17950.png' })
  }
  // 上へ少しずつ
  await page.evaluate(() => { document.querySelector('.ssg-scroll-container').scrollTop = 20000 })
  await page.waitForTimeout(300)
  for (let k = 0; k < 30; k++) {
    await page.mouse.wheel(0, -90)
    await page.waitForTimeout(30)
    if (k % 6 === 5) { await page.waitForTimeout(150); r = await verifyView(page); results.push([`wheel up ${k + 1}`, r.scrollTop, r.checked, r.nProblems, r.problems.slice(0, 3)]) }
  }
  await page.screenshot({ path: 'shots/04-wheel-up.png' })
  for (const x of results) console.log(JSON.stringify(x))
  console.log(logs.filter((l) => !l.includes('[vite]')).join('\n'))
  await browser.close()
})()
