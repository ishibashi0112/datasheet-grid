// マウスを使わずキーボードだけで欄と表を行き来する
const { open, state, counts, logLen, active, activeCell } = require('./common.cjs')
const label = process.argv[2] || 'dev'
;(async () => {
  const { browser, page, logs } = await open()
  const where = async (tag) => {
    const a = await active(page)
    const c = await activeCell(page)
    const pop = await page.evaluate(() => !!document.querySelector('.ssg-filter-popover, [role=dialog]'))
    console.log(`  ${tag.padEnd(34)} focus=${a && (a.hf ? `欄[${a.hf}] ${a.tag}${a.aria ? ' "' + a.aria + '"' : ''}` : `${a.tag}.${String(a.cls).split(' ')[0]}${a.aria ? ' "' + a.aria + '"' : ''}`)} active=${c ? `r${c.row} c${c.col} '${c.text}'` : '-'}${pop ? ' [popover]' : ''}`)
  }
  // ページの外の入力欄から Tab でグリッドへ
  await page.getByTestId('outside-input').focus()
  await where('外の入力欄')
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Tab')
    await where(`Tab ${i + 1}`)
    const a = await active(page)
    if (a && /ssg-shell/.test(String(a.cls))) break
  }
  await page.keyboard.press('Control+Home')
  await where('Ctrl+Home')
  await page.keyboard.press('ArrowRight')
  await where('→')
  await page.keyboard.press('ArrowUp')
  await where('↑ (1 行目から)')
  await page.keyboard.type('2025-04-0')
  await where('打つ 2025-04-0')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(400)
  await where('Esc')
  console.log('    filters after Esc:', JSON.stringify((await state(page)).columnFilters))
  await page.keyboard.press('ArrowUp')
  await where('↑ もう一度')
  await page.keyboard.type('>=2025-12-1')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(400)
  await where('打つ >=2025-12-1 + Enter')
  console.log('    filters:', JSON.stringify((await state(page)).columnFilters), 'shown', (await counts(page)).shown)
  // Tab で欄を順に
  for (let i = 0; i < 9; i++) {
    await page.keyboard.press('Tab')
    await where(`欄の中で Tab ${i + 1}`)
    const a = await active(page)
    if (!a || !a.hf) break
  }
  // 表から ↑ で金額の欄へ
  await page.keyboard.press('Control+Home')
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight')
  await where('表 → 金額の列')
  await page.keyboard.press('ArrowUp')
  await where('↑')
  await page.keyboard.type('>500000')
  await page.keyboard.press('ArrowDown')
  await page.waitForTimeout(500)
  await where('打つ >500000 + ↓')
  console.log('    filters:', JSON.stringify((await state(page)).columnFilters.amount), 'shown', (await counts(page)).shown)
  // Shift+Tab
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Shift+Tab')
  await where('金額の欄で Shift+Tab')
  // 明細番号の欄(最初の欄)まで戻って Shift+Tab
  for (let i = 0; i < 6; i++) {
    const a = await active(page)
    if (a && a.hf === 'id') break
    await page.keyboard.press('Shift+Tab')
  }
  await where('最初の欄')
  await page.keyboard.press('Shift+Tab')
  await where('最初の欄で Shift+Tab')
  // Alt+↓ でフィルター画面
  await page.keyboard.press('ArrowUp')
  await where('↑')
  await page.keyboard.press('Alt+ArrowDown')
  await page.waitForTimeout(600)
  await where('Alt+↓')
  await page.screenshot({ path: `../shots/t2-altdown-${label}.png` })
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)
  await where('Esc (フィルター画面)')
  // 編集: 表に戻って金額を書き換える
  await page.keyboard.press('ArrowDown')
  await where('↓')
  const before = await page.evaluate(() => window.__app.grid().getChanges().rowCount)
  await page.keyboard.type('123')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(500)
  await where('打つ 123 + Enter (編集)')
  console.log('    changes:', before, '->', await page.evaluate(() => window.__app.grid().getChanges().rowCount), 'shown', (await counts(page)).shown, 'filter amount', JSON.stringify((await state(page)).columnFilters.amount))
  // Tab でグリッドから出る
  await page.keyboard.press('Tab')
  await where('Tab (グリッドの外へ?)')
  await page.keyboard.press('Shift+Tab')
  await where('Shift+Tab (戻る)')
  console.log('console:', logs.length ? logs.join('\n') : '(なし)')
  await browser.close()
})()
