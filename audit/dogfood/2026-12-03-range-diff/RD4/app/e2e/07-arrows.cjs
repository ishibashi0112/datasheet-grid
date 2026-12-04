const { open, shot, focusInfo, activeCell } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open()
  const main = '.app > .ssg-root'
  // キーボードだけで: Tab で表へ
  await page.mouse.click(700, 20)
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab')
    if ((await focusInfo(page)).includes('セルへの入力')) break
  }
  const log = async (k) => {
    await page.keyboard.press(k)
    await page.waitForTimeout(120)
    const a = await activeCell(page, main)
    console.log(k.padEnd(12), a?.rowKey, 'col', a?.ariaColIndex, (a?.text || '').slice(0, 10))
  }
  await log('ArrowDown') // 先頭セルへ止まる
  await log('ArrowRight')
  await log('ArrowRight')
  for (let i = 0; i < 4; i++) await log('ArrowDown') // cl-002, cl-003, (cl-004 削除を飛ばす) cl-005 ...
  for (let i = 0; i < 4; i++) await log('ArrowUp')
  // 削除の行をまたいで Shift+↓ で範囲を作ってコピー
  await log('ArrowDown') // cl-003?
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.down('Shift')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.up('Shift')
  await page.waitForTimeout(150)
  const sel = await page.evaluate(() => [...document.querySelectorAll('.app > .ssg-root [aria-selected="true"]')].map((c) => `${c.closest('[role=row]').getAttribute('data-row-key')}:${c.getAttribute('data-ssg-col-key')}`))
  console.log('selected', sel)
  await page.keyboard.press('Control+c')
  await page.waitForTimeout(200)
  const clip = await page.evaluate(() => navigator.clipboard.readText())
  console.log('clipboard:', JSON.stringify(clip))
  console.log(await page.evaluate(() => [...document.querySelectorAll('.app > .ssg-root .ssg-bar-chip')].slice(-4).map((e) => e.textContent)))
  await shot(page, '07-selection-across-removed')
  // Ctrl+End / Ctrl+Home / PageDown
  await log('Control+End')
  await log('Control+Home')
  await log('PageDown')
  await log('PageDown')
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
