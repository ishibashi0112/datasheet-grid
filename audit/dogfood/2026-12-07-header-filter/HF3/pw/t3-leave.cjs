// 打ちかけのまま欄を離れたとき・日本語の変換・読めない式
const { open, filterInput, state, counts, logLen, active } = require('./common.cjs')
const label = process.argv[2] || 'dev'
;(async () => {
  const { browser, page, logs } = await open()
  const reset = async () => {
    await page.evaluate(() => window.__app.grid().applyState({ filters: { globalText: '', columnFilters: {} } }))
    await page.waitForTimeout(300)
  }
  const snap = async (tag, key) => {
    const st = await state(page)
    const v = await (await filterInput(page, key)).inputValue().catch(() => '(no input)')
    const a = await active(page)
    console.log(`  ${tag.padEnd(36)} 欄='${v}' 記述子=${JSON.stringify(st.columnFilters[key] ?? null)} focus=${a.hf ? '欄[' + a.hf + ']' : a.tag + '.' + String(a.cls).split(' ')[0]}`)
  }
  const cases = [
    ['↓', async () => page.keyboard.press('ArrowDown')],
    ['Tab', async () => page.keyboard.press('Tab')],
    ['Shift+Tab', async () => page.keyboard.press('Shift+Tab')],
    ['表のセルを押す', async () => page.locator('.ssg-body-cell[data-ssg-col-key=memo]').nth(2).click()],
    ['ほかの欄を押す', async () => (await filterInput(page, 'owner')).click()],
    ['グリッドの外を押す', async () => page.mouse.click(700, 860)],
    ['外の入力欄を押す', async () => page.getByTestId('outside-input').click()],
    ['列見出しを押す(並べ替え)', async () => page.locator('.ssg-header-cell[data-ssg-col-key=date], .ssg-header-cell:has-text("日付")').first().click()],
  ]
  for (const [name, act] of cases) {
    await reset()
    const inp = await filterInput(page, 'amount')
    await inp.click()
    await page.keyboard.type('>=900000', { delay: 10 })
    await act()
    await page.waitForTimeout(30)
    await snap(`${name} (直後)`, 'amount')
    await page.waitForTimeout(500)
    await snap(`${name} (500ms 後)`, 'amount')
  }
  // --- 日本語の変換 ---
  await reset()
  const cdp = await page.context().newCDPSession(page)
  const memo = await filterInput(page, 'memo')
  await memo.click()
  let l0 = await logLen(page)
  await cdp.send('Input.imeSetComposition', { text: 'しんかんせ', selectionStart: 5, selectionEnd: 5 })
  await page.waitForTimeout(600)
  console.log(`  変換中 600ms: 通知 ${(await logLen(page)) - l0} 回, 欄='${await memo.inputValue()}'`)
  await cdp.send('Input.imeSetComposition', { text: '新幹線', selectionStart: 3, selectionEnd: 3 })
  await page.waitForTimeout(600)
  console.log(`  変換中(候補) 600ms: 通知 ${(await logLen(page)) - l0} 回`)
  await cdp.send('Input.insertText', { text: '新幹線' })
  await page.waitForTimeout(100)
  console.log(`  確定 100ms: 通知 ${(await logLen(page)) - l0} 回`)
  await page.waitForTimeout(500)
  console.log(`  確定 600ms: 通知 ${(await logLen(page)) - l0} 回, 記述子 ${JSON.stringify((await state(page)).columnFilters.memo)}, shown ${(await counts(page)).shown}`)
  // 変換中に Enter(確定の Enter)
  await page.keyboard.press('Control+A')
  await page.keyboard.press('Backspace')
  await page.waitForTimeout(500)
  l0 = await logLen(page)
  await cdp.send('Input.imeSetComposition', { text: 'たくしー', selectionStart: 4, selectionEnd: 4 })
  await page.keyboard.press('Enter') // 変換の確定(isComposing の keydown)
  await cdp.send('Input.insertText', { text: 'タクシー' })
  await page.waitForTimeout(50)
  console.log(`  変換を Enter で確定 直後: 通知 ${(await logLen(page)) - l0} 回, 欄='${await memo.inputValue()}'`)
  await page.waitForTimeout(500)
  console.log(`  500ms 後: 通知 ${(await logLen(page)) - l0} 回, 記述子 ${JSON.stringify((await state(page)).columnFilters.memo)}`)
  // 変換中に欄を離れる
  await page.keyboard.press('Control+A')
  await cdp.send('Input.imeSetComposition', { text: 'かいぎ', selectionStart: 3, selectionEnd: 3 })
  await page.locator('.ssg-body-cell[data-ssg-col-key=amount]').nth(1).click()
  await page.waitForTimeout(600)
  await snap('変換中に表を押す', 'memo')
  // 金額の欄で全角の変換
  await reset()
  const amt = await filterInput(page, 'amount')
  await amt.click()
  await cdp.send('Input.imeSetComposition', { text: '＞＝１，０００', selectionStart: 6, selectionEnd: 6 })
  await page.waitForTimeout(500)
  await cdp.send('Input.insertText', { text: '＞＝１，０００' })
  await page.waitForTimeout(500)
  await snap('全角 ＞＝１，０００ 確定', 'amount')
  await page.keyboard.press('Tab')
  await page.waitForTimeout(100)
  await snap('Tab で離れる', 'amount')
  // 読めない式
  await reset()
  await amt.click()
  await page.keyboard.type('>500')
  await page.waitForTimeout(500)
  l0 = await logLen(page)
  await page.keyboard.type('abc')
  await page.waitForTimeout(500)
  const inv = await page.evaluate(() => { const i = document.querySelector('[data-ssg-header-filter-key=amount] input'); return { cls: i.className, aria: i.getAttribute('aria-invalid'), title: i.getAttribute('title'), desc: i.getAttribute('aria-describedby') } })
  const tip = await page.evaluate(() => [...document.querySelectorAll('.ssg-tooltip, [role=tooltip]')].map((t) => t.textContent))
  console.log(`  読めない式 '>500abc': 通知 ${(await logLen(page)) - l0}, ${JSON.stringify(inv)} tooltip=${JSON.stringify(tip)}`)
  await page.screenshot({ path: `../shots/t3-invalid-${label}.png`, clip: { x: 0, y: 130, width: 1400, height: 260 } })
  await snap('読めない式 500ms', 'amount')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(100)
  await snap('読めない式で Enter', 'amount')
  await page.locator('.ssg-body-cell[data-ssg-col-key=memo]').nth(1).click()
  await page.waitForTimeout(200)
  await snap('離れる', 'amount')
  // 日付の読めない式
  const date = await filterInput(page, 'date')
  await date.click()
  await page.keyboard.type('>12/1')
  await page.waitForTimeout(500)
  const invd = await page.evaluate(() => document.querySelector('[data-ssg-header-filter-key=date] input').getAttribute('aria-invalid'))
  await snap(`日付 '>12/1' (aria-invalid=${invd})`, 'date')
  await page.keyboard.press('Control+A')
  await page.keyboard.type('12/1..12/31')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(300)
  await snap("日付 '12/1..12/31' Enter", 'date')
  await page.keyboard.press('Control+A')
  await page.keyboard.type('20251205')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(300)
  await snap("日付 '20251205' Enter", 'date')
  const expD = await page.evaluate(() => window.__rows.filter((r) => r.date === '2025-12-05').length)
  console.log('   shown', (await counts(page)).shown, 'expected', expD)
  console.log('console:', logs.length ? logs.join('\n') : '(なし)')
  await browser.close()
})()
