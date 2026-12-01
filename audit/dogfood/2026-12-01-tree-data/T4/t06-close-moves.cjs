const { open, checkTree, focusInfo, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('/')
  const k = page.keyboard
  const step = async (label, keys) => {
    for (const key of [].concat(keys)) { await k.press(key); await page.waitForTimeout(60) }
    await page.waitForTimeout(250)
    const f = await focusInfo(page)
    const c = await checkTree(page)
    const sel = await page.evaluate(() => JSON.stringify(window.__grid.getSelection?.() ?? null))
    const ac = await page.evaluate(() => JSON.stringify(window.__grid.getActiveCell?.() ?? null))
    console.log(label.padEnd(26), `${f.focus} ${f.rowKey}/${f.col} "${f.text}" L${f.level} exp=${f.expanded} ${f.pos}`, 'sel=' + sel, 'ac=' + ac, c.errors.length ? 'ERR ' + c.errors.slice(0, 3).join(' | ') : '')
    return f
  }
  for (let i = 0; i < 9; i++) await k.press('Tab')
  await step('入る→→', ['ArrowRight', 'ArrowRight'])
  await step('↓↓ 現金及び預金 開く', ['ArrowDown', 'ArrowDown', 'Alt+Shift+ArrowDown'])
  await step('↓ 現金 開く', ['ArrowDown', 'Alt+Shift+ArrowDown'])
  await step('↓↓ 11101-02 → 借方', ['ArrowDown', 'ArrowDown', 'ArrowRight'])
  await step('Shift+↓↓ 範囲', ['Shift+ArrowDown', 'Shift+ArrowDown'])
  // 外へ出て「全部閉じる」
  await step('Shift+Tab ×2 (列を左へ)', ['Shift+Tab', 'Shift+Tab'])
  await step('Shift+Tab (外へ)', ['Shift+Tab'])
  for (let i = 0; i < 10; i++) {
    const t = await page.evaluate(() => document.activeElement?.textContent)
    if (t === '全部閉じる') break
    await k.press('Shift+Tab')
  }
  await step('全部閉じるで Enter', ['Enter'])
  await step('Tab ×7 で戻る', ['Tab', 'Tab', 'Tab', 'Tab', 'Tab', 'Tab', 'Tab'])
  await shot(page, '06-after-collapse')
  await step('→ 科目名', ['ArrowRight'])
  await step('Alt+Shift+↓ 資産を開く', ['Alt+Shift+ArrowDown'])
  await step('↓', ['ArrowDown'])
  // 範囲を作ってから、ハンドルで親を閉じる
  await page.evaluate(() => window.__grid.expandAllTreeRows())
  await page.waitForTimeout(300)
  await step('全部開いた後', [])
  await step('↓×5 → 借方 Shift+↓×3', ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowRight', 'Shift+ArrowDown', 'Shift+ArrowDown', 'Shift+ArrowDown'])
  await page.evaluate(() => window.__grid.setTreeRowOpen('111', false))
  await page.waitForTimeout(300)
  await step('setTreeRowOpen(111,false)', [])
  await page.evaluate(() => window.__grid.setTreeRowOpen('111', true))
  await page.waitForTimeout(300)
  await step('setTreeRowOpen(111,true)', [])
  console.log('treeLog', JSON.stringify(await page.evaluate(() => window.__treeLog)))
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
