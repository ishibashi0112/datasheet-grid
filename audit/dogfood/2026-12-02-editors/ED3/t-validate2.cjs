const { open, shot, getRow, cell, show } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('http://localhost:5653/?limit=mark')
  const tips = () => page.evaluate(() => [...document.querySelectorAll('.ssg-tooltip')].filter(t => getComputedStyle(t).visibility !== 'hidden' && +getComputedStyle(t).opacity > 0).map(t => t.innerText))
  const info = await page.evaluate(() => [...document.querySelectorAll('[data-pane=center][data-row-key] [data-ssg-col-key="labels"]')].slice(0, 20).map(c => [c.closest('[data-row-key]').getAttribute('data-row-key'), c.getAttribute('aria-invalid'), c.getAttribute('aria-description'), c.querySelector('.ssg-multi-select-chips')?.scrollWidth > c.querySelector('.ssg-multi-select-chips')?.clientWidth]))
  console.log(JSON.stringify(info))
  for (const id of [1, 9, 2]) {
    const b = await cell(page, id, 'labels').boundingBox()
    await page.mouse.move(b.x + 40, b.y + 18, { steps: 5 }); await page.waitForTimeout(1500)
    console.log('hover row', id, JSON.stringify(await tips()))
    await page.mouse.move(10, 10, { steps: 3 }); await page.waitForTimeout(500)
  }
  // キーボードでアクティブセルにしたとき
  await cell(page, 2, 'labels').click(); await page.waitForTimeout(300)
  await page.keyboard.press('ArrowUp'); await page.waitForTimeout(1200)
  console.log('keyboard active row1', JSON.stringify(await tips()))
  const b = await cell(page, 1, 'labels').boundingBox()
  await page.screenshot({ path: __dirname + '/shots/validate-tip.png', clip: { x: b.x - 20, y: b.y - 70, width: 480, height: 130 } })
  // 題名の列(text)で同じ: 切れている + エラー → 比較のために title に validate は無いのでスキップ
  await browser.close()
})()
