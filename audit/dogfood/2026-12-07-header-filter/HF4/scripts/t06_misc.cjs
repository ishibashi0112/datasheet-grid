const L = require('./lib.cjs')
async function ask(page, text) {
  const n0 = await page.evaluate(() => window.__hf4.askLog.length)
  await page.locator('.ssg-ask-input').fill(text)
  await page.locator('.ssg-ask-input').press('Enter')
  for (let i = 0; i < 50; i++) {
    if ((await page.evaluate(() => window.__hf4.askLog.length)) > n0) break
    await L.sleep(100)
  }
  await L.settle(page, 1200)
}
;(async () => {
  const { browser, page, logs } = await L.open('?nofail=1')
  await L.settle(page)
  // 1. 2 つ目のある列があるときに「条件をすべて外して」
  await page.evaluate(() => window.__hf4.gridRef.current.applyState({ filters: { globalText: '', columnFilters: {
    sales: { kind: 'numberSet', condition: { mode: 'comparison', operator: '<', value: 100000 }, set: null, second: { join: 'or', condition: { mode: 'comparison', operator: '>=', value: 3000000 } } },
    orderCount: { kind: 'number', raw: '10 以上', parsed: { mode: 'comparison', operator: '>=', value: 10 } },
  } } }))
  await L.settle(page, 1200)
  await ask(page, '条件をすべて外して')
  console.log('1. after 条件をすべて外して:', JSON.stringify((await L.state(page)).filters.columnFilters))
  console.log('   bar:', (await page.locator('.ssg-ask').innerText()).split('\n').slice(-12).join(' ⏎ '))
  await page.screenshot({ path: '../shots/t06-ai-clearall.png', clip: { x: 0, y: 30, width: 1240, height: 260 } })
  // 2. AI → 元に戻す で欄も戻るか
  await page.locator('[data-testid="clear-all"]').click(); await L.settle(page, 1000)
  await L.cellInput(page, 'orderCount').click(); await page.keyboard.type('5'); await page.keyboard.press('Enter'); await L.settle(page, 1000)
  await ask(page, '注文 10 回以上の大阪の顧客')
  console.log('2. after AI: orderCount field', await L.cellInput(page, 'orderCount').inputValue(), 'face', await L.hfCell(page, 'orderCount').locator('.ssg-header-filter-operator-face').innerText())
  await page.locator('.ssg-ask').getByRole('button', { name: '元に戻す' }).click()
  await L.settle(page, 1200)
  console.log('   after undo: orderCount field', await L.cellInput(page, 'orderCount').inputValue(), 'face', await L.hfCell(page, 'orderCount').locator('.ssg-header-filter-operator-face').innerText(), 'state', JSON.stringify((await L.state(page)).filters.columnFilters))
  // 3. キー: 欄の無い列(メモ)・行番号の列で ↑
  await page.locator('[data-testid="clear-all"]').click(); await L.settle(page, 1000)
  const memo = page.locator('[role="row"][aria-rowindex="3"] [aria-colindex="14"]')
  await memo.scrollIntoViewIfNeeded()
  await memo.click()
  console.log('3. click memo row1:', await L.barCell(page))
  await page.keyboard.press('ArrowUp')
  console.log('   ↑ on memo:', await L.focusDesc(page), await L.barCell(page))
  await page.keyboard.press('Home')
  await page.keyboard.press('ArrowUp')
  console.log('   Home, ↑:', await L.focusDesc(page), await L.barCell(page))
  // 4. 要約・選ぶ型のボタンで Alt+↓ / Enter / Space / Esc
  await page.keyboard.press('Escape')
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowUp')
  console.log('4. on prefecture field:', await L.focusDesc(page))
  await page.keyboard.press('Enter')
  await L.sleep(500)
  console.log('   Enter on choice button → popover?', await page.locator('.ssg-filter-popover').count(), await L.focusDesc(page))
  await page.keyboard.press('Escape'); await L.sleep(300)
  console.log('   Esc →', await L.focusDesc(page))
  await page.keyboard.press('Space'); await L.sleep(500)
  console.log('   Space → popover?', await page.locator('.ssg-filter-popover').count())
  await page.keyboard.press('Escape'); await L.sleep(300)
  await page.keyboard.press('Alt+ArrowDown'); await L.sleep(500)
  console.log('   Alt+↓ → popover?', await page.locator('.ssg-filter-popover').count())
  // フィルター画面で 2 つ選んで適用 → ボタンの文字 → フォーカスはボタンに戻るか
  const pop = page.locator('.ssg-filter-popover')
  await pop.locator('label', { hasText: '（すべて）' }).click().catch(() => {})
  await pop.locator('label', { hasText: '東京都' }).click()
  await pop.locator('label', { hasText: '大阪府' }).click()
  await pop.getByRole('button', { name: '適用' }).click()
  await L.settle(page, 1200)
  console.log('   after apply: button', await L.hfCell(page, 'prefecture').innerText(), 'focus', await L.focusDesc(page), 'desc', JSON.stringify((await L.state(page)).filters.columnFilters.prefecture), 'SQL', (await L.lastOk(page)).sql.split('\n').slice(1).join(' '))
  // 5. 最後の欄で Tab → 表の 1 行目の最初の列
  await L.cellInput(page, 'owner').click()
  await page.keyboard.press('Tab')
  console.log('5. Tab from last field:', await L.focusDesc(page), await L.barCell(page))
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
