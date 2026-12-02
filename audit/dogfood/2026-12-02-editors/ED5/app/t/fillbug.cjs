const { open, shot, clickCell, rowOf } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open(process.env.Q || '', { width: Number(process.env.W || 1400) })
  const col = process.env.COL || 'createdAt'
  await clickCell(page, 'b5', col)
  const hb = await page.locator('.ssg-fill-handle').first().boundingBox()
  const gridBox = await page.locator('.ssg-scroll-container').boundingBox()
  console.log('handle', JSON.stringify(hb), 'scroll container', JSON.stringify(gridBox))
  const el = await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e && (e.className || e.tagName) }, [hb.x + hb.width / 2, hb.y + hb.height / 2])
  console.log('element at handle center:', el)
  await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2); await page.mouse.down()
  await page.mouse.move(hb.x + hb.width / 2, hb.y + 36 * 2, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(300)
  console.log('after drag: b6', (await rowOf(page, 'b6'))[col], 'b7', (await rowOf(page, 'b7'))[col])
  // 普通の貼り付け
  await page.evaluate(() => navigator.clipboard.writeText('貼り付けテスト'))
  await clickCell(page, 'b10', 'title'); await page.keyboard.press('Control+v'); await page.waitForTimeout(400)
  console.log('paste text into b10.title:', (await rowOf(page, 'b10')).title)
  await clickCell(page, 'b11', 'title'); await page.keyboard.press('Control+v'); await page.waitForTimeout(400)
  console.log('2nd paste into b11.title:', (await rowOf(page, 'b11')).title)
  // コピー
  await clickCell(page, 'b12', 'title'); await page.keyboard.press('Control+c'); await page.waitForTimeout(300)
  console.log('copy b12:', await page.evaluate(() => navigator.clipboard.readText()))
  // 打って編集
  await clickCell(page, 'b13', 'title'); await page.keyboard.type('abc'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  console.log('type b13:', (await rowOf(page, 'b13')).title)
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !/UNSTABLE_LIST|^  (in|at) /.test(l)).map((l) => l.slice(0, 300)).join('\n'))
  await browser.close()
})()
