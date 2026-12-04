const { open, shot, focusInfo, activeCell } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open({ query: '?deco=extra' })
  const main = '.app > .ssg-root'
  await page.mouse.click(700, 20)
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab')
    if ((await focusInfo(page)).includes('セルへの入力')) break
  }
  await page.keyboard.press('ArrowDown') // 先頭セル
  const step = async (k) => { await page.keyboard.press(k); await page.waitForTimeout(150); const a = await activeCell(page, main); console.log(k.padEnd(10), a.rowKey, a.ariaColIndex, 'desc=', JSON.stringify(a.description)) }
  await step('ArrowRight') // cl-001 heading (情報システム)
  await step('ArrowLeft') // cl-001 article (情報システム, 固定列)
  await step('ArrowDown')
  await step('ArrowDown') // cl-003 article
  await step('ArrowRight') // cl-003 heading: メモ + 名札
  await step('ArrowRight') // cl-003 body: 変更 + 名札
  await step('ArrowLeft')
  // 見出しを Delete で空にする → エラー + メモ + 未保存(変更) + 名札
  await page.keyboard.press('Delete')
  await page.waitForTimeout(300)
  let a = await activeCell(page, main)
  console.log('after Delete heading desc=', JSON.stringify(a.description))
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowUp'); await page.waitForTimeout(200)
  a = await activeCell(page, main)
  console.log('re-enter heading desc=', JSON.stringify(a.description))
  await shot(page, '11-desc-heading-cleared')
  await page.keyboard.press('Control+z')
  await page.waitForTimeout(200)
  // 追加の行の行番号と削除の行の行番号
  const hdrs = await page.evaluate(() => {
    const out = []
    document.querySelectorAll('.app > .ssg-root .ssg-row-header-cell--added, .app > .ssg-root .ssg-row-header-cell--removed, .app > .ssg-root .ssg-row-header-cell--unsaved').forEach((h) => out.push(`${h.closest('[role=row]').getAttribute('data-row-key')} text="${h.textContent}" desc=${h.getAttribute('aria-description')} label=${h.getAttribute('aria-label')}`))
    return out.slice(0, 8)
  })
  console.log(hdrs.join('\n'))
  // 追加の行のセルの説明
  await page.evaluate(() => window.__rd4.main().goToNextChange())
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
