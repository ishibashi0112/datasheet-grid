const { open, shot, cell, show } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('http://localhost:5653/', { dsf: 2 })
  const crop = async (name, el, pad = { l: 10, t: 10, w: 320, h: 300 }) => {
    const b = await el.boundingBox()
    await page.screenshot({ path: __dirname + '/shots/' + name + '.png', clip: { x: Math.max(0, b.x - pad.l), y: Math.max(0, b.y - pad.t), width: pad.w, height: pad.h } })
  }
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') { await page.getByTestId('dark').click(); await page.waitForTimeout(300) }
    await crop(`v-${theme}-cells`, cell(page, 1, 'labels'), { l: 10, t: 50, w: 640, h: 260 })
    await cell(page, 1, 'labels').click(); await page.keyboard.press('Enter'); await page.waitForTimeout(400)
    await crop(`v-${theme}-ms-editor`, cell(page, 1, 'labels'), { l: 10, t: 10, w: 300, h: 300 })
    await page.keyboard.press('Escape')
    await cell(page, 1, 'assignees').click(); await page.keyboard.press('Enter'); await page.waitForTimeout(300); await page.keyboard.type('た'); await page.waitForTimeout(300)
    await crop(`v-${theme}-ms-search`, cell(page, 1, 'assignees'), { l: 10, t: 10, w: 300, h: 300 })
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape')
    await cell(page, 2, 'due').click(); await page.keyboard.press('Enter'); await page.waitForTimeout(400)
    await crop(`v-${theme}-calendar`, cell(page, 2, 'due'), { l: 60, t: 10, w: 300, h: 320 })
    await page.locator('[role=dialog] .ssg-dp-nav-title').click(); await page.waitForTimeout(200)
    await crop(`v-${theme}-calendar-months`, cell(page, 2, 'due'), { l: 60, t: 10, w: 300, h: 320 })
    await page.keyboard.press('Escape')
    await cell(page, 2, 'updatedAt').click(); await page.keyboard.press('Enter'); await page.waitForTimeout(400)
    await crop(`v-${theme}-datetime`, cell(page, 2, 'updatedAt'), { l: 160, t: 10, w: 340, h: 360 })
    await page.keyboard.press('Escape')
    // ツールチップ(チップが切れているセル)
    await cell(page, 1, 'labels').hover(); await page.waitForTimeout(1200)
    await page.mouse.move(700, 160); await page.waitForTimeout(1200)
    await crop(`v-${theme}-tooltip`, cell(page, 1, 'labels'), { l: 10, t: 10, w: 460, h: 140 })
    await page.mouse.move(20, 20)
  }
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
