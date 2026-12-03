const { open, shot, getRow, changes, cell, show } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open()
  const log = (...a) => console.log(...a)
  log('orig 33', (await getRow(page, 33)).labels, 'orig 30-32', (await getRow(page, 30)).labels, (await getRow(page, 31)).labels, (await getRow(page, 32)).labels)
  const cases = ['UI、設計', '設計、レビュー待ち、緊急', 'i18n, l10n', 'i18n', 'l10n、i18n', ' バグ ,  UI ', 'bug,ui,bug', 'バグ、UI', 'ui', '"バグ、UI"', '', '設計、レビュー待ち,i18n, l10n,UI']
  let id = 60
  for (const c of cases) {
    await page.evaluate((t) => navigator.clipboard.writeText(t), c)
    await (await show(page, id, 'labels')).click()
    await page.keyboard.press('Control+v'); await page.waitForTimeout(250)
    log(JSON.stringify(c), '→', JSON.stringify((await getRow(page, id)).labels), '| cell:', (await cell(page, id, 'labels').innerText()).replace(/\n/g, ' | '))
    id++
  }
  // 担当: 名前と値の混在
  const a = ['佐藤 翔太、u002', '佐藤翔太', 'さとうしょうた', '佐藤　翔太', 'U001']
  for (const c of a) {
    await page.evaluate((t) => navigator.clipboard.writeText(t), c)
    await (await show(page, id, 'assignees')).click()
    await page.keyboard.press('Control+v'); await page.waitForTimeout(250)
    log('assignee', JSON.stringify(c), '→', JSON.stringify((await getRow(page, id)).assignees))
    id++
  }
  // Delete で空に
  await (await show(page, 60, 'labels')).click(); await page.keyboard.press('Delete'); await page.waitForTimeout(200)
  log('delete →', JSON.stringify((await getRow(page, 60)).labels))
  await (await show(page, 61, 'updatedAt')).click(); await page.keyboard.press('Delete'); await page.waitForTimeout(200)
  log('delete dt →', JSON.stringify((await getRow(page, 61)).updatedAt))
  // 元に戻す
  await page.keyboard.press('Control+z'); await page.waitForTimeout(200)
  log('undo dt →', JSON.stringify((await getRow(page, 61)).updatedAt))
  await page.keyboard.press('Control+z'); await page.waitForTimeout(200)
  log('undo labels →', JSON.stringify((await getRow(page, 60)).labels))
  await page.keyboard.press('Control+Shift+z'); await page.waitForTimeout(200)
  log('redo labels →', JSON.stringify((await getRow(page, 60)).labels))
  log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
