const { open, shot, getRow, changes, cell, show } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open()
  const log = (...a) => console.log(...a)
  const dragFill = async (fromId, col, toId) => {
    await cell(page, fromId, col).click(); await page.waitForTimeout(150)
    const h = await page.locator('.ssg-fill-handle').boundingBox()
    const t = await cell(page, toId, col).boundingBox()
    await page.mouse.move(h.x + 4, h.y + 4); await page.mouse.down()
    await page.mouse.move(h.x + 4, t.y + t.height / 2, { steps: 12 }); await page.waitForTimeout(200)
    const tip = await page.evaluate(() => document.querySelector('.ssg-fill-tooltip')?.textContent)
    await page.mouse.up(); await page.waitForTimeout(300)
    return tip
  }
  const snap = (col, a, b) => page.evaluate(({ col, a, b }) => { const by = new Map(window.__app.rows().map(r => [r.id, r])); const o = []; for (let i = a; i <= b; i++) o.push(by.get(i)[col]); return o }, { col, a, b })
  log('labels before', JSON.stringify(await snap('labels', 1, 6)))
  log('tip', await dragFill(1, 'labels', 6))
  log('labels after', JSON.stringify(await snap('labels', 1, 6)))
  log('shared?', await page.evaluate(() => { const by = new Map(window.__app.rows().map(r => [r.id, r])); return [by.get(1).labels === by.get(2).labels, by.get(2).labels === by.get(3).labels] }))
  // 1 行だけ直す(行 4 のラベルから「バグ」を外す)
  await cell(page, 4, 'labels').click(); await page.keyboard.press('Enter'); await page.waitForTimeout(250)
  await page.keyboard.press('Home'); await page.keyboard.press('Space'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  log('after edit r4', JSON.stringify(await snap('labels', 1, 6)))
  // 利用側のコードが配列を書き換えた場合(push)にほかの行へ漏れないか
  log('mutation leak', await page.evaluate(() => { const by = new Map(window.__app.rows().map(r => [r.id, r])); const a = by.get(5).labels; a.push('__x'); const leak = by.get(6).labels.includes('__x') || by.get(1).labels.includes('__x'); a.pop(); return leak }))
  log('changes', JSON.stringify((await changes(page)).rows.map(r => [r.rowKey, r.columnKeys])))
  // 日付・日時のフィル
  log('due before', JSON.stringify(await snap('due', 1, 5)))
  log('tip due', await dragFill(1, 'due', 5))
  log('due after', JSON.stringify(await snap('due', 1, 5)))
  log('dt before', JSON.stringify(await snap('updatedAt', 1, 5)))
  log('tip dt', await dragFill(1, 'updatedAt', 5))
  log('dt after', JSON.stringify(await snap('updatedAt', 1, 5)))
  // 2 つの日時から(分の直線)
  await cell(page, 1, 'updatedAt').click()
  await page.keyboard.down('Shift'); await cell(page, 2, 'updatedAt').click(); await page.keyboard.up('Shift')
  {
    const h = await page.locator('.ssg-fill-handle').boundingBox(); const t = await cell(page, 6, 'updatedAt').boundingBox()
    await page.mouse.move(h.x + 4, h.y + 4); await page.mouse.down(); await page.mouse.move(h.x + 4, t.y + 18, { steps: 12 }); await page.mouse.up(); await page.waitForTimeout(300)
  }
  log('dt 2-src after', JSON.stringify(await snap('updatedAt', 1, 6)))
  // 元に戻す ×3
  for (let i = 0; i < 3; i++) { await page.keyboard.press('Control+z'); await page.waitForTimeout(200) }
  log('after 3 undo dt', JSON.stringify(await snap('updatedAt', 1, 6)), 'due', JSON.stringify(await snap('due', 1, 5)))
  await shot(page, 'fill2')
  log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
