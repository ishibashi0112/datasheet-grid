const { open, verifyView } = require('./lib.cjs')
const q = process.argv[2] || 'fail=0'
;(async () => {
  const { browser, page, logs } = await open(q)
  const colX = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.ssg-header-cell[data-ssg-col-key]')].map((h) => { const r = h.getBoundingClientRect(); return [h.getAttribute('data-ssg-col-key'), r.x + r.width / 2] })))
  const rowY = async (k) => page.evaluate((k) => { const e = document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${k}"]`); const r = e.getBoundingClientRect(); return r.y + r.height / 2 }, k)
  const res = []
  // 範囲 S3 の時間帯 〜 S10 の担当
  await page.mouse.click(colX.slot, await rowY('S3')); await page.keyboard.down('Shift'); await page.mouse.click(colX.staff, await rowY('S10')); await page.keyboard.up('Shift')
  res.push(['sel', await page.evaluate(() => JSON.stringify(window.__app.grid().getSelection()))])
  const sc = await page.$('.ssg-scroll-container'); const b = await sc.boundingBox(); await page.mouse.move(b.x + 500, b.y + 300)
  let v = await verifyView(page, { checkSelection: true }); res.push(['initial', v.checked, v.nProblems, v.problems.slice(0, 3)])
  for (let k = 0; k < 30; k++) { await page.mouse.wheel(0, 150); await page.waitForTimeout(30); if (k % 6 === 5) { await page.waitForTimeout(150); v = await verifyView(page, { checkSelection: true }); res.push([`down ${k}`, v.scrollTop, v.nProblems, v.problems.slice(0, 3)]) } }
  for (let k = 0; k < 30; k++) { await page.mouse.wheel(0, -150); await page.waitForTimeout(30); if (k % 6 === 5) { await page.waitForTimeout(150); v = await verifyView(page, { checkSelection: true }); res.push([`up ${k}`, v.scrollTop, v.nProblems, v.problems.slice(0, 3)]) } }
  await page.screenshot({ path: 'shots/18-sel-after-scroll.png' })
  // 店舗の結合を選んで遠くへ飛んで戻る
  await page.mouse.click(colX.store, await rowY('S5')); await page.waitForTimeout(1200)
  for (const t of [5000, 17000, 18100, 40000, 300, 0]) { await page.evaluate((t) => { document.querySelector('.ssg-scroll-container').scrollTop = t }, t); await page.waitForTimeout(300); v = await verifyView(page, { checkSelection: true }); res.push([`store sel jump ${t}`, v.scrollTop, v.nProblems, v.problems.slice(0, 3)]) }
  await page.evaluate(() => { document.querySelector('.ssg-scroll-container').scrollTop = 17700 }); await page.waitForTimeout(300)
  await page.screenshot({ path: 'shots/19-store-sel-boundary.png' })
  for (const r of res) console.log(JSON.stringify(r))
  await browser.close()
})()
